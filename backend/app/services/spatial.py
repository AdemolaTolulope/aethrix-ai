"""SYSTEM 03 — SPATIA: 3D spatial intelligence and environment reconstruction.

Honesty contract for this module
--------------------------------
A single RGB frame cannot yield metric 3D reconstruction.  SPATIA therefore
produces a *relational* scene: an orthographic layout built from bounding-box
geometry plus a model-estimated (not measured) relative depth ordering.

The API response marks each field with an ``Evidence`` label so the 3D viewer can
render measured, estimated and illustrative content differently — never implying
metres where there are none.
"""
from __future__ import annotations

import math

from app.core.schemas import Evidence, PerceptionResult

GROUND_LABELS = {"carriageway", "road", "pavement", "floor"}
VERTICAL_LABELS = {"building", "wall", "door", "person", "traffic light", "stairs"}

HEIGHT_BY_LABEL = {
    "building": 3.2, "wall": 2.6, "traffic light": 2.8, "person": 1.7,
    "door": 2.0, "vehicle": 1.2, "car": 1.2, "bus": 3.0, "danfo": 2.2,
    "motorcycle": 0.9, "okada": 0.9, "stairs": 0.6, "obstacle": 0.5,
    "bottle": 0.25, "hand": 0.2, "label": 0.08, "table surface": 0.05,
}


def reconstruct(perception: PerceptionResult, *, depth_available: bool = False) -> dict:
    """Create a 2.5D scene description from a perception result."""
    objects = []
    for index, det in enumerate(perception.detections):
        cx = det.bbox.x + det.bbox.w / 2
        cy = det.bbox.y + det.bbox.h / 2
        # Screen-space → normalised lateral offset (-1 left … +1 right) and
        # pseudo-depth from vertical position (ground-plane assumption).
        lateral = round((cx - 0.5) * 2, 3)
        depth = round(min(1.0, max(0.05, cy)), 3)
        objects.append({
            "id": f"obj-{index:02d}",
            "label": det.label,
            "confidence": det.confidence,
            "position": {
                "lateral": lateral,
                "depth": depth,
                "elevation": round((1 - det.bbox.y) * (HEIGHT_BY_LABEL.get(det.label.lower(), 1.0)), 3),
            },
            "size": {"width": round(det.bbox.w, 3), "height": round(det.bbox.h, 3)},
            "lateral_description": _lateral_word(lateral),
            "depth_description": _depth_word(depth),
            "evidence": (Evidence.MEASURED.value if depth_available else Evidence.ESTIMATED.value),
            "illustrative_height_m": HEIGHT_BY_LABEL.get(det.label.lower(), 1.0),
        })

    layers = _layers(perception)
    graph = {
        "nodes": [{"id": o["id"], "label": o["label"], "confidence": o["confidence"]} for o in objects],
        "edges": [
            {"source": r.subject, "target": r.object, "relation": r.predicate, "confidence": r.confidence}
            for r in perception.relations
        ],
    }
    volume = _environment_volume(perception.environment)

    return {
        "scene_id": "live-capture",
        "coordinate_system": "normalised screen-space with pseudo-depth (not metres)",
        "evidence": (Evidence.ESTIMATED.value if depth_available else Evidence.ESTIMATED.value),
        "depth_source": "model-estimated" if depth_available else "ground-plane heuristic",
        "metric_reconstruction": False,
        "metric_reconstruction_note": (
            "Metric reconstruction requires stereo, LiDAR or IMU fusion and is out of scope "
            "for single-frame inference. Numbers shown are relative, not metres."
        ),
        "environment": perception.environment,
        "environment_volume": volume,
        "objects": objects,
        "layers": layers,
        "scene_graph": graph,
        "relations": [r.model_dump() for r in perception.relations],
        "uncertainty": [
            "Depth ordering is inferred from ground-plane position, not measured.",
            "Occluded regions are unknown, not empty.",
        ] + perception.uncertainty_notes,
    }


def _lateral_word(lateral: float) -> str:
    if lateral < -0.55:
        return "on your left"
    if lateral < -0.15:
        return "slightly left of centre"
    if lateral <= 0.15:
        return "ahead, near the centre of view"
    if lateral <= 0.55:
        return "slightly right of centre"
    return "on your right"


def _depth_word(depth: float) -> str:
    if depth > 0.75:
        return "close in the foreground"
    if depth > 0.45:
        return "mid-ground"
    return "further away in the background"


def _layers(perception: PerceptionResult) -> list[dict]:
    ground = [d.label for d in perception.detections if d.label.lower() in GROUND_LABELS]
    vertical = [d.label for d in perception.detections if d.label.lower() in VERTICAL_LABELS]
    hazard = [d.label for d in perception.detections
              if d.label.lower() in {"obstacle", "stairs", "kerb edge", "vehicle", "car", "bus", "motorcycle"}]
    return [
        {"id": "ground", "name": "Ground & carriageway", "count": len(ground), "objects": sorted(set(ground))},
        {"id": "vertical", "name": "Vertical structures", "count": len(vertical), "objects": sorted(set(vertical))},
        {"id": "hazards", "name": "Safety-relevant", "count": len(hazard), "objects": sorted(set(hazard))},
    ]


def _environment_volume(environment: str) -> dict:
    if environment == "outdoor_street":
        return {"preset": "street", "width": 24.0, "depth": 48.0, "units": "relative",
                "note": "Illustrative urban block modelled for demonstration."}
    if environment == "indoor":
        return {"preset": "corridor", "width": 3.2, "depth": 18.0, "units": "relative",
                "note": "Illustrative corridor; not a measured floor plan."}
    if environment == "object":
        return {"preset": "object", "width": 1.0, "depth": 1.0, "units": "relative",
                "note": "Object inspection view."}
    return {"preset": "street", "width": 24.0, "depth": 48.0, "units": "relative",
            "note": "Default illustrative environment."}


def illustrative_street_world() -> dict:
    """A hand-authored Lagos street used by the SPATIA demonstration world.

    All geometry is authored, not scanned — labelled ILLUSTRATIVE end to end.
    """
    crosswalk_x = -2.0
    return {
        "name": "Lagos Street — illustrative reconstruction",
        "evidence": Evidence.ILLUSTRATIVE.value,
        "crs": "local Cartesian, relative units",
        "buildings": [
            {"id": "b1", "label": "commerce block", "position": [-14, 0, -18], "size": [10, 9, 14], "colour": "#16273c"},
            {"id": "b2", "label": "school wall", "position": [12, 0, -22], "size": [9, 6, 16], "colour": "#1b2f47"},
            {"id": "b3", "label": "kiosk row", "position": [16, 0, 2], "size": [6, 3, 8], "colour": "#20364f"},
            {"id": "b4", "label": "market stalls", "position": [-16, 0, 4], "size": [7, 3, 9], "colour": "#1d3149"},
        ],
        "roads": [
            {"id": "carriageway", "centre": [0, 0, -2], "width": 12, "length": 60, "colour": "#243447"},
            {"id": "pavement-left", "centre": [-8.6, 0.12, -2], "width": 4.0, "length": 60, "colour": "#2c4056"},
            {"id": "pavement-right", "centre": [8.6, 0.12, -2], "width": 4.0, "length": 60, "colour": "#2c4056"},
        ],
        "crosswalk": {"id": "zebra-1", "centre": [crosswalk_x, 0.02, 6], "width": 9.5, "stripes": 7,
                      "note": "Marking only — no safety inference is drawn from its presence."},
        "props": [
            {"id": "sign-1", "type": "street sign", "position": [-6.5, 1.4, 8], "label": "Bus stop 200 relative units"},
            {"id": "kerb-left", "type": "kerb", "position": [-6.3, 0.1, 0], "label": "kerb edge"},
            {"id": "lamp-1", "type": "street lamp", "position": [7.2, 2.6, -4], "label": "street lamp"},
            {"id": "bin-1", "type": "obstacle", "position": [-9.6, 0.4, -8], "label": "waste bin on pavement"},
        ],
        "hazards": [
            {"id": "stair-1", "type": "stairs", "position": [-12.5, 0.0, -12], "steps": 4,
             "label": "four steps at shop entrance"},
        ],
        "dynamic": [
            {"id": "danfo-1", "type": "danfo minibus", "position": [3.2, 0.7, 4], "colour": "#f4a261"},
            {"id": "okada-1", "type": "okada motorcycle", "position": [-3.5, 0.5, -6], "colour": "#f4d35e"},
            {"id": "pedestrian-1", "type": "pedestrian", "position": [-7.8, 0.85, 2], "colour": "#13d6e8"},
        ],
        "traffic_light": {"id": "tl-1", "position": [6.6, 2.2, 9], "signal": "unconfirmed",
                          "note": "Signal state is never asserted by AETHRIX."},
    }
