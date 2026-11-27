# Evaluation Methodology

> The number is only as honest as its provenance.

## 1. What this framework is for

AETHRIX makes accessibility claims, so it must be measurable. The framework in
`backend/app/services/evaluation.py` computes standard metrics from whatever data it is
given, and the UI shows each figure with its provenance. Two categories exist and are
never mixed:

| Category | Example | How it is labelled |
|---|---|---|
| **Computed** | Precision, recall, F1, mAP@0.5, CER, WER, latency — derived by this repository from present data | `evidence: measured` (of the fixture) |
| **Illustrative** | The synthetic sample fixture shipped in the repo | `evidence: illustrative` |
| **Not yet measured** | Field accuracy, task completion with blind participants | Listed explicitly as "not yet measured" |

There are **no fabricated benchmarks** and **no invented user studies** in this project.

## 2. Implemented metrics

### Detection
- Greedy matching at IoU ≥ 0.5, per class.
- `precision = TP/(TP+FP)`, `recall = TP/(TP+FN)`, `F1 = 2PR/(P+R)`.
- `mAP@0.5` via 11-point interpolated average precision.
- Reproducible: `POST /api/v1/evaluation/metrics {"confusion": [8,2,2]}` → `{precision:0.8, recall:0.8, f1:0.8}`.

### OCR
- Character Error Rate: `Levenshtein(ref, hyp) / len(ref)`.
- Word Error Rate: same over token sequences.
- Reported per document and as a mean; low-confidence blocks are flagged separately
  because a mean hides the single wrong digit that ruins an examination date.

### Speech
- WER against reference transcripts for recognition quality.
- Latency measured at the turn level (`AssistantTurn.latency_ms`), inclusive of inference.

### System
- p50 and max latency, sample counts, plus the provider identity that produced each result
  (a metric without its provider is meaningless).

## 3. The shipped fixture

`sample_dataset()` contains 7 synthetic items — three detection scenes (Lagos street,
okada/bus, indoor corridor), two OCR pairs, two speech pairs. It exists so CI can exercise
the harness end to end without licensed data or a GPU.

Current output (`GET /api/v1/evaluation/suite`):

```
detection   precision 0.857 · recall 0.857 · F1 0.857 · mAP@0.5 0.818
ocr         mean CER 0.0152 · mean WER 0.1181
speech      mean WER 0.100
system      p50 620 ms · max 1420 ms
```

**These numbers describe the harness, not the product.** They are printed here so a
reviewer can confirm the maths is real — not so they can be quoted as accuracy.

## 4. Adding real data

`load_external(path)` is the documented extension point. Before any metric from real data
is published in the UI, a loader must record:

1. Dataset name, version and licence.
2. Provenance and consent basis (especially for any image of a person).
3. Split definitions and what was held out.
4. Preprocessing applied before measurement.
5. The provider and model revision that produced predictions.

Datasets worth targeting, subject to licensing: COCO (detection baselines), VizWiz
(blind-user photography), ICDAR scene text, and a consented Nigerian street capture set
collected by the team — the last is the one that actually matters here.

## 5. Metrics we have built but not yet run

These are the evaluation instruments that decide whether AETHRIX is real:

| Instrument | Measure | Status |
|---|---|---|
| Object relations | Scene-graph triple agreement vs. human annotation | Designed |
| Scene description quality | Rubric scored by blind reviewers on usefulness, not fluency | Designed |
| Spatial interpretation errors | Rate of left/right and near/far inversions | Designed |
| Task completion | Unaided completion rate per task | Requires ethics approval |
| Time on task | Seconds from intent to completed task | Requires ethics approval |
| Trust calibration | Does the user correctly discount uncertain answers? | Requires ethics approval |
| Screen-reader compatibility | NVDA / TalkBack / VoiceOver pass rate per flow | Manual passes done; formal audit pending |
| Low-bandwidth behaviour | Turn latency and payload size on throttled 3G | Designed |
| Safety compliance | Unsafe-claim rate in generated output (target: 0) | ✅ Unit-tested per release |

## 6. Safety metrics are release-blocking

Unlike accuracy, safety is binary in CI. Every release runs the phrasing suite in
`tests/test_aethrix.py`, which asserts that known-unsafe strings ("It is now safe to
cross", "The road is clear", "45 km/h", "Turn left for 12 metres") are blocked, softened
or replaced. A regression fails the build.

## 7. Statistical honesty

With n=7 there is no confidence interval worth reporting, and none is shown. When real
data arrives, report per-class counts with the metric, use bootstrap confidence intervals
for proportions, and never aggregate across lighting or device conditions that differ
enough to change the failure mode.
