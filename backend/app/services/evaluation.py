"""Experimental evaluation framework.

Two honest categories of number live here, and they are never mixed:

1. **Computed** — precision, recall, F1, AP, CER, WER, latency statistics
   derived by this module from data that is present.  These are real
   calculations, reproducible by anyone who runs the code.
2. **Illustrative** — the *sample* dataset below is synthetic and marked as
   such.  Running the framework on it demonstrates the machinery; it is not a
   benchmark of AETHRIX on real-world data.

No fabricated user studies, no invented mAP figures attributed to a real model.
"""
from __future__ import annotations

import statistics
from dataclasses import dataclass, field

from app.core.schemas import Evidence

# --------------------------------------------------------------------- metrics


def confusion(true_positive: int, false_positive: int, false_negative: int) -> dict:
    precision = true_positive / (true_positive + false_positive) if (true_positive + false_positive) else 0.0
    recall = true_positive / (true_positive + false_negative) if (true_positive + false_negative) else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
    return {"precision": round(precision, 4), "recall": round(recall, 4), "f1": round(f1, 4)}


def iou(box_a: list[float], box_b: list[float]) -> float:
    """Intersection over union for [x, y, w, h] boxes."""
    ax1, ay1, aw, ah = box_a
    bx1, by1, bw, bh = box_b
    ax2, ay2 = ax1 + aw, ay1 + ah
    bx2, by2 = bx1 + bw, by1 + bh
    inter_w = max(0.0, min(ax2, bx2) - max(ax1, bx1))
    inter_h = max(0.0, min(ay2, by2) - max(ay1, by1))
    inter = inter_w * inter_h
    union = aw * ah + bw * bh - inter
    return inter / union if union > 0 else 0.0


def average_precision(predictions: list[tuple[float, bool]], total_positives: int) -> float:
    """AP from (confidence, is_true_positive) pairs using 11-point interpolation."""
    if total_positives == 0:
        return 0.0
    ordered = sorted(predictions, key=lambda p: -p[0])
    tp = fp = 0
    points: list[tuple[float, float]] = []
    for _, is_tp in ordered:
        if is_tp:
            tp += 1
        else:
            fp += 1
        points.append((tp / (tp + fp), tp / total_positives))
    ap = 0.0
    for recall_threshold in [i / 10 for i in range(11)]:
        best = max((p for p, r in points if r >= recall_threshold), default=0.0)
        ap += best / 11
    return round(ap, 4)


def character_error_rate(reference: str, hypothesis: str) -> float:
    return round(_edit_distance(reference, hypothesis) / max(1, len(reference)), 4)


def word_error_rate(reference: str, hypothesis: str) -> float:
    ref_words = reference.split()
    hyp_words = hypothesis.split()
    return round(_edit_distance(ref_words, hyp_words) / max(1, len(ref_words)), 4)


def _edit_distance(a, b) -> int:
    if isinstance(a, str):
        a, b = list(a), list(b)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


# ------------------------------------------------------- illustrative sample
# A small synthetic set so the framework is runnable end-to-end in CI.  Every
# entry is marked illustrative; replace ``sample_dataset()`` with a licensed
# loader (see docs/EVALUATION.md) for real benchmarking.


@dataclass
class SampleDetection:
    label: str
    bbox: list[float]
    confidence: float


@dataclass
class SampleImage:
    id: str
    ground_truth: list[SampleDetection]
    predictions: list[SampleDetection]
    ocr_reference: str = ""
    ocr_hypothesis: str = ""
    speech_reference: str = ""
    speech_hypothesis: str = ""
    inference_ms: float = 0.0
    tags: list[str] = field(default_factory=list)


def sample_dataset() -> list[SampleImage]:
    return [
        SampleImage(
            id="street-001",
            ground_truth=[SampleDetection("vehicle", [0.58, 0.44, 0.22, 0.20], 1.0),
                          SampleDetection("person", [0.33, 0.50, 0.07, 0.24], 1.0),
                          SampleDetection("traffic light", [0.86, 0.26, 0.05, 0.14], 1.0)],
            predictions=[SampleDetection("vehicle", [0.59, 0.43, 0.21, 0.21], 0.91),
                         SampleDetection("person", [0.34, 0.51, 0.07, 0.23], 0.79),
                         SampleDetection("sign", [0.10, 0.20, 0.05, 0.05], 0.41)],
            inference_ms=184.0, tags=["outdoor", "lagos"],
        ),
        SampleImage(
            id="street-002",
            ground_truth=[SampleDetection("motorcycle", [0.20, 0.60, 0.10, 0.14], 1.0),
                          SampleDetection("bus", [0.62, 0.38, 0.30, 0.26], 1.0)],
            predictions=[SampleDetection("motorcycle", [0.21, 0.61, 0.09, 0.13], 0.83),
                         SampleDetection("bus", [0.60, 0.39, 0.31, 0.25], 0.88)],
            inference_ms=201.0, tags=["outdoor", "okada"],
        ),
        SampleImage(
            id="indoor-001",
            ground_truth=[SampleDetection("door", [0.68, 0.32, 0.18, 0.40], 1.0),
                          SampleDetection("stairs", [0.44, 0.56, 0.22, 0.30], 1.0)],
            predictions=[SampleDetection("door", [0.67, 0.33, 0.19, 0.39], 0.88),
                         SampleDetection("stairs", [0.45, 0.57, 0.20, 0.28], 0.71)],
            inference_ms=167.0, tags=["indoor"],
        ),
        SampleImage(
            id="document-001",
            ground_truth=[],
            predictions=[],
            ocr_reference="Candidates must arrive thirty minutes before the examination.",
            ocr_hypothesis="Candidates must arrive thirty minutes before the examination",
            inference_ms=1420.0, tags=["ocr"],
        ),
        SampleImage(
            id="document-002",
            ground_truth=[],
            predictions=[],
            ocr_reference="Report any visual accessibility requirement to the examination officer.",
            ocr_hypothesis="Report any visual accessibility requirement to the examinaton officer.",
            inference_ms=1180.0, tags=["ocr"],
        ),
        SampleImage(
            id="speech-001",
            ground_truth=[],
            predictions=[],
            speech_reference="describe the road ahead",
            speech_hypothesis="describe the road ahead",
            inference_ms=620.0, tags=["speech"],
        ),
        SampleImage(
            id="speech-002",
            ground_truth=[],
            predictions=[],
            speech_reference="read this notice for me",
            speech_hypothesis="read this notice from me",
            inference_ms=710.0, tags=["speech"],
        ),
    ]


def run_suite(split: str = "illustrative") -> dict:
    """Execute the evaluation suite and return computed metrics."""
    data = sample_dataset()

    # ---- detection metrics at IoU 0.5
    tp = fp = fn = 0
    ap_inputs: list[tuple[float, bool]] = []
    total_gt = 0
    for image in data:
        total_gt += len(image.ground_truth)
        matched: set[int] = set()
        for pred in sorted(image.predictions, key=lambda p: -p.confidence):
            best_iou, best_idx = 0.0, -1
            for idx, gt in enumerate(image.ground_truth):
                if idx in matched or gt.label != pred.label:
                    continue
                score = iou(pred.bbox, gt.bbox)
                if score > best_iou:
                    best_iou, best_idx = score, idx
            if best_iou >= 0.5:
                matched.add(best_idx)
                tp += 1
                ap_inputs.append((pred.confidence, True))
            else:
                fp += 1
                ap_inputs.append((pred.confidence, False))
        fn += len(image.ground_truth) - len(matched)

    detection = confusion(tp, fp, fn)
    detection["map50"] = average_precision(ap_inputs, total_gt)
    detection["samples"] = len([d for d in data if d.ground_truth])
    detection["ground_truth_boxes"] = total_gt

    # ---- OCR metrics
    ocr_rows = []
    for image in data:
        if not image.ocr_reference:
            continue
        ocr_rows.append({
            "id": image.id,
            "cer": character_error_rate(image.ocr_reference, image.ocr_hypothesis),
            "wer": word_error_rate(image.ocr_reference, image.ocr_hypothesis),
        })
    ocr = {
        "mean_cer": round(statistics.fmean([r["cer"] for r in ocr_rows]), 4) if ocr_rows else None,
        "mean_wer": round(statistics.fmean([r["wer"] for r in ocr_rows]), 4) if ocr_rows else None,
        "rows": ocr_rows,
    }

    # ---- speech metrics
    speech_rows = []
    for image in data:
        if not image.speech_reference:
            continue
        speech_rows.append({"id": image.id,
                            "wer": word_error_rate(image.speech_reference, image.speech_hypothesis)})
    speech = {
        "mean_wer": round(statistics.fmean([r["wer"] for r in speech_rows]), 4) if speech_rows else None,
        "rows": speech_rows,
    }

    # ---- system metrics
    latencies = [d.inference_ms for d in data if d.inference_ms]
    system = {
        "latency_p50_ms": round(statistics.median(latencies), 1) if latencies else None,
        "latency_max_ms": round(max(latencies), 1) if latencies else None,
        "latency_samples": len(latencies),
        "note": "Latency here measures the illustrative fixture pipeline, not a GPU benchmark.",
    }

    return {
        "split": split,
        "evidence": Evidence.ILLUSTRATIVE.value,
        "dataset": {
            "name": "aethrix-eval-sample",
            "images": len(data),
            "provenance": "synthetic fixture shipped with the repository",
            "licence": "MIT (project generated)",
            "real_data_loader": "backend/app/services/evaluation.py::load_external",
        },
        "detection": detection,
        "ocr": ocr,
        "speech": speech,
        "system": system,
        "disclaimer": (
            "These numbers are computed by this repository from a synthetic, clearly "
            "illustrative fixture. They demonstrate the evaluation harness and are NOT a "
            "statement of field accuracy. Field validation with mobility specialists and "
            "blind participants is planned and has not yet been conducted."
        ),
    }


def load_external(path: str):  # pragma: no cover - documented extension point
    """Extension point for licensed datasets (COCO, VizWiz, ICDAR, NaijaOCR…).

    Implementations must record dataset licence and provenance before any metric
    is published in the UI.
    """
    raise NotImplementedError(
        "Provide a licensed loader and record provenance before publishing metrics."
    )
