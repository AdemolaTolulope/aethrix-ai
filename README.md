<div align="center">

# AETHRIX

### Assistive Environmental & Tactile-Haptic Reasoning Intelligence eXperience

**BEYOND VISION. INTO INDEPENDENCE.**

An advanced multimodal AI, spatial intelligence and human-centred assistive technology
ecosystem for blind and low-vision people.

Built for the **Data Science Nigeria AI for Visually Impaired Hackathon 2026**.

[![CI](https://github.com/AdemolaTolulope/aethrix-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/AdemolaTolulope/aethrix-ai/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live%20demo-aethrix--ai-13D6E8)](https://ademolatolulope.github.io/aethrix-ai/)
[![Repo](https://img.shields.io/badge/repo-aethrix--ai-101D2E)](https://github.com/AdemolaTolulope/aethrix-ai)
[![License: MIT](https://img.shields.io/badge/license-MIT-20C997)](LICENSE)
[![Tests](https://img.shields.io/badge/backend%20tests-36%20passing-20C997)](#testing)
[![Accessibility](https://img.shields.io/badge/WCAG-2.2%20AA%20principles-13D6E8)](#accessibility)

</div>

---

## The problem in one paragraph

An estimated 2.7 million Nigerians live with significant visual impairment, and the
overwhelming majority of digital tools assume the user can see an icon, read a label or
navigate a menu. The result is not just inconvenience: it is exclusion from examination
instructions, medication labels, bus signage, classroom notes and independent mobility.
AETHRIX exists to close that gap with **maximum computational intelligence and minimum
human interaction complexity** — a blind user should never need to learn to operate software
in order to benefit from it.

## What AETHRIX actually is

A voice-first accessibility platform with seven specialised intelligence systems behind a
five-button interface. Open it, hear "Welcome to AETHRIX", press one large control or just
speak, and receive a plain-spoken answer.

```
Open app  →  hear welcome  →  press / speak  →  answer is spoken  →  ask a follow-up
```

No graphical menus are required for any essential task. No tiny icons. No instructions to read.

## The seven intelligence systems

| # | System | Responsibility | Where |
|---|--------|----------------|-------|
| 01 | **STREETWISE** | Camera-based environmental awareness, priority-ordered spoken reports, spatial relations, explicit uncertainty | `/lab/streetwise` |
| 02 | **VISIONCORE** | Detection, segmentation, classification, bounding-box interpretation, relation extraction — replaceable engine | `/lab/visioncore` |
| 03 | **SPATIA** | Five linked scene representations, from raw frame to navigable 3D world | `/lab/spatia` |
| 04 | **READX** | OCR, preprocessing, reading-order reconstruction, summarisation, grounded document QA | `/lab/readx` |
| 05 | **OBJECTIQ** | Conversational object understanding with principled refusals | `/lab/objectiq` |
| 06 | **AURACOG** | Intent routing, pipeline orchestration, confidence-aware generation, safety gating | `/lab/auracog` |
| 07 | **LUMEN** | Spoken learning, layered explanations, comprehension checks, accessibility profiles | `/lab/lumen` |

Plus three cross-cutting environments: the **Command Centre** (`/lab/command`),
**Accessibility Settings** (`/lab/settings`), and the **Evaluation lab** (`/lab/evaluation`),
and a **Guided Demonstration** runner (`/demo`) with six scripted scenarios.

## Screenshots

| Simple assistive mode | Command Centre |
|---|---|
| ![Simple mode](docs/screenshots/01-simple-assistive-mode.png) | ![Command centre](docs/screenshots/02-command-centre.png) |

| SPATIA 3D world | STREETWISE live |
|---|---|
| ![Spatia](docs/screenshots/03-spatia-3d.png) | ![Streetwise](docs/screenshots/04-streetwise.png) |

| READX documents | Evaluation |
|---|---|
| ![ReadX](docs/screenshots/06-readx.png) | ![Evaluation](docs/screenshots/10-evaluation.png) |

Full set in [`docs/screenshots/`](docs/screenshots).

### Try it now

**▶ <https://ademolatolulope.github.io/aethrix-ai/>** — no install, no account.

That build runs with no backend, so it uses the in-browser illustrative engine and the
header badge reads `offline demo`. Every result is tagged `illustrative`. To see the same
interface backed by the FastAPI service and real models, run the two commands under
[Quick start](#quick-start).

## Quick start

### Frontend (required)

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

The frontend runs **standalone**. If no API is reachable it automatically switches to the
in-browser illustrative engine, and the header badge changes from `api live` to
`offline demo` so nobody is misled about which engine answered.

### Backend (optional, for real models)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000     # http://localhost:8000/docs
```

The Vite dev server proxies `/api` to `http://127.0.0.1:8000` by default.
Point it elsewhere with `VITE_API_PROXY` or set `VITE_API_BASE` for a hosted API.

### Everything with zero configuration

```bash
cd backend && pip install -r requirements.txt && uvicorn app.main:app --port 8000 &
cd frontend && npm install && npm run dev
```

No API keys are required. With an empty `.env` the platform runs on deterministic
demonstration providers and labels every result `illustrative`.

## Configuration

Everything is environment driven, and every provider is optional.

| Variable | Default | Purpose |
|---|---|---|
| `VISION_PROVIDER` | `auto` | `auto · hosted · local · demo` — Hugging Face DETR, local Ultralytics YOLO, or deterministic |
| `HF_TOKEN` | – | Enables hosted Hugging Face vision inference |
| `VISION_MODEL` | `facebook/detr-resnet-50` | Any HF object-detection checkpoint |
| `OCR_PROVIDER` | `auto` | `auto · tesseract · paddle · demo` |
| `LLM_PROVIDER` | `auto` | `auto · openai · groq · ollama · demo` — any OpenAI-compatible endpoint |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | `api.openai.com/v1` / – / `gpt-4o-mini` | Reasoning endpoint |
| `CORS_ORIGINS` | `*` | Allowed origins, comma separated |
| `RETAIN_IMAGES` | `false` | **Never set true without a consent process and ethics review** |
| `MAX_UPLOAD_MB` | `12` | Upload ceiling |
| `SESSION_TTL_MINUTES` | `30` | Session lifetime |

Frontend: `VITE_API_BASE`, `VITE_API_PROXY`, `VITE_ROUTER`, `VITE_BASE_PATH`.

## Architecture

```
frontend (React 18 · TypeScript · Vite · Tailwind · Three.js)
│
├── accessibility/     settings, speech synthesis, live regions, haptics
├── components/voice/  VoiceDock · Transcript · CameraStage  (the product surface)
├── components/scene/  SpatiaViewer · Overlay · DepthField
├── three/             imperative Three.js urban world
├── pages/             simple mode + 10 laboratory environments
└── lib/               typed API client · offline engine · capture utilities
        │
        │  HTTP/JSON + multipart
        ▼
backend (FastAPI · Pydantic v2 · Python 3.11+)
│
├── core/       config · safety policy · schemas · spoken-text utilities
├── providers/  registry + demo / HuggingFace / Tesseract / Ultralytics / LLM
├── services/   street · reasoning · spatial · documents · objects · learning · evaluation
└── api/        versioned routes per intelligence system
```

Full details, sequence diagrams and the provider-swap contract:
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Safety and honesty

This is the part of AETHRIX we are most careful about. Every generated sentence passes
through a policy gate (`backend/app/core/safety.py`) **before** it is spoken.

**Hard constraints, enforced in code and tested in CI:**

1. AETHRIX never states that a crossing is safe.
2. Vehicle speed, distance and direction are never fabricated.
3. Absence of a detected object is never presented as evidence of absence.
4. Every street description ends with an explicit limitation statement.
5. Medication identity, dosage, product authenticity, food safety and chemical
   composition are refused, with a reason and a redirect.
6. Every illustrative artefact is tagged `illustrative` in the API response *and* in the UI.
7. An unconnected provider is reported as `unavailable`. It is never simulated as working.

AETHRIX is an **experimental environmental-awareness assistant**. It is not a certified
navigation device and does not replace white canes, guide dogs, traffic signals,
orientation and mobility specialists, or established mobility practice.
Read [`docs/SAFETY.md`](docs/SAFETY.md) and the machine-readable
`GET /api/v1/system/policy`.

## Accessibility

- Voice-first: the application speaks on open, and every response is spoken and visible.
- Five primary controls, each ≥ 84 px tall; Alt-key shortcuts for every action.
- Screen-reader semantics throughout: skip link, landmarks, live regions, focus management.
- Adjustable speech rate (×0.6–1.8), pitch, volume and voice (prefers Nigerian English).
- High-contrast mode, text scale to ×1.6, reduced motion, haptics where supported.
- Speech-recognition fallback: every capability remains reachable by button and keyboard.
- A separate **simple mode** hides all research controls. It is the default.
- 3D content always has a non-visual equivalent (object list, spoken selection).

Details and the audit checklist: [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md).

## Privacy

- Images are processed **in memory** and are not written to disk by the API.
- The camera opens only after an explicit, user-initiated action, and is visibly marked.
- Browser speech recognition runs on-device where available; audio is not sent to us.
- Request logs contain the route and duration only — never transcripts, images or PII.
- Settings live in `localStorage` on the user's own device.
- `DELETE /api/v1/system/session/{id}` clears session data; the UI announces the result.
- No secrets are committed; `.env` is git-ignored and `.env.example` carries empty values.

See [`SECURITY.md`](SECURITY.md).

## Testing

```bash
cd backend && python -m pytest -q          # 36 tests, all passing
cd frontend && npm run typecheck && npm run build
```

The suite covers the safety policy (including six known-unsafe phrasings), intent
routing, metric implementations, the full API contract, image-type rejection and
graceful degradation. See [`docs/TESTING.md`](docs/TESTING.md).

## Evaluation

The evaluation framework lives in `backend/app/services/evaluation.py` and is exposed at
`/lab/evaluation`. It computes precision, recall, F1, mAP@0.5, CER, WER and latency
statistics from whatever data it is given.

The dataset shipped with the repository is a **synthetic fixture**. Metrics computed from
it demonstrate the harness. They are **not** a statement of field accuracy, and the UI says
so on every card. Field validation with mobility specialists and blind participants is
planned and has not yet been conducted. See [`docs/EVALUATION.md`](docs/EVALUATION.md).

## Demonstration

Six scenarios, scripted for a seven-minute slot, in [`docs/DEMO.md`](docs/DEMO.md) and at
`/demo`:

- **A** Street description · **B** Reading a printed notice · **C** Identifying an object
- **D** Exploring an indoor scene in 3D · **E** Spoken study explanation
- **F** Using AETHRIX without seeing it — the closing argument

## Deployment

- **Frontend:** GitHub Pages — **live at <https://ademolatolulope.github.io/aethrix-ai/>**.
  Published automatically by `.github/workflows/deploy-pages.yml` on every push to `main`
  (Pages enabled, deployment verified, `CI` green). Vercel/Netlify configs are included for
  clean-URL hosting.
- **Backend:** Render / Fly / Railway via `backend/render.yaml` and the included `Dockerfile`.
- Health checks: `GET /api/v1/system/health`, `GET /api/v1/system/capabilities`.
- The demonstration works with **no** premium AI services configured.

Full runbook: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## API

Base path `/api/v1`. Interactive docs at `/docs`.

| Method | Endpoint | System |
|---|---|---|
| `GET` | `/system/health` · `/system/capabilities` · `/system/policy` | system |
| `POST` | `/street/assess` · `/street/scene-graph` | STREETWISE |
| `GET` | `/street/world` | STREETWISE |
| `POST` | `/vision/perceive` · `/vision/batch` | VISIONCORE |
| `POST` | `/spatial/reconstruct` | SPATIA |
| `GET` | `/spatial/world/{preset}` | SPATIA |
| `POST` | `/read/document` · `/read/ocr` · `/read/question` · `/read/preprocess-report` | READX |
| `POST` | `/object/identify` | OBJECTIQ |
| `POST` | `/assistant/turn` · `GET /assistant/classify` | AURACOG |
| `POST` | `/learn/explain` · `/learn/lesson` · `GET /learn/profile/{name}` | LUMEN |
| `GET` | `/evaluation/suite` · `POST /evaluation/metrics` | evaluation |
| `DELETE` | `/system/session/{id}` | privacy |

Reference: [`docs/API.md`](docs/API.md).

## Roadmap

Near, medium and long term — real-time awareness, depth estimation, wearable and
smart-glasses integration, offline multimodal inference, Yoruba / Hausa / Igbo / Pidgin
packs, transport information, indoor accessibility mapping, community deployment and
institutional partnerships. See [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Repository layout

```
aethrix-ai/
├── backend/         FastAPI service, providers, services, tests
├── frontend/        React + TypeScript + Three.js application
├── docs/            architecture, API, safety, accessibility, evaluation, deployment
├── presentation/    10–12 slide hackathon deck (.pptx) + demo script
└── .github/         CI and Pages deployment workflows
```

## Contributing

Contributions are welcome, particularly from blind and low-vision users, orientation and
mobility specialists, Nigerian language speakers and accessibility researchers. Read
[`CONTRIBUTING.md`](CONTRIBUTING.md) first — the safety and honesty rules are not negotiable.

## Status

| Check | Result |
|---|---|
| Repository | <https://github.com/AdemolaTolulope/aethrix-ai> · public · 102 tracked files |
| CI | ✅ backend suite (Python 3.11 + 3.12) and frontend typecheck/build |
| Pages deployment | ✅ live, assets served, deep links verified in a headless browser |
| Public demo smoke test | ✅ zero JS errors · street flow returns the limitation statement · no affirmative safety claim |
| Backend tests | ✅ 36/36 |
| Hosted model endpoint | ⬜ not deployed — run the API yourself with [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) |

## Licence

MIT — see [`LICENSE`](LICENSE).

## Acknowledgements

Data Science Nigeria and the AI for Visually Impaired Hackathon 2026 for the mandate;
the open-source vision, OCR and speech communities whose models make this possible; and
the blind and low-vision community whose lived expertise must shape what comes next.

<div align="center">

**Maximum computational intelligence. Minimum human interaction complexity.**

</div>
