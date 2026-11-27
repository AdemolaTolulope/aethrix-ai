"""Live providers: hosted Hugging Face vision, Tesseract OCR, OpenAI-compatible LLM.

These are wired lazily and defensively.  If a dependency or credential is
missing the provider reports ``UNAVAILABLE`` and the registry falls back to the
demonstration provider — the platform never pretends a disconnected model works.
"""
from __future__ import annotations

import asyncio
import io
import shutil
import time
from typing import Any

import httpx

from app.core.config import settings
from app.core.schemas import (
    BBox,
    Detection,
    Evidence,
    OcrBlock,
    OcrResult,
    PerceptionResult,
    ProviderState,
    SceneRelation,
)
from app.providers.base import ProviderInfo

# --------------------------------------------------------------------- vision

HF_VISION_URL = "https://api-inference.huggingface.co/models/{model}"


class HuggingFaceVisionProvider:
    """DETR-family object detection via the Hugging Face inference API."""

    def __init__(self) -> None:
        self.info = ProviderInfo(
            name="huggingface-detr",
            kind="vision",
            state=ProviderState.READY if settings.hf_token else ProviderState.UNAVAILABLE,
            detail=("Configured with HF_TOKEN" if settings.hf_token
                    else "Set HF_TOKEN to enable hosted DETR inference"),
            model=settings.vision_model,
            latency_hint_ms=900,
        )

    async def perceive(self, image: bytes, *, hint: str | None = None) -> PerceptionResult:
        if not settings.hf_token:
            raise RuntimeError("HF_TOKEN not configured")
        started = time.perf_counter()
        url = HF_VISION_URL.format(model=settings.vision_model)
        async with httpx.AsyncClient(timeout=settings.llm_timeout_seconds) as client:
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {settings.hf_token}"},
                content=image,
            )
        resp.raise_for_status()
        raw = resp.json()
        detections: list[Detection] = []
        for item in raw if isinstance(raw, list) else []:
            box = item.get("box", {})
            detections.append(
                Detection(
                    label=str(item.get("label", "object")),
                    confidence=float(item.get("score", 0.0)),
                    bbox=BBox(
                        x=float(box.get("xmin", 0)), y=float(box.get("ymin", 0)),
                        w=float(box.get("xmax", 0)) - float(box.get("xmin", 0)),
                        h=float(box.get("ymax", 0)) - float(box.get("ymin", 0)),
                        normalized=False,
                    ),
                    provider=self.info.name,
                )
            )
        environment = "outdoor_street" if _looks_outdoor(detections) else "unknown"
        return PerceptionResult(
            detections=detections,
            relations=_infer_relations(detections),
            caption=None,
            scene_class=None,
            environment=environment,  # type: ignore[arg-type]
            inference_ms=round((time.perf_counter() - started) * 1000, 1),
            provider=self.info.name,
            evidence=Evidence.MEASURED,
            uncertainty_notes=[
                "Labels are model predictions from a single frame; occlusion and small objects may be missed."
            ],
        )


_STREET_HINTS = {"car", "truck", "bus", "person", "motorcycle", "traffic light",
                 "stop sign", "bicycle", "fire hydrant"}


def _looks_outdoor(dets: list[Detection]) -> bool:
    return sum(1 for d in dets if d.label.lower() in _STREET_HINTS) >= 2


def _infer_relations(dets: list[Detection]) -> list[SceneRelation]:
    """Cheap geometric relation extraction — left / right / above / below.

    This is deliberately conservative: only relative screen-space relations that
    are directly observable in the bounding boxes are emitted.
    """
    rels: list[SceneRelation] = []
    for i, a in enumerate(dets):
        for b in dets[i + 1:]:
            dx = (b.bbox.x + b.bbox.w / 2) - (a.bbox.x + a.bbox.w / 2)
            dy = (b.bbox.y + b.bbox.h / 2) - (a.bbox.y + a.bbox.h / 2)
            if abs(dx) > 0.28:
                rels.append(SceneRelation(subject=b.label, predicate="to the right of" if dx > 0 else "to the left of",
                                          object=a.label, confidence=0.55))
            elif abs(dy) > 0.3:
                rels.append(SceneRelation(subject=b.label, predicate="below" if dy > 0 else "above",
                                          object=a.label, confidence=0.5))
            if len(rels) >= 12:
                return rels
    return rels


# ------------------------------------------------------------------------ OCR


class TesseractOcrProvider:
    def __init__(self) -> None:
        self._path = shutil.which("tesseract")
        self.info = ProviderInfo(
            name="tesseract-ocr",
            kind="ocr",
            state=ProviderState.READY if self._path else ProviderState.UNAVAILABLE,
            detail=(f"tesseract binary found at {self._path}" if self._path
                    else "Install tesseract-ocr to enable local OCR"),
            model=f"tesseract ({settings.tesseract_langs})",
            latency_hint_ms=1400,
        )

    async def read(self, image: bytes) -> OcrResult:
        if not self._path:
            raise RuntimeError("tesseract not installed")
        return await asyncio.to_thread(self._read_sync, image)

    def _read_sync(self, image: bytes) -> OcrResult:
        from PIL import Image  # local import keeps cold start light
        import pytesseract  # type: ignore

        started = time.perf_counter()
        img = Image.open(io.BytesIO(image)).convert("L")
        data = pytesseract.image_to_data(
            img, lang=settings.tesseract_langs, output_type=pytesseract.Output.DICT
        )
        width, height = img.size
        blocks: list[OcrBlock] = []
        for i, text in enumerate(data["text"]):
            text = (text or "").strip()
            try:
                conf = float(data["conf"][i])
            except (TypeError, ValueError):
                conf = -1
            if not text or conf < 0:
                continue
            blocks.append(
                OcrBlock(
                    text=text,
                    bbox=BBox(
                        x=data["left"][i] / width, y=data["top"][i] / height,
                        w=data["width"][i] / width, h=data["height"][i] / height,
                    ),
                    confidence=round(conf / 100, 3),
                    block_type="paragraph",
                )
            )
        full = " ".join(b.text for b in blocks)
        mean_conf = round(sum(b.confidence for b in blocks) / len(blocks), 3) if blocks else 0.0
        return OcrResult(
            text=full,
            blocks=blocks,
            mean_confidence=mean_conf,
            language=settings.tesseract_langs,
            reading_order=list(range(len(blocks))),
            provider=self.info.name,
            inference_ms=round((time.perf_counter() - started) * 1000, 1),
            evidence=Evidence.MEASURED,
            uncertain=mean_conf < 0.72,
        )


# ------------------------------------------------------------------------ LLM


class OpenAICompatibleProvider:
    """Any OpenAI-compatible /chat/completions endpoint: OpenAI, Groq, Ollama…"""

    def __init__(self) -> None:
        ready = bool(settings.llm_api_key) or "localhost" in settings.llm_base_url
        self.info = ProviderInfo(
            name=f"llm:{settings.llm_provider}",
            kind="llm",
            state=ProviderState.READY if ready else ProviderState.UNAVAILABLE,
            detail=("Key configured" if settings.llm_api_key else
                    "Set LLM_API_KEY (or point LLM_BASE_URL at a local Ollama) to enable reasoning"),
            model=settings.llm_model,
            latency_hint_ms=1200,
        )

    async def complete(self, *, system: str, user: str, max_tokens: int = 400) -> str:
        if self.info.state is not ProviderState.READY:
            raise RuntimeError("LLM provider not configured")
        payload: dict[str, Any] = {
            "model": settings.llm_model,
            "messages": [{"role": "system", "content": system},
                         {"role": "user", "content": user}],
            "temperature": 0.2,
            "max_tokens": max_tokens,
        }
        headers = {"Content-Type": "application/json"}
        if settings.llm_api_key:
            headers["Authorization"] = f"Bearer {settings.llm_api_key}"
        async with httpx.AsyncClient(timeout=settings.llm_timeout_seconds) as client:
            resp = await client.post(
                f"{settings.llm_base_url.rstrip('/')}/chat/completions",
                json=payload, headers=headers,
            )
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()
