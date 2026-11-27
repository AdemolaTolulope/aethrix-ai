# AETHRIX API Reference

Base URL: `/api/v1` · Interactive OpenAPI docs: `/docs` · ReDoc: `/redoc`

Every response carries `X-AETHRIX-Processing-Ms` and `X-AETHRIX-Safety-Policy`.

## Conventions

### Evidence provenance

Every payload that contains spatial, visual or textual inference declares its
`evidence` field. The UI renders it as a visible tag; clients must not drop it.

| Value | Meaning |
|---|---|
| `measured` | Computed from live inference in this session |
| `estimated` | Model estimate (depth ordering, monocular cues) — not metric |
| `illustrative` | Clearly-labelled demonstration data, not a live model result |
| `unavailable` | The capability is not connected |

### Provider states

`ready` (configured and credentialed) · `demo` (deterministic illustrative) ·
`unavailable` (not configured — never simulated as working).

### Error format

```json
{ "detail": "Unsupported image type 'text/plain'. Use JPEG, PNG or WEBP." }
```

`400` malformed · `413` too large · `415` unsupported media · `404` unknown preset ·
`500` internal (no personal data recorded) · `503` unavailable in offline mode.

---

## System

### `GET /system/health`

```json
{
  "status": "ok",
  "version": "1.0.0",
  "environment": "development",
  "uptime_seconds": 1284.3,
  "providers": { "vision": "demo", "ocr": "demo", "llm": "demo", "stt": "ready", "tts": "ready", "depth": "demo" },
  "data_policy": { "retains_images": false, "session_ttl_minutes": 30, "max_upload_mb": 12 }
}
```

`status` is `degraded` when any provider is `unavailable`.

### `GET /system/capabilities`

Provider inventory with human-readable `detail` strings, supported intents, language
packs and the safety policy version. The frontend header badge is driven by this call.

```json
{
  "providers": [
    { "name": "aethrix-demo-vision", "kind": "vision", "state": "demo",
      "detail": "Deterministic illustrative perception used when no vision model is configured.",
      "model": "illustrative-scene-v1", "latency_hint_ms": 180 }
  ],
  "intents": ["street.describe", "read.document", "object.identify", "spatial.explore",
              "learn.explain", "settings.adjust", "system.repeat", "system.help", "system.stop"],
  "languages": { "eng": { "label": "English", "status": "supported" },
                 "yor": { "label": "Yorùbá", "status": "planned" } },
  "safety_policy_version": "2026.1",
  "disclaimers": ["Environmental awareness only. Not a certified navigation device.", "..."]
}
```

### `GET /system/policy`

Machine-readable statement of the safety contract: guarantees, prohibited claim
classes, and the disclaimers the platform must attach.

### `DELETE /system/session/{session_id}`

Idempotent. The API stores no images, so this clears the client cache and returns
`{ "deleted": true, "detail": "..." }`.

---

## STREETWISE — `01`

### `POST /street/assess`

`multipart/form-data`: `file` (JPEG/PNG/WEBP, ≤12 MB), optional `hint` (`street` | `indoor`).

```json
{
  "spoken": "Here is what the camera shows. Two vehicles are clearly visible in the carriageway. I am not measuring their speed or distance. A pedestrian crossing marking appears visible ahead. A marking does not mean traffic has stopped. A traffic light is detected, but I cannot confirm which signal is showing. ... What I cannot confirm: ... I cannot confirm whether it is safe to cross. Please use your cane, any audible or tactile signals, and your usual orientation and mobility practice.",
  "priority_items": ["2 vehicle(s) in carriageway", "crossing marking visible", "traffic light detected (signal unconfirmed)"],
  "uncertainty": ["Vehicle motion and speed are not measured from one frame.", "..."],
  "crossing_marking_visible": true,
  "traffic_light_visible": true,
  "safety_audit": { "blocked": [], "softened": false, "policy_version": "2026.1", "context": "street" },
  "perception": { "detections": ["..."], "segments": ["..."], "relations": ["..."],
                  "environment": "outdoor_street", "inference_ms": 187.4,
                  "provider": "aethrix-demo-vision", "evidence": "illustrative" }
}
```

`spoken` is the exact string the client speaks. It **always** contains an explicit
inability to confirm crossing safety.

### `POST /street/scene-graph`

Nodes carry a `priority` weight (vehicles 1.0 → buildings 0.2) used to order the
spoken report. Edges carry the relation predicate and confidence.

### `GET /street/world`

Authored Lagos street geometry for the SPATIA viewer — buildings, roads, crossing
marking, props, hazards and dynamic actors. Tagged `illustrative`.

---

## VISIONCORE — `02`

### `POST /vision/perceive`

`file`, optional `hint`, optional `annotations` (bool, default true — set false to omit
masks and relations for a lighter payload).

`PerceptionResult`:

```json
{
  "detections": [
    { "label": "vehicle", "confidence": 0.91,
      "bbox": { "x": 0.58, "y": 0.44, "w": 0.22, "h": 0.2, "normalized": true },
      "class_id": null, "provider": "aethrix-demo-vision" }
  ],
  "segments": [{ "label": "carriageway", "polygon": [[0.02,0.48],[0.98,0.44],[1.0,0.8],[0.0,0.82]],
                 "confidence": 0.94, "colour": "#2b3a4a" }],
  "relations": [{ "subject": "vehicle", "predicate": "approaching",
                  "object": "pedestrian crossing marking", "confidence": 0.62 }],
  "caption": "An urban street scene ...",
  "scene_class": "urban street, daytime",
  "environment": "outdoor_street",
  "inference_ms": 187.4,
  "provider": "aethrix-demo-vision",
  "evidence": "illustrative",
  "uncertainty_notes": ["Vehicle motion and speed are not measured from one frame."]
}
```

### `POST /vision/batch`

Up to 8 images. Returns per-file detection counts, timings and top label. Intended for
researcher throughput checks, not user flows.

---

## SPATIA — `03`

### `POST /spatial/reconstruct`

```json
{
  "coordinate_system": "normalised screen-space with pseudo-depth (not metres)",
  "evidence": "estimated",
  "depth_source": "ground-plane heuristic",
  "metric_reconstruction": false,
  "metric_reconstruction_note": "Metric reconstruction requires stereo, LiDAR or IMU fusion ...",
  "objects": [{ "id": "obj-03", "label": "vehicle", "confidence": 0.91,
                "position": { "lateral": 0.38, "depth": 0.62, "elevation": 0.55 },
                "lateral_description": "slightly right of centre",
                "depth_description": "mid-ground",
                "evidence": "estimated", "illustrative_height_m": 1.2 }],
  "layers": [{ "id": "hazards", "name": "Safety-relevant", "count": 5,
               "objects": ["kerb edge","obstacle","stairs","vehicle"] }],
  "scene_graph": { "nodes": ["..."], "edges": ["..."] },
  "uncertainty": ["Depth ordering is inferred from ground-plane position, not measured."]
}
```

`metric_reconstruction` is `false` by contract for single-frame input. Clients must not
relabel `position` values as metres.

### `GET /spatial/world/{preset}`

`street` | `corridor` | `object`. `404` otherwise.

---

## READX — `04`

### `POST /read/document`

`file`, optional `summarise` (bool, default true).

```json
{
  "summary": "This notice explains examination rules. Candidates must arrive ...",
  "key_points": ["..."],
  "structure": [{ "type": "title", "text": "FEDERAL REPUBLIC OF NIGERIA", "confidence": "0.94" }],
  "questions": ["What are the key requirements in this document?"],
  "reading_seconds": 30,
  "ocr": {
    "text": "FEDERAL REPUBLIC OF NIGERIA\n...",
    "blocks": [{ "text": "NOTICE TO CANDIDATES", "bbox": { "x": 0.06, "y": 0.08, "w": 0.84, "h": 0.035, "normalized": true },
                 "confidence": 0.91, "block_type": "title" }],
    "mean_confidence": 0.905,
    "language": "eng",
    "reading_order": [0, 1, 2],
    "provider": "aethrix-demo-ocr",
    "inference_ms": 208.6,
    "evidence": "illustrative",
    "uncertain": false
  }
}
```

`uncertain: true` means the caller **must** surface a verification warning.

### `POST /read/ocr`

OCR only, after preprocessing and reading-order reconstruction.

### `POST /read/question`

`file` + `question`. Returns a grounded answer citing the supporting sentence, or an
explicit "I could not find that in the document. I will not guess."

### `POST /read/preprocess-report`

Returns the preprocessing steps actually applied (grayscale, autocontrast, upscale,
median filter) and timings — used by the READX laboratory to show real work.

---

## OBJECTIQ — `05`

### `POST /object/identify`

`file`, optional `question`.

```json
{
  "spoken": "I think this is a plastic bottle, the kind used for packaged drinking water or soft drinks, recognised confidently. It is typically used for holding drinking water, carrying a beverage, reusable storage container. Visible features: cylindrical, usually transparent or tinted plastic, screw cap.",
  "label": "bottle",
  "attributes": ["cylindrical", "usually transparent or tinted plastic", "screw cap"],
  "label_text": "AQUA PURE TABLE WATER — 75cl",
  "follow_ups": ["Would you like me to read the label aloud?"],
  "caveats": ["Illustrative demonstration perception, not a live model result."],
  "perception": { "...": "PerceptionResult" }
}
```

Questions touching medication, authenticity, food safety or chemical composition receive
a refusal paragraph in `spoken` and an entry in `caveats`. This is specified behaviour.

---

## AURACOG — `06`

### `POST /assistant/turn`

`multipart/form-data`: `transcript` (≤800 chars), optional `file`, optional `session_id`.

```json
{
  "transcript": "describe the road ahead",
  "reply": "Here is what the camera shows. Two vehicles are clearly visible ...",
  "intent": "street.describe",
  "routing": {
    "intent": "street.describe",
    "confidence": 0.75,
    "pipeline": ["capture","preprocess","vision.detect","vision.segment","scene.graph","safety.audit","speech.synthesise"],
    "provider": "aethrix-demo-language",
    "rationale": "Matched phrase 'road ahead' → street.describe",
    "requires_camera": true
  },
  "perception": { "...": "PerceptionResult" },
  "latency_ms": 231.4,
  "safety_audit": { "blocked": [], "softened": false, "policy_version": "2026.1", "context": "street" }
}
```

### `GET /assistant/classify?q=...`

Routing decision only — no inference. Useful for testing command phrasing.

---

## LUMEN — `07`

### `POST /learn/explain`

`file` + `level` (`primary` | `secondary` | `tertiary` | `professional`).

```json
{
  "level": "secondary",
  "spoken": "Here is what this document is saying, in order. ...",
  "key_terms": ["examination","candidates","accessibility"],
  "comprehension_check": [{ "question": "How early must candidates arrive?",
                            "answer_hint": "Thirty minutes before the scheduled start time." }],
  "evidence": "illustrative",
  "word_count": 118,
  "estimated_study_minutes": 1
}
```

### `GET /learn/profile/{name}`

`default` | `low_vision` | `blind_power_user` | `first_time_learner` | `low_bandwidth`.
Returns speech rate, verbosity, contrast, font scale, haptics and motion preferences.

### `POST /learn/lesson`

`title` + `text` → segmented lesson with pauses and comprehension checks, generated only
from the supplied text.

---

## Evaluation

### `GET /evaluation/suite`

```json
{
  "split": "illustrative",
  "evidence": "illustrative",
  "dataset": { "name": "aethrix-eval-sample", "images": 7,
               "provenance": "synthetic fixture shipped with the repository",
               "licence": "MIT (project generated)" },
  "detection": { "precision": 0.857, "recall": 0.857, "f1": 0.857, "map50": 0.818,
                 "samples": 3, "ground_truth_boxes": 7 },
  "ocr": { "mean_cer": 0.0152, "mean_wer": 0.1181, "rows": ["..."] },
  "speech": { "mean_wer": 0.1, "rows": ["..."] },
  "system": { "latency_p50_ms": 620, "latency_max_ms": 1420, "latency_samples": 7 },
  "disclaimer": "These numbers are computed ... NOT a statement of field accuracy. ..."
}
```

### `POST /evaluation/metrics`

Ad-hoc calculators for researchers:

```json
{ "iou": [[0.1, 0.2, 0.3, 0.4], [0.12, 0.22, 0.28, 0.42]] }   → { "iou": 0.71 }
{ "cer": ["reference text", "hypothesis text"] }              → { "cer": 0.03, "wer": 0.2 }
{ "confusion": [8, 2, 2] }                                    → { "precision": 0.8, "recall": 0.8, "f1": 0.8 }
```

---

## Client example

```ts
const form = new FormData();
form.append('file', frame, 'capture.jpg');
form.append('hint', 'street');

const response = await fetch('/api/v1/street/assess', { method: 'POST', body: form });
const assessment = await response.json();

// The audit trail is part of the contract — display it in research contexts.
console.assert(!/safe to cross/i.test(assessment.spoken));
speechSynthesis.speak(new SpeechSynthesisUtterance(assessment.spoken));
```
