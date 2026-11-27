"""AETHRIX API routes.

Every router corresponds to an intelligence system so the contract is obvious
to integrators, researchers and evaluators.
"""
from __future__ import annotations

import time

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from app.core import safety
from app.core.config import settings
from app.core.schemas import (
    AssistantTurn,
    DocumentUnderstanding,
    Evidence,
    Intent,
    ObjectUnderstanding,
    OcrResult,
    PerceptionResult,
    ProviderState,
    StreetAssessment,
)
from app.providers.registry import registry
from app.services import documents, evaluation, learning, objects, reasoning, spatial, street

router = APIRouter()

STARTED_AT = time.time()
IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/bmp"}


# --------------------------------------------------------------- utilities


async def _read_image(file: UploadFile) -> bytes:
    if file.content_type not in IMAGE_TYPES:
        raise HTTPException(415, detail=f"Unsupported image type '{file.content_type}'. "
                                        f"Use JPEG, PNG or WEBP.")
    data = await file.read()
    if len(data) > settings.upload_limit_bytes:
        raise HTTPException(413, detail=f"Image exceeds {settings.max_upload_mb} MB limit.")
    if not data:
        raise HTTPException(400, detail="Empty image upload.")
    return data


async def _perceive(file: UploadFile, hint: str | None) -> PerceptionResult:
    image = await _read_image(file)
    provider = registry.vision()
    try:
        return await provider.perceive(image, hint=hint)
    except Exception as exc:  # noqa: BLE001 - graceful degradation is a feature
        demo = registry._demo[0]  # fall back to the deterministic provider
        result = await demo.perceive(image, hint=hint)
        result.uncertainty_notes.append(
            f"Live vision provider '{provider.info.name}' failed ({exc.__class__.__name__}); "
            "illustrative perception shown instead.")
        return result


# ------------------------------------------------------------------- system


@router.get("/system/health", tags=["system"])
async def health():
    providers = registry.summary()
    degraded = any(state == "unavailable" for state in providers.values())
    return {
        "status": "degraded" if degraded else "ok",
        "version": settings.app_version,
        "environment": settings.environment,
        "uptime_seconds": round(time.time() - STARTED_AT, 1),
        "providers": providers,
        "data_policy": {
            "retains_images": settings.retain_images,
            "session_ttl_minutes": settings.session_ttl_minutes,
            "max_upload_mb": settings.max_upload_mb,
        },
    }


@router.get("/system/capabilities", tags=["system"])
async def capabilities():
    inventory = registry.inventory()
    return {
        "providers": [
            {
                "name": info.name,
                "kind": info.kind,
                "state": info.state.value,
                "detail": info.detail,
                "model": info.model,
                "latency_hint_ms": info.latency_hint_ms,
            }
            for info in inventory.values()
        ],
        "intents": [i.value for i in Intent],
        "languages": documents.LANGUAGE_PACKS,
        "safety_policy_version": settings.safety_policy_version,
        "disclaimers": list(safety.required_disclaimers("street")),
    }


@router.get("/system/policy", tags=["system"])
async def policy():
    return {
        "version": settings.safety_policy_version,
        "guarantees": [
            "AETHRIX never states that a crossing is safe.",
            "Vehicle speed, distance and direction are never fabricated.",
            "Every street description carries an explicit limitation statement.",
            "Illustrative data is labelled wherever it appears.",
        ],
        "prohibited": list(safety.UNSAFE_FLAG_TEMPLATES.keys()),
        "disclaimers": {
            "street": list(safety.required_disclaimers("street")),
            "general": list(safety.required_disclaimers("general")),
        },
        "data_policy": {
            "retains_images": settings.retain_images,
            "consent_required_for_processing": True,
            "session_deletion": "POST /api/v1/system/session/{session_id}/delete",
        },
    }


# --------------------------------------------------------------- STREETWISE


@router.post("/street/assess", response_model=StreetAssessment, tags=["STREETWISE"])
async def street_assess(file: UploadFile = File(...), hint: str | None = Form(None)):
    perception = await _perceive(file, hint or "street")
    return street.assess(perception)


@router.get("/street/world", tags=["STREETWISE"])
async def street_world():
    """Illustrative 3D street world consumed by the SPATIA viewer."""
    return spatial.illustrative_street_world()


@router.post("/street/scene-graph", tags=["STREETWISE"])
async def scene_graph(file: UploadFile = File(...), hint: str | None = Form(None)):
    perception = await _perceive(file, hint)
    return street.build_scene_graph(perception)


# ---------------------------------------------------------------- VISIONCORE


@router.post("/vision/perceive", response_model=PerceptionResult, tags=["VISIONCORE"])
async def vision_perceive(file: UploadFile = File(...), hint: str | None = Form(None),
                          annotations: bool = Form(True)):
    result = await _perceive(file, hint)
    if not annotations:
        result = result.model_copy(update={"segments": [], "relations": []})
    return result


@router.post("/vision/batch", tags=["VISIONCORE"])
async def vision_batch(files: list[UploadFile] = File(...)):
    if len(files) > 8:
        raise HTTPException(400, detail="Batch limited to 8 images per request.")
    results = []
    started = time.perf_counter()
    for file in files:
        perception = await _perceive(file, None)
        results.append({"filename": file.filename,
                        "detections": len(perception.detections),
                        "inference_ms": perception.inference_ms,
                        "top": max((d.label for d in perception.detections), default=None)})
    return {"count": len(results), "results": results,
            "total_ms": round((time.perf_counter() - started) * 1000, 1)}


# -------------------------------------------------------------------- SPATIA


@router.post("/spatial/reconstruct", tags=["SPATIA"])
async def spatial_reconstruct(file: UploadFile = File(...), hint: str | None = Form(None)):
    perception = await _perceive(file, hint)
    depth_available = registry.inventory()["depth"].state is ProviderState.READY
    return spatial.reconstruct(perception, depth_available=depth_available)


@router.get("/spatial/world/{preset}", tags=["SPATIA"])
async def spatial_world(preset: str = "street"):
    if preset not in {"street", "corridor", "object"}:
        raise HTTPException(404, detail="Unknown preset. Use street, corridor or object.")
    if preset == "street":
        return spatial.illustrative_street_world()
    return {
        "name": f"{preset} — illustrative",
        "evidence": Evidence.ILLUSTRATIVE.value,
        "note": "Preset geometry authored for demonstration; not a measured scan.",
    }


# --------------------------------------------------------------------- READX


@router.post("/read/document", response_model=DocumentUnderstanding, tags=["READX"])
async def read_document(file: UploadFile = File(...), summarise: bool = Form(True)):
    image = await _read_image(file)
    return await documents.read_document(image, summarise=summarise)


@router.post("/read/ocr", response_model=OcrResult, tags=["READX"])
async def read_ocr(file: UploadFile = File(...)):
    image = await _read_image(file)
    processed, _meta = documents.preprocess(image)
    return documents.reconstruct_reading_order(await registry.ocr().read(processed))


@router.post("/read/question", tags=["READX"])
async def read_question(file: UploadFile = File(...), question: str = Form(...)):
    image = await _read_image(file)
    doc = await documents.read_document(image, summarise=False)
    answer = documents.answer_from_document(doc, question)
    safe_answer, audit = safety.enforce(answer, context="document")
    return {"question": question, "answer": safe_answer, "safety_audit": audit,
            "evidence": doc.ocr.evidence.value}


@router.post("/read/preprocess-report", tags=["READX"])
async def preprocess_report(file: UploadFile = File(...)):
    image = await _read_image(file)
    return documents.preprocess_report(image)


# ------------------------------------------------------------------ OBJECTIQ


@router.post("/object/identify", response_model=ObjectUnderstanding, tags=["OBJECTIQ"])
async def object_identify(file: UploadFile = File(...), question: str | None = Form(None)):
    perception = await _perceive(file, "object")
    return await objects.identify(perception, question=question)


# ------------------------------------------------------------------- AURACOG


@router.post("/assistant/turn", response_model=AssistantTurn, tags=["AURACOG"])
async def assistant_turn(
    transcript: str = Form(...),
    file: UploadFile | None = File(None),
    session_id: str | None = Form(None),
):
    if len(transcript) > 800:
        raise HTTPException(400, detail="Transcript too long (800 character limit).")
    perception = None
    if file is not None and file.filename:
        perception = await _perceive(file, transcript)
    return await reasoning.handle_turn(transcript, perception, session_id)


@router.get("/assistant/classify", tags=["AURACOG"])
async def assistant_classify(q: str):
    decision = reasoning.classify(q)
    return decision


# --------------------------------------------------------------------- LUMEN


@router.post("/learn/explain", tags=["LUMEN"])
async def learn_explain(file: UploadFile = File(...), level: str = Form("secondary")):
    if level not in learning.LEVELS:
        raise HTTPException(400, detail=f"level must be one of {learning.LEVELS}")
    image = await _read_image(file)
    doc = await documents.read_document(image)
    return learning.explain(doc, level=level)


@router.get("/learn/profile/{name}", tags=["LUMEN"])
async def learn_profile(name: str):
    return learning.profile(name)


@router.post("/learn/lesson", tags=["LUMEN"])
async def learn_lesson(title: str = Form(...), text: str = Form(...)):
    return learning.lesson_outline(title, text)


# ---------------------------------------------------------------- evaluation


@router.get("/evaluation/suite", tags=["evaluation"])
async def evaluation_suite(split: str = "illustrative"):
    return evaluation.run_suite(split)


@router.post("/evaluation/metrics", tags=["evaluation"])
async def evaluation_metrics(payload: dict):
    """Ad-hoc metric calculator for researchers (boxes, CER/WER, AP)."""
    try:
        if "iou" in payload:
            return {"iou": evaluation.iou(payload["iou"][0], payload["iou"][1])}
        if "cer" in payload:
            return {"cer": evaluation.character_error_rate(payload["cer"][0], payload["cer"][1]),
                    "wer": evaluation.word_error_rate(payload["cer"][0], payload["cer"][1])}
        if "confusion" in payload:
            c = payload["confusion"]
            return evaluation.confusion(int(c[0]), int(c[1]), int(c[2]))
    except (TypeError, ValueError, KeyError, IndexError) as exc:
        raise HTTPException(400, detail=f"Malformed payload: {exc}") from exc
    raise HTTPException(400, detail="Provide iou, cer or confusion.")


# ------------------------------------------------------------------- privacy


@router.delete("/system/session/{session_id}", tags=["privacy"])
async def delete_session(session_id: str):
    """AETHRIX keeps no server-side image store; this endpoint returns the
    confirmation the UI announces to the user and is safe to call idempotently."""
    return JSONResponse({
        "session_id": session_id,
        "deleted": True,
        "detail": "No image data is persisted by the API. Client caches are cleared by the app.",
    })
