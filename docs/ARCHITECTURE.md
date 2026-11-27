# AETHRIX Architecture

> Maximum computational intelligence. Minimum human interaction complexity.

## 1. Design principles

| Principle | Consequence in the code |
|---|---|
| The user may not see anything | Every output has a spoken form and a live-region announcement; visual UI is the redundancy |
| A blind user must reach every capability | One `VoiceDock` with five ≥84 px controls and Alt shortcuts drives all seven systems |
| Research UI must never obstruct the product | Two modes sharing one codebase: `simple` (default) and `lab` |
| Models must be replaceable | `providers/registry.py` is the only place wiring is decided; services depend on protocols |
| Never claim what was not measured | `Evidence` enum travels with every result and is rendered by `EvidenceTag` |
| A wrong safety claim is worse than no answer | `core/safety.py` gates every generated sentence before speech |
| It must work in Lagos, not just in a lab | Client-side compression, on-device speech, deterministic offline engine, no polling |

## 2. System context

```
 ┌──────────────┐   voice / touch / keyboard   ┌───────────────────────────────┐
 │ Blind or     │ ───────────────────────────► │  AETHRIX frontend (browser)   │
 │ low-vision   │ ◄─────────────────────────── │  React 18 · TS · Three.js     │
 │ user         │      spoken + visible reply  └──────────────┬────────────────┘
 └──────────────┘                                             │ HTTPS /api/v1
                                                              ▼
                                             ┌────────────────────────────────┐
                                             │  AETHRIX API (FastAPI)         │
                                             │  routing · safety · orchestration│
                                             └───┬────────────┬───────────┬───┘
                                                 │            │           │
                                   ┌─────────────▼──┐ ┌───────▼─────┐ ┌───▼─────────┐
                                   │ Vision provider│ │ OCR provider│ │ LLM provider│
                                   │ HF DETR / YOLO │ │ Tesseract   │ │ OpenAI-compat│
                                   │ / demo         │ │ / Paddle    │ │ / Ollama /demo│
                                   └────────────────┘ └─────────────┘ └─────────────┘
```

Two deployment shapes are supported:

1. **Full stack** — frontend on Vercel/Netlify, API on Render/Fly. Real models when keys exist.
2. **Static-only** — the frontend on GitHub Pages with the in-browser illustrative engine.
   The header badge reads `offline demo`, and every artefact stays tagged `illustrative`.

## 3. Request lifecycle (a street description)

```
1  User presses "Describe my surroundings" (or says it)
2  CameraStage requests permission AFTER the spoken prompt; user captures a frame
3  compressImage() downscales to ≤1024 px client-side  ← data cost control
4  POST /api/v1/street/assess  (multipart)
5  _perceive()  →  provider.perceive(image, hint="street")
6  DemoVisionProvider emits a scene (or HF DETR runs) → PerceptionResult
       { detections[], segments[], relations[], uncertainty_notes[], evidence }
7  street.assess() ranks entities by safety priority, composes sentences
8  safety.enforce()  → blocks/softens unsafe claims, returns an audit record
9  safety.with_limits() appends the limitation statement exactly once
10 StreetAssessment returned; frontend speaks it, renders it, logs the audit
```

Steps 7–9 are deterministic and unit-tested. Step 6 is the only model-dependent step,
which is why the safety layer is model-independent by design.

## 4. Backend module map

```
backend/app/
├── main.py                 app factory, CORS, gzip, timing + privacy middleware
├── core/
│   ├── config.py           pydantic-settings; every provider optional
│   ├── safety.py           the policy gate — regex block list, softening, limits
│   ├── schemas.py          the API contract shared by all seven systems
│   └── text.py             sentence casing, numbers-to-words for natural speech
├── providers/
│   ├── base.py             Protocol definitions: VisionProvider, OcrProvider, LanguageProvider
│   ├── registry.py         single wiring decision point + capability inventory
│   ├── demo.py             deterministic illustrative vision / OCR / language
│   ├── live.py             HuggingFace DETR, Tesseract, OpenAI-compatible LLM
│   └── local_vision.py     Ultralytics YOLO (offline, lazy import)
├── services/
│   ├── street.py           STREETWISE: priority ranking, relations, scene graph
│   ├── reasoning.py        AURACOG: weighted intent routing, composition, LLM refinement
│   ├── spatial.py          SPATIA: 2.5D relational reconstruction + authored world
│   ├── documents.py        READX: preprocess → OCR → reading order → summary → QA
│   ├── objects.py          OBJECTIQ: knowledge base + principled refusals
│   ├── learning.py         LUMEN: layered explanation, quizzes, accessibility profiles
│   └── evaluation.py       metrics (IoU, AP, CER, WER, confusion) + illustrative fixture
└── api/routes.py           23 endpoints, one router per system, versioned
```

## 5. Provider swap contract

A provider is any object satisfying the protocol in `providers/base.py`:

```python
class VisionProvider(Protocol):
    info: ProviderInfo
    async def perceive(self, image: bytes, *, hint: str | None = None) -> PerceptionResult: ...
```

To add a model:

1. Implement the protocol. Set `info.state` from real preconditions (key present,
   binary installed, weights found). Never assume.
2. Register it in `registry.vision()` behind an environment value.
3. Add the row to the model-swap matrix in `pages/VisionCore.tsx`.

Nothing else changes. No service imports a concrete provider, so a swap cannot ripple.

## 6. Frontend module map

```
frontend/src/
├── accessibility/AccessibilityProvider.tsx   settings, SpeechSynthesis, live region, haptics
├── lib/api.ts                                typed client, compression, offline fallback
├── lib/offline.ts                            browser-side illustrative engine (mirrors demo.py)
├── lib/capture.ts                            camera, speech recognition, synthetic frames
├── three/UrbanWorld.ts                       imperative Three.js Lagos street block
├── components/
│   ├── voice/VoiceDock.tsx                   five controls + microphone + shortcuts
│   ├── voice/CameraStage.tsx                 consent gating + active indicator
│   ├── voice/Transcript.tsx                  visible + aria-live log
│   ├── scene/SpatiaViewer.tsx                accessible 3D wrapper (layers, object list)
│   ├── scene/Overlay.tsx                     SVG detections / masks (screen-reader list)
│   ├── scene/DepthField.tsx                  relative depth grid
│   └── ui/Primitives.tsx                     Panel, EvidenceTag, Metric, Meter, Disclaimer
└── pages/                                    simple mode + 11 laboratory environments
```

### Accessibility data flow

`AccessibilityProvider` is the single source of truth. `useAccessibility()` exposes
`speak / stop / repeat` plus `settings`. Every page calls the same announcer, so the
screen-reader live region and the visible transcript can never disagree.
Settings persist to `localStorage` and apply as CSS classes on `<html>`:

```
aethrix-large          → --ax-font-scale (up to 1.6)
aethrix-contrast       → palette overridden to pure black/white/cyan
aethrix-reduce-motion  → animation and transition durations collapsed
```

## 7. Why the offline engine exists

Judges may evaluate AETHRIX on a static host, or a school may deploy it on a laptop with
no connectivity. Rather than degrade to a broken screen, the client detects "no API"
(0 / 404 / 405 / 501 / 502 / 503 / 504) and serves a faithful illustrative response from
`lib/offline.ts`, which mirrors `providers/demo.py` sentence for sentence.

This is explicitly *not* hidden: `GET /system/capabilities` returns
`environment: "offline-demo"`, and the header badge reads `offline demo`.

## 8. Data flow and privacy boundaries

```
camera ──► canvas ──► compressed JPEG (in memory) ──► multipart ──► API
                                                                     │
                                                     processed in RAM │
                                                                     ▼
                                                            response discarded
```

- No image is ever written to server disk (`RETAIN_IMAGES=false` enforces this).
- The frontend revokes object URLs when a capture is replaced or the page unmounts.
- Speech recognition is browser-side; audio never reaches the API.
- Logs record `METHOD path status duration` only.

## 9. Performance and constraints

| Constraint | Mitigation |
|---|---|
| Metered mobile data | Client-side downscale to 1024 px + JPEG q0.82 (typically −90%); gzip responses |
| Low-end Android | Browser speech APIs (no audio upload); Three.js pixel ratio capped at 2; lazy-loaded offline chunk |
| Intermittent connectivity | Deterministic local engine; single request per turn; no polling |
| Battery | Camera tracks stopped on unmount and on Stop; rAF loop paused with the view |
| Model latency | Providers report measured `inference_ms`; UI shows it rather than hiding it |
| Cold start | Heavy ML imports (torch, ultralytics, pytesseract) are lazy inside provider methods |

## 10. Extension points

- **New language** — add to `documents.LANGUAGE_PACKS` and ship OCR traineddata; the
  pipeline is tokeniser-agnostic.
- **New sensor** — implement `VisionProvider` over a depth camera or LiDAR feed; SPATIA
  already distinguishes `depth_source`.
- **New device** — the API is transport-agnostic JSON; smart glasses only need the
  `/street/assess` and `/read/document` contracts.
- **New metric** — extend `services/evaluation.py`; the UI reads whatever the suite returns.
