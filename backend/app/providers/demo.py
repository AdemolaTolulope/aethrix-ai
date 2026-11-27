"""Deterministic demonstration providers.

These exist so that AETHRIX is *always* demonstrable with zero API keys and zero
network connectivity — a hard requirement for the Lagos pilot, where a school
lab may have one intermittent connection for forty students.

Every artefact produced here is tagged ``Evidence.ILLUSTRATIVE`` and the UI
surfaces that tag, so nothing is ever mistaken for a live model measurement.
The scenes are hand-authored to be anatomically correct for a Nigerian urban
street (danfo minibus lanes, okada, kerbs, zebra markings) so the reasoning and
safety layers can be evaluated end-to-end without a GPU.
"""
from __future__ import annotations

import hashlib
import math
import re
import time

from app.core.schemas import (
    BBox,
    Detection,
    Evidence,
    OcrBlock,
    OcrResult,
    PerceptionResult,
    ProviderState,
    SceneRelation,
    SegmentMask,
)
from app.providers.base import ProviderInfo

PALETTE = {
    "road": "#2b3a4a",
    "pavement": "#20C997",
    "person": "#13D6E8",
    "vehicle": "#F4A261",
    "bus": "#E76F51",
    "motorcycle": "#F4D35E",
    "traffic light": "#EF476F",
    "crossing": "#F4F8FC",
    "stairs": "#9B8CFF",
    "door": "#20C997",
    "obstacle": "#EF476F",
    "building": "#4B5D73",
}


def _seed(image: bytes) -> int:
    return int(hashlib.sha256(image[:8192]).hexdigest(), 16)


STREET_SCENE = {
    "caption": "An urban street scene with a carriageway, a raised pavement and a "
               "pedestrian crossing marking. Two vehicles are visible in the carriageway.",
    "environment": "outdoor_street",
    "scene_class": "urban street, daytime",
    "detections": [
        ("carriageway", 0.96, (0.04, 0.46, 0.92, 0.50), "road"),
        ("pavement", 0.93, (0.00, 0.78, 0.55, 0.22), "pavement"),
        ("pedestrian crossing marking", 0.88, (0.42, 0.62, 0.34, 0.20), "crossing"),
        ("vehicle", 0.91, (0.58, 0.44, 0.22, 0.20), "vehicle"),
        ("vehicle", 0.84, (0.18, 0.47, 0.16, 0.14), "vehicle"),
        ("person", 0.79, (0.33, 0.50, 0.07, 0.24), "person"),
        ("traffic light", 0.71, (0.86, 0.26, 0.05, 0.14), "traffic light"),
        ("building", 0.90, (0.00, 0.00, 1.00, 0.46), "building"),
        ("kerb edge", 0.67, (0.00, 0.74, 0.90, 0.05), "pavement"),
    ],
    "segments": [
        ("carriageway", [(0.02, 0.48), (0.98, 0.44), (1.0, 0.80), (0.0, 0.82)], 0.94, "road"),
        ("pavement", [(0.0, 0.80), (0.64, 0.78), (0.70, 1.0), (0.0, 1.0)], 0.91, "pavement"),
        ("crossing", [(0.42, 0.63), (0.76, 0.61), (0.79, 0.80), (0.44, 0.82)], 0.86, "crossing"),
    ],
    "relations": [
        ("vehicle", "approaching", "pedestrian crossing marking", 0.62),
        ("person", "standing on", "pavement", 0.81),
        ("traffic light", "located at", "junction to the right", 0.58),
        ("kerb edge", "borders", "carriageway", 0.90),
    ],
    "uncertainty": [
        "Vehicle motion and speed are not measured from one frame.",
        "A crossing marking is visible; it does not establish that traffic has stopped.",
        "The traffic light is detected but its signal colour is not confirmed.",
    ],
}

INDOOR_SCENE = {
    "caption": "An indoor corridor with a doorway on the right and a short flight of stairs "
               "beyond the doorway.",
    "environment": "indoor",
    "scene_class": "indoor corridor",
    "detections": [
        ("corridor", 0.92, (0.10, 0.30, 0.80, 0.60), "pavement"),
        ("door", 0.88, (0.68, 0.32, 0.18, 0.40), "door"),
        ("stairs", 0.83, (0.44, 0.56, 0.22, 0.30), "stairs"),
        ("obstacle", 0.74, (0.18, 0.66, 0.10, 0.16), "obstacle"),
        ("person", 0.69, (0.52, 0.40, 0.08, 0.30), "person"),
    ],
    "segments": [
        ("floor", [(0.08, 0.62), (0.92, 0.60), (1.0, 1.0), (0.0, 1.0)], 0.92, "pavement"),
        ("wall", [(0.0, 0.0), (1.0, 0.0), (1.0, 0.46), (0.0, 0.48)], 0.88, "building"),
    ],
    "relations": [
        ("door", "to the right of", "corridor", 0.84),
        ("stairs", "beyond", "door", 0.71),
        ("obstacle", "resting on", "floor", 0.77),
    ],
    "uncertainty": [
        "The number of stair treads is not verified.",
        "Depth ordering is model-estimated, not measured.",
    ],
}

OBJECT_SCENE = {
    "caption": "A hand holding a plastic bottle with a printed label.",
    "environment": "object",
    "scene_class": "hand-held object",
    "detections": [
        ("bottle", 0.94, (0.30, 0.18, 0.38, 0.66), "person"),
        ("label", 0.86, (0.34, 0.36, 0.30, 0.22), "crossing"),
        ("hand", 0.90, (0.16, 0.44, 0.26, 0.34), "person"),
        ("table surface", 0.72, (0.00, 0.82, 1.00, 0.18), "building"),
    ],
    "segments": [
        ("bottle", [(0.30, 0.18), (0.68, 0.18), (0.70, 0.84), (0.28, 0.84)], 0.91, "person"),
    ],
    "relations": [
        ("label", "attached to", "bottle", 0.88),
        ("bottle", "held by", "hand", 0.83),
    ],
    "uncertainty": [
        "Product authenticity and contents cannot be verified visually.",
        "Medication identity must never be inferred from a camera image.",
    ],
}


def _pick_scene(hint: str | None, seed: int) -> dict:
    h = (hint or "").lower()
    if any(k in h for k in ("indoor", "room", "corridor", "stairs", "door")):
        return INDOOR_SCENE
    if any(k in h for k in ("object", "holding", "bottle", "product", "label")):
        return OBJECT_SCENE
    if any(k in h for k in ("street", "road", "crossing", "pavement")):
        return STREET_SCENE
    # No hint: stable choice per image so the same photo gives the same scene.
    return STREET_SCENE if seed % 3 else INDOOR_SCENE


class DemoVisionProvider:
    info = ProviderInfo(
        name="aethrix-demo-vision",
        kind="vision",
        state=ProviderState.DEMO,
        detail="Deterministic illustrative perception used when no vision model is configured.",
        model="illustrative-scene-v1",
        latency_hint_ms=180,
    )

    async def perceive(self, image: bytes, *, hint: str | None = None) -> PerceptionResult:
        started = time.perf_counter()
        seed = _seed(image)
        scene = _pick_scene(hint, seed)
        jitter = (seed % 1000) / 1000.0

        detections = [
            Detection(
                label=label,
                confidence=round(min(0.99, max(0.35, conf - 0.03 + jitter * 0.06)), 3),
                bbox=BBox(x=x, y=y, w=w, h=h),
                provider=self.info.name,
            )
            for label, conf, (x, y, w, h), _swatch in scene["detections"]
        ]
        segments = [
            SegmentMask(label=label, polygon=[list(p) for p in poly],
                        confidence=conf, colour=PALETTE.get(swatch, "#13D6E8"))
            for label, poly, conf, swatch in scene["segments"]
        ]
        relations = [
            SceneRelation(subject=s, predicate=p, object=o, confidence=c,
                          note="illustrative spatial relation")
            for s, p, o, c in scene["relations"]
        ]
        # Simulated inference time — clearly not a benchmark.
        elapsed = (time.perf_counter() - started) * 1000 + 120 + (seed % 90)
        return PerceptionResult(
            detections=detections,
            segments=segments,
            relations=relations,
            caption=scene["caption"],
            scene_class=scene["scene_class"],
            environment=scene["environment"],  # type: ignore[arg-type]
            inference_ms=round(elapsed, 1),
            provider=self.info.name,
            evidence=Evidence.ILLUSTRATIVE,
            uncertainty_notes=list(scene["uncertainty"]),
        )


DEMO_DOCUMENT_TEXT = """FEDERAL REPUBLIC OF NIGERIA
LAGOS STATE UNIVERSAL BASIC EDUCATION BOARD

NOTICE TO CANDIDATES — SECOND TERM EXAMINATION 2026

1. Candidates must arrive at the examination hall thirty minutes before the
   scheduled start time.
2. Mobile phones and smart watches are not permitted in the hall.
3. Bring your examination slip and a valid school identification card.
4. Report any visual accessibility requirement to the examination officer at
   least seven days before the examination.
5. Any candidate found with unauthorised material will be disqualified.

Examinations begin on Monday, 12 January 2026 at 9:00 in the morning.
Signed: The Examination Officer"""


class DemoOcrProvider:
    info = ProviderInfo(
        name="aethrix-demo-ocr",
        kind="ocr",
        state=ProviderState.DEMO,
        detail="Illustrative OCR output used when Tesseract/PaddleOCR are not installed.",
        model="illustrative-document-v1",
        latency_hint_ms=210,
    )

    async def read(self, image: bytes) -> OcrResult:
        started = time.perf_counter()
        seed = _seed(image)
        blocks: list[OcrBlock] = []
        order: list[int] = []
        lines = DEMO_DOCUMENT_TEXT.split("\n")
        y = 0.04
        for idx, line in enumerate(lines):
            text = line.strip()
            if not text:
                y += 0.02
                continue
            block_type = "title" if idx < 2 else ("list" if re.match(r"^\d+\.", text) else "paragraph")
            blocks.append(
                OcrBlock(
                    text=text,
                    bbox=BBox(x=0.06, y=round(y, 3), w=0.84, h=0.035),
                    confidence=round(0.86 + ((seed >> idx) % 12) / 100, 3),
                    block_type=block_type,  # type: ignore[arg-type]
                )
            )
            order.append(len(blocks) - 1)
            y += 0.045
        mean_conf = round(sum(b.confidence for b in blocks) / max(1, len(blocks)), 3)
        return OcrResult(
            text=DEMO_DOCUMENT_TEXT,
            blocks=blocks,
            mean_confidence=mean_conf,
            language="eng",
            reading_order=order,
            provider=self.info.name,
            inference_ms=round((time.perf_counter() - started) * 1000 + 180, 1),
            evidence=Evidence.ILLUSTRATIVE,
            uncertain=False,
        )


class DemoLanguageProvider:
    info = ProviderInfo(
        name="aethrix-demo-language",
        kind="llm",
        state=ProviderState.DEMO,
        detail="Rules-based reasoning so the platform is functional without an LLM key.",
        model="deterministic-reasoner-v1",
        latency_hint_ms=40,
    )

    async def complete(self, *, system: str, user: str, max_tokens: int = 400) -> str:
        low = user.lower()
        if "summar" in low or "explain" in low:
            return ("This notice explains examination rules. Candidates should arrive early, "
                    "leave phones behind, carry their examination slip and identification, "
                    "and request accessibility support at least one week in advance.")
        return ("I can describe what the camera shows, read documents aloud, identify objects, "
                "and explore a three dimensional map of the scene.")


def demo_providers() -> tuple[DemoVisionProvider, DemoOcrProvider, DemoLanguageProvider]:
    return DemoVisionProvider(), DemoOcrProvider(), DemoLanguageProvider()


def geodesic_hint(seed: int) -> str:
    """Small deterministic flavour string so demo sessions feel alive without faking data."""
    bearings = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]
    return bearings[seed % len(bearings)] + f" · heading bucket {seed % 8}"


def pseudo_depth(x: float, y: float, seed: int) -> float:
    """Illustrative depth field for the SPATIA demo — monotonic with image height."""
    base = 0.15 + 0.85 * max(0.0, min(1.0, y))
    wobble = 0.04 * math.sin(6.28 * x + seed % 7)
    return max(0.05, min(1.0, base + wobble))
