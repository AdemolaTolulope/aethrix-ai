"""Shared domain schema for AETHRIX.

These Pydantic models are the contract between the seven intelligence systems,
the REST API and the front end.
"""
from __future__ import annotations

from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, Field


class ProviderState(str, Enum):
    READY = "ready"
    DEMO = "demo"
    UNAVAILABLE = "unavailable"


class Evidence(str, Enum):
    """Provenance of every number the UI displays."""

    MEASURED = "measured"      # computed from live inference in this session
    ESTIMATED = "estimated"    # model-estimated (e.g. monocular depth)
    ILLUSTRATIVE = "illustrative"  # demonstration / sample data, clearly labelled
    UNAVAILABLE = "unavailable"


class BBox(BaseModel):
    x: float
    y: float
    w: float
    h: float
    normalized: bool = True


class Detection(BaseModel):
    label: str
    label_nigeria: str | None = None
    confidence: float = Field(ge=0, le=1)
    bbox: BBox
    class_id: int | None = None
    provider: str = "demo"


class SegmentMask(BaseModel):
    label: str
    polygon: list[list[float]]
    confidence: float
    colour: str


class SceneRelation(BaseModel):
    subject: str
    predicate: str
    object: str
    confidence: float = Field(ge=0, le=1)
    note: str | None = None


class PerceptionResult(BaseModel):
    detections: list[Detection] = []
    segments: list[SegmentMask] = []
    relations: list[SceneRelation] = []
    caption: str | None = None
    scene_class: str | None = None
    environment: Literal["outdoor_street", "indoor", "document", "object", "unknown"] = "unknown"
    inference_ms: float = 0.0
    provider: str = "demo"
    evidence: Evidence = Evidence.ILLUSTRATIVE
    uncertainty_notes: list[str] = []


class StreetAssessment(BaseModel):
    spoken: str
    priority_items: list[str] = []
    uncertainty: list[str] = []
    crossing_marking_visible: bool = False
    traffic_light_visible: bool = False
    safety_audit: dict[str, Any] = {}
    perception: PerceptionResult


class OcrBlock(BaseModel):
    text: str
    bbox: BBox | None = None
    confidence: float = 1.0
    block_type: Literal["title", "paragraph", "list", "table", "sign", "label"] = "paragraph"


class OcrResult(BaseModel):
    text: str
    blocks: list[OcrBlock] = []
    mean_confidence: float = 0.0
    language: str = "eng"
    reading_order: list[int] = []
    provider: str = "demo"
    inference_ms: float = 0.0
    evidence: Evidence = Evidence.ILLUSTRATIVE
    uncertain: bool = False


class DocumentUnderstanding(BaseModel):
    summary: str
    key_points: list[str] = []
    structure: list[dict[str, str]] = []
    questions: list[str] = []
    reading_seconds: int = 0
    ocr: OcrResult


class ObjectUnderstanding(BaseModel):
    spoken: str
    label: str
    attributes: list[str] = []
    label_text: str | None = None
    follow_ups: list[str] = []
    caveats: list[str] = []
    perception: PerceptionResult | None = None


class Intent(str, Enum):
    STREET = "street.describe"
    READ = "read.document"
    OBJECT = "object.identify"
    SPATIAL = "spatial.explore"
    LEARN = "learn.explain"
    SETTINGS = "settings.adjust"
    REPEAT = "system.repeat"
    HELP = "system.help"
    STOP = "system.stop"
    UNKNOWN = "unknown"


class RoutingDecision(BaseModel):
    intent: Intent
    confidence: float
    pipeline: list[str]
    provider: str
    rationale: str
    requires_camera: bool = False


class AssistantTurn(BaseModel):
    transcript: str
    reply: str
    intent: Intent
    routing: RoutingDecision
    perception: PerceptionResult | None = None
    latency_ms: float = 0.0
    safety_audit: dict[str, Any] = {}

class HealthReport(BaseModel):
    status: Literal["ok", "degraded"]
    version: str
    environment: str
    uptime_seconds: float
    providers: dict[str, str]
