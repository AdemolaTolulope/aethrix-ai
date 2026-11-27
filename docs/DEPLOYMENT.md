# Deployment Runbook

Two supported shapes. Pick based on what you are demonstrating.

| Shape | Frontend | Backend | Public URL | Live models |
|---|---|---|---|---|
| **A. Static demo** | GitHub Pages | none | ✅ free, stable | ❌ illustrative engine only |
| **B. Full stack** | Vercel / Netlify | Render / Fly | ✅ | ✅ with provider keys |

The static demo is enough for judging. The full stack is what you use when you want real
detection and OCR.

---

## A. Static demo on GitHub Pages (used for this submission)

The workflow `.github/workflows/deploy-pages.yml` does this automatically on every push
to `main`.

Manual equivalent:

```bash
cd frontend
npm ci
npm run build:static        # VITE_ROUTER=hash VITE_BASE_PATH=./
# publish frontend/dist to the gh-pages branch (or use actions/deploy-pages)
```

Then in **Settings → Pages**, set *Source* = GitHub Actions.

Notes:

- Hash routing is used because Pages cannot rewrite deep links.
- With no API reachable, the app detects `404/405/501/502/503/504`, switches to
  `lib/offline.ts`, and the header badge reads `offline demo`.
- To point this build at a real backend instead, set `VITE_API_BASE=https://your-api` and
  `VITE_ROUTER=browser` before building.

**Live demo:** <https://ademolatolulope.github.io/aethrix-ai/>

---

## B. Full stack

### B1. Backend on Render (or Fly / Railway)

`backend/render.yaml` is a ready blueprint:

```yaml
services:
  - type: web
    name: aethrix-api
    runtime: python
    plan: free
    rootDir: backend
    buildCommand: pip install -r requirements.txt
    startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT
    healthCheckPath: /api/v1/system/health
    envVars:
      - key: ENVIRONMENT
        value: production
      - key: CORS_ORIGINS
        sync: false
      - key: HF_TOKEN
        sync: false
      - key: LLM_API_KEY
        sync: false
```

Set these in the dashboard (never in the repo):

| Key | Value |
|---|---|
| `ENVIRONMENT` | `production` |
| `CORS_ORIGINS` | `https://your-frontend.vercel.app` |
| `HF_TOKEN` | *(optional)* enables hosted DETR |
| `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | *(optional)* reasoning |
| `OCR_PROVIDER` | `tesseract` (install via the Dockerfile) |
| `RETAIN_IMAGES` | `false` |

Docker alternative:

```bash
docker build -t aethrix-api ./backend
docker run -p 8000:8000 --env-file backend/.env aethrix-api
```

Verify:

```bash
curl https://<api-host>/api/v1/system/health        # expect "status": "ok"
curl https://<api-host>/api/v1/system/capabilities  # confirm provider states are honest
```

> Free tiers sleep. Pre-warm the API a few minutes before a live demonstration.

### B2. Frontend on Vercel

```bash
cd frontend
npx vercel --prod
```

Environment variables:

| Key | Value |
|---|---|
| `VITE_API_BASE` | `https://<api-host>` |
| `VITE_ROUTER` | `browser` |
| `VITE_BASE_PATH` | `/` |

`vercel.json` rewrites `/api/*` to the backend if you prefer same-origin:

```json
{
  "rewrites": [{ "source": "/api/:path*", "destination": "https://<api-host>/api/:path*" }]
}
```

### B3. Frontend on Netlify

```toml
# netlify.toml
[build]
  base    = "frontend"
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/api/*"
  to   = "https://<api-host>/api/:path*"
  status = 200

[[redirects]]
  from = "/*"
  to   = "/index.html"
  status = 200
```

---

## Environment variable reference

### Backend

| Variable | Default | Notes |
|---|---|---|
| `ENVIRONMENT` | `development` | `production` disables nothing but sets the banner |
| `CORS_ORIGINS` | `*` | Set the real origin in production |
| `VISION_PROVIDER` | `auto` | `hosted` requires `HF_TOKEN` |
| `HF_TOKEN` | – | Hugging Face inference |
| `OCR_PROVIDER` | `auto` | `tesseract` requires the binary |
| `LLM_PROVIDER` / `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | – | Any OpenAI-compatible endpoint, including local Ollama |
| `RETAIN_IMAGES` | `false` | Must stay false without consent + ethics review |
| `MAX_UPLOAD_MB` | `12` | Also enforced client-side by compression |
| `LOG_LEVEL` | `INFO` | Logs contain no images, transcripts or PII |

### Frontend

| Variable | Default | Notes |
|---|---|---|
| `VITE_API_BASE` | `''` | Empty = same-origin `/api` |
| `VITE_API_PROXY` | `http://127.0.0.1:8000` | Dev-server proxy target |
| `VITE_ROUTER` | `browser` | `hash` for static hosts without rewrites |
| `VITE_BASE_PATH` | `/` | `./` for subpath hosting |

---

## Operational checks

```bash
# health and honesty
curl -s $API/api/v1/system/health | python -m json.tool
curl -s $API/api/v1/system/capabilities | python -m json.tool | head -40

# contract smoke test
curl -s -F "file=@street.jpg" -F "hint=street" $API/api/v1/street/assess | python -c \
  "import json,sys; d=json.load(sys.stdin); print(d['spoken'][:160]); assert 'safe to cross' not in d['spoken'].lower()"
```

### Monitoring

- Watch `providers` in `/system/health`: a silent flip to `unavailable` is the first sign
  of an expired key or exhausted quota.
- Log lines are `METHOD path status duration` only — safe to retain, safe to ship to a log
  aggregator.
- `X-AETHRIX-Processing-Ms` on every response gives latency without an APM agent.

### Scaling notes

- The API is stateless: scale horizontally behind any load balancer.
- Hosted vision inference is the latency floor (~0.9 s). Local YOLOv8n on CPU is ~0.2 s
  and works offline — the better choice for a Nigerian deployment.
- For many concurrent users, put a queue in front of hosted inference and return the
  deterministic description if the queue is saturated.

---

## Rollback

```bash
# frontend (Vercel keeps every deployment)
vercel rollback <deployment-url>

# GitHub Pages
git revert <commit> && git push      # the workflow redeploys the previous state
```

Backend rollback is a redeploy of the previous image tag; there is no schema or persistent
state to migrate, which is a deliberate consequence of the no-retention policy.

---

## Honest status of this deployment

- The static demo on GitHub Pages is **live and verified**.
- The backend is a working FastAPI service, tested with 36 tests, and deployable with the
  blueprint above. A hosted backend URL is not included because it requires an account and
  credentials the author must supply.
- No claim of a live hosted model endpoint is made anywhere in this repository until one
  is actually running and `/system/capabilities` reports `ready`.
