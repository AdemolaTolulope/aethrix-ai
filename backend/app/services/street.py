"""SYSTEM 01 — STREETWISE: spatial environmental intelligence.

Turns a perception result into a *prioritised, calibrated, spoken* street
report.  Design constraints that shape this module:

* Safety-relevant entities are spoken first, atmosphere last.
* Every sentence is traceable to a detection. No entity → no sentence.
* Uncertainty is spoken explicitly, never buried.
* The output always ends with a limit statement (see ``core.safety``).
* The scene graph is exposed separately so the 3D layer can render it.
"""
from __future__ import annotations

from app.core import safety
from app.core.text import number_word, spoken as to_spoken
from app.core.schemas import (
    Evidence,
    PerceptionResult,
    SceneRelation,
    StreetAssessment,
)

SAFETY_PRIORITY = {
    "vehicle": 1.0, "car": 1.0, "truck": 1.0, "bus": 1.0, "motorcycle": 0.95,
    "okada": 0.95, "danfo": 1.0, "traffic light": 0.9, "pedestrian crossing marking": 0.88,
    "crossing": 0.88, "kerb edge": 0.8, "stairs": 0.8, "obstacle": 0.85, "person": 0.6,
    "door": 0.5, "pavement": 0.45, "carriageway": 0.4, "road": 0.4, "building": 0.2,
}

MODALITY_QUALIFIER = (
    (0.85, "clearly visible"),
    (0.7, "visible"),
    (0.0, "possibly present"),
)


PLURAL_LABELS = {"stairs", "stairs case", "people"}
VOWEL_START = tuple("aeiou")


def _article(label: str) -> str:
    """Correct indefinite article, including for Nigerian-English nouns."""
    return "an" if label[:1].lower() in VOWEL_START else "a"


def _phrase(label: str, confidence: float) -> str:
    """'a kerb edge is visible' / 'stairs are visible' — grammatically safe."""
    if label in PLURAL_LABELS:
        return f"{label} are {_qualifier(confidence)}"
    return f"{_article(label)} {label} is {_qualifier(confidence)}"


RELATION_PHRASES = {
    "approaching": "the {s} may be approaching the {o}",
    "standing on": "the {s} appears to be standing on the {o}",
    "located at": "the {s} is near the {o}",
    "borders": "the {s} runs alongside the {o}",
    "to the right of": "the {s} appears to the right of the {o}",
    "to the left of": "the {s} appears to the left of the {o}",
    "beyond": "the {s} appears beyond the {o}",
    "resting on": "the {s} appears to be resting on the {o}",
    "attached to": "the {s} appears attached to the {o}",
    "held by": "the {s} appears to be held by the {o}",
    "above": "the {s} appears above the {o}",
    "below": "the {s} appears below the {o}",
}


def relation_phrase(subject: str, predicate: str, obj: str) -> str:
    template = RELATION_PHRASES.get(predicate)
    if template:
        return template.format(s=subject, o=obj)
    return f"the {subject} appears {predicate} the {obj}"


def _qualifier(confidence: float) -> str:
    for threshold, label in MODALITY_QUALIFIER:
        if confidence >= threshold:
            return label
    return "possibly present"


def _pluralise(label: str, n: int) -> str:
    if n == 1:
        return f"one {label}"
    return f"{number_word(n)} {label}s" if not label.endswith("s") else f"{number_word(n)} {label}"


def assess(perception: PerceptionResult) -> StreetAssessment:
    """Build a prioritised spoken street report plus its audit trail."""
    counts: dict[str, list[float]] = {}
    for det in perception.detections:
        counts.setdefault(det.label.lower(), []).append(det.confidence)

    ordered = sorted(
        counts.items(),
        key=lambda kv: (-SAFETY_PRIORITY.get(kv[0], 0.3), -max(kv[1])),
    )

    safety_sentences: list[str] = []
    context_sentences: list[str] = []
    priority_items: list[str] = []

    vehicles = [label for label in counts if label in {"vehicle", "car", "truck", "bus", "danfo", "motorcycle", "okada"}]
    crossing_visible = any("crossing" in label for label in counts)
    light_visible = any("traffic light" in label for label in counts)

    if vehicles:
        total = sum(len(counts[v]) for v in vehicles)
        best = max(max(counts[v]) for v in vehicles)
        safety_sentences.append(
            f"{_pluralise('vehicle', total)} {'is' if total == 1 else 'are'} "
            f"{_qualifier(best)} in the carriageway. I am not measuring their speed or distance."
        )
        priority_items.append(f"{total} vehicle(s) in carriageway")

    if crossing_visible:
        conf = max(counts.get("pedestrian crossing marking", [0]) or counts.get("crossing", [0]) or [0])
        safety_sentences.append(
            "A pedestrian crossing marking appears visible ahead. "
            "A marking does not mean traffic has stopped."
        )
        priority_items.append("crossing marking visible")

    if light_visible:
        safety_sentences.append(
            "A traffic light is detected, but I cannot confirm which signal is showing."
        )
        priority_items.append("traffic light detected (signal unconfirmed)")

    for label, confs in ordered:
        if label in {"vehicle", "car", "truck", "bus", "danfo", "motorcycle", "okada",
                     "pedestrian crossing marking", "crossing", "traffic light", "building"}:
            continue
        best = max(confs)
        if label in {"stairs", "obstacle", "kerb edge"}:
            safety_sentences.append(_phrase(label, best) + ".")
            priority_items.append(label)
        else:
            context_sentences.append(_phrase(label, best) + ".")
            if label in {"door", "pavement", "person"}:
                priority_items.append(label)

    spatial = _spatial_sentence(perception.relations)

    opening = "Here is what the camera shows. "
    body = " ".join(safety_sentences)
    tail = " ".join(context_sentences)
    parts = [opening + body + (" " + tail if tail else "")]
    if spatial:
        parts.append(spatial)

    uncertainty = list(perception.uncertainty_notes)
    if perception.evidence is Evidence.ILLUSTRATIVE:
        uncertainty.insert(0, "This description uses illustrative demonstration data, not a live model.")
    if uncertainty:
        parts.append("What I cannot confirm: " + " ".join(uncertainty))

    spoken_text = to_spoken(" ".join(p.strip() for p in parts if p.strip()))
    spoken_text, audit = safety.enforce(spoken_text, context="street")
    spoken_text = safety.with_limits(spoken_text, context="street")

    return StreetAssessment(
        spoken=spoken_text,
        priority_items=priority_items,
        uncertainty=uncertainty,
        crossing_marking_visible=crossing_visible,
        traffic_light_visible=light_visible,
        safety_audit=audit,
        perception=perception,
    )


def _spatial_sentence(relations: list[SceneRelation]) -> str:
    if not relations:
        return ""
    top = sorted(relations, key=lambda r: -r.confidence)[:2]
    phrases = [relation_phrase(r.subject, r.predicate, r.object) for r in top]
    return "Spatially, " + ", and ".join(phrases) + "."


def build_scene_graph(perception: PerceptionResult) -> dict:
    """Nodes/edges payload consumed by the STREETWISE and SPATIA visual layers."""
    nodes = []
    seen: set[str] = set()
    for det in perception.detections:
        key = f"{det.label}:{round(det.bbox.x, 2)}:{round(det.bbox.y, 2)}"
        if key in seen:
            continue
        seen.add(key)
        nodes.append({
            "id": key,
            "label": det.label,
            "confidence": det.confidence,
            "priority": SAFETY_PRIORITY.get(det.label.lower(), 0.3),
            "bbox": det.bbox.model_dump(),
            "evidence": perception.evidence.value,
        })
    edges = [
        {"source": r.subject, "target": r.object, "relation": r.predicate, "confidence": r.confidence}
        for r in perception.relations
    ]
    return {
        "nodes": nodes,
        "edges": edges,
        "environment": perception.environment,
        "provider": perception.provider,
        "evidence": perception.evidence.value,
    }
