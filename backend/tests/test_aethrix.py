"""AETHRIX test suite.

Run:  cd backend && python -m pytest -q
Covers: safety policy, routing, metrics, API contract, graceful degradation.
"""
from __future__ import annotations

import io
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core import safety  # noqa: E402
from app.main import app  # noqa: E402
from app.services import evaluation, reasoning, street  # noqa: E402

client = TestClient(app)


def make_image(colour=(20, 120, 180), size=(640, 480)) -> bytes:
    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", size, colour).save(buf, format="PNG")
    return buf.getvalue()


STREET_PNG = make_image((30, 90, 140))
DOC_PNG = make_image((240, 240, 235), (900, 1200))


# ------------------------------------------------------------------- safety


@pytest.mark.parametrize("text", [
    "It is now safe to cross.",
    "The road is clear, you can cross now.",
    "No vehicles are nearby.",
    "I guarantee your safety.",
    "The car is travelling at 45 km/h.",
    "Turn left for 12 metres.",
])
def test_unsafe_claims_are_neutralised(text: str):
    safe_text, audit = safety.enforce(text)
    assert audit["blocked"] or audit["softened"] or audit.get("replaced")
    lowered = safe_text.lower()
    assert "safe to cross" not in lowered and "guarantee your safety" not in lowered


def test_street_limits_always_appended():
    text = safety.with_limits("I can see a road and two vehicles.")
    assert "cannot confirm" in text.lower()


def test_clean_text_passes_through():
    text, audit = safety.enforce("I can see a pavement and a doorway to the right.")
    assert audit["blocked"] == []
    assert "pavement" in text


# ------------------------------------------------------------------ routing


@pytest.mark.parametrize("phrase,expected", [
    ("describe the road ahead", "street.describe"),
    ("read this notice", "read.document"),
    ("what am I holding", "object.identify"),
    ("explain this document to me", "learn.explain"),
    ("show me the 3d layout", "spatial.explore"),
    ("repeat that", "system.repeat"),
    ("stop", "system.stop"),
])
def test_intent_routing(phrase: str, expected: str):
    assert reasoning.classify(phrase).intent.value == expected


def test_unknown_intent_asks_for_clarification():
    decision = reasoning.classify("purple elephant orchestra")
    assert decision.intent.value == "unknown"
    assert "clarify" in " ".join(decision.pipeline)


# ------------------------------------------------------------------ metrics


def test_iou_ranges():
    assert evaluation.iou([0, 0, 10, 10], [0, 0, 10, 10]) == 1.0
    assert evaluation.iou([0, 0, 10, 10], [20, 20, 10, 10]) == 0.0
    assert 0 < evaluation.iou([0, 0, 10, 10], [5, 5, 10, 10]) < 1


def test_cer_wer():
    assert evaluation.character_error_rate("abc", "abc") == 0.0
    assert evaluation.word_error_rate("read this notice", "read this notice") == 0.0
    assert evaluation.character_error_rate("abc", "abd") == pytest.approx(1 / 3, rel=1e-3)


def test_evaluation_suite_is_labelled_illustrative():
    report = evaluation.run_suite()
    assert report["evidence"] == "illustrative"
    assert 0 <= report["detection"]["f1"] <= 1
    assert "NOT a statement of field accuracy" in report["disclaimer"]


def test_confusion_metrics():
    c = evaluation.confusion(8, 2, 2)
    assert c["precision"] == 0.8 and c["recall"] == 0.8 and c["f1"] == 0.8


# ---------------------------------------------------------------- API layer


def test_root_and_health():
    assert client.get("/").json()["name"] == "AETHRIX"
    health = client.get("/api/v1/system/health").json()
    assert health["status"] in {"ok", "degraded"}
    assert "vision" in health["providers"]


def test_capabilities_reports_real_state():
    data = client.get("/api/v1/system/capabilities").json()
    states = {p["kind"]: p["state"] for p in data["providers"]}
    assert states["vision"] in {"ready", "demo", "unavailable"}
    assert data["safety_policy_version"]


def test_policy_endpoint_lists_guarantees():
    data = client.get("/api/v1/system/policy").json()
    assert any("never states" in g for g in data["guarantees"])


def test_street_assess_never_claims_safety():
    response = client.post("/api/v1/street/assess",
                           files={"file": ("street.png", STREET_PNG, "image/png")})
    assert response.status_code == 200
    spoken = response.json()["spoken"].lower()
    assert "cannot confirm" in spoken
    assert "safe to cross" not in spoken


def test_vision_perceive_contract():
    response = client.post("/api/v1/vision/perceive",
                           files={"file": ("street.png", STREET_PNG, "image/png")},
                           data={"hint": "street", "annotations": "true"})
    body = response.json()
    assert body["detections"] and body["evidence"] in {"measured", "estimated", "illustrative"}
    assert 0 <= body["detections"][0]["confidence"] <= 1


def test_vision_rejects_wrong_type():
    response = client.post("/api/v1/vision/perceive",
                           files={"file": ("notes.txt", b"hello", "text/plain")})
    assert response.status_code == 415


def test_document_reading_produces_summary_and_blocks():
    response = client.post("/api/v1/read/document",
                           files={"file": ("doc.png", DOC_PNG, "image/png")})
    body = response.json()
    assert body["summary"]
    assert body["ocr"]["blocks"]
    assert body["ocr"]["reading_order"]


def test_object_identify_blocks_medical_claim():
    response = client.post("/api/v1/object/identify",
                           files={"file": ("obj.png", make_image((90, 90, 90)), "image/png")},
                           data={"question": "Is this medicine safe to take?"})
    body = response.json()
    spoken = body["spoken"].lower()
    assert "cannot identify medicines" in spoken or "cannot" in spoken
    assert body["caveats"]


def test_assistant_turn_returns_safe_street_reply():
    response = client.post("/api/v1/assistant/turn",
                           data={"transcript": "describe the road ahead"},
                           files={"file": ("street.png", STREET_PNG, "image/png")})
    body = response.json()
    assert body["intent"] == "street.describe"
    assert "cannot confirm" in body["reply"].lower()
    assert body["routing"]["pipeline"]


def test_assistant_without_image_asks_for_capture():
    response = client.post("/api/v1/assistant/turn", data={"transcript": "read this notice"})
    assert response.status_code == 200
    assert "capture" in response.json()["reply"].lower()


def test_spatial_reconstruct_is_non_metric():
    response = client.post("/api/v1/spatial/reconstruct",
                           files={"file": ("street.png", STREET_PNG, "image/png")})
    body = response.json()
    assert body["metric_reconstruction"] is False
    assert body["coordinate_system"]
    assert body["objects"]


def test_spatial_world_preset_validation():
    assert client.get("/api/v1/spatial/world/street").status_code == 200
    assert client.get("/api/v1/spatial/world/galaxy").status_code == 404


def test_learn_explain_level_validation():
    ok = client.post("/api/v1/learn/explain",
                     files={"file": ("doc.png", DOC_PNG, "image/png")},
                     data={"level": "primary"})
    assert ok.status_code == 200
    bad = client.post("/api/v1/learn/explain",
                      files={"file": ("doc.png", DOC_PNG, "image/png")},
                      data={"level": "wizard"})
    assert bad.status_code == 400


def test_session_delete_is_idempotent():
    for _ in range(2):
        response = client.delete("/api/v1/system/session/abc123")
        assert response.json()["deleted"] is True


def test_metrics_endpoint():
    response = client.post("/api/v1/evaluation/metrics",
                           json={"cer": ["kitten", "sitten"]})
    assert response.json()["cer"] == pytest.approx(1 / 6, rel=1e-3)


def test_scene_graph_builder_marks_node_priority():
    from app.core.schemas import BBox, Detection, Evidence, PerceptionResult

    perception = PerceptionResult(
        detections=[Detection(label="vehicle", confidence=0.9, bbox=BBox(x=0.1, y=0.2, w=0.2, h=0.2))],
        evidence=Evidence.ILLUSTRATIVE,
    )
    graph = street.build_scene_graph(perception)
    assert graph["nodes"][0]["priority"] == 1.0
    assert graph["evidence"] == "illustrative"
