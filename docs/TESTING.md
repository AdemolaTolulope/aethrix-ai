# Testing

## Running the suite

```bash
cd backend
python -m pytest -q                     # 36 tests
python -m pytest -q -k safety           # safety policy only
python -m pytest -q --tb=short          # compact failures
```

```bash
cd frontend
npm run typecheck                       # tsc --noEmit, strict
npm run build                           # production build must succeed
npm run build:static                    # GitHub Pages variant (hash routing)
```

## What is covered

### Safety policy (`test_aethrix.py`)
Parametrised over six known-unsafe phrasings — safe-to-cross claims, road-clear claims,
absolute clearance, safety guarantees, fabricated speeds and metric navigation commands.
Each must be blocked, softened or replaced, and the output must not contain the original
claim. Also asserts the limitation statement is appended exactly once and that clean text
passes through untouched.

### Intent routing
Seven canonical utterances map to their expected intents, including the ambiguity case
("explain this document" must be `learn.explain`, not `read.document`). Unknown input must
produce a clarification pipeline rather than a guess.

### Metrics
IoU identity, disjoint and overlapping cases; CER/WER zero-error and single-substitution;
confusion-matrix precision/recall/F1; the suite must self-label as illustrative and carry
its disclaimer.

### API contract
Root and health payloads; capability states restricted to real values; policy guarantees
present; street assessment never containing "safe to cross"; perception schema and
confidence bounds; `415` on a text upload; document blocks and reading order present;
medical refusal on `object/identify`; assistant turn intent + routing + limits; capture
prompt when no image is supplied; `metric_reconstruction: false` from SPATIA; `404` for an
unknown world preset; `400` for an invalid explanation level; idempotent session deletion;
ad-hoc metrics endpoint; scene-graph priority weighting.

### Frontend verification performed
- Production and static builds succeed under `strict` TypeScript.
- Headless Chromium screenshot pass over all 12 routes with **zero console errors**.
- Offline path exercised end to end: no API → `offline demo` badge → demonstration frame
  → spoken street report containing the limitation statement and the `illustrative` tag.

## Test data

All images used in tests are generated at runtime with Pillow (solid colour PNGs). No
personal image, no unlicensed dataset and no downloaded asset is used anywhere in CI.

## CI

`.github/workflows/ci.yml` runs on every push and pull request:

1. `ruff` and `pytest` for the backend on Python 3.11 and 3.12.
2. `npm ci`, `tsc --noEmit`, `vite build` for the frontend on Node 20.
3. `npm audit --audit-level=high` (non-blocking report).

`.github/workflows/deploy-pages.yml` publishes the static demo to GitHub Pages on `main`.

## Manual checks before a release

- [ ] `npm run build` and `npm run build:static` both clean
- [ ] Keyboard-only pass on `/`, `/demo`, `/lab/streetwise`, `/lab/spatia`
- [ ] High-contrast + text ×1.6: no clipped labels, no horizontal scroll
- [ ] Reduced motion: 3D stops rotating, no sweeping animation
- [ ] `/api/v1/system/capabilities` states match the `.env` actually deployed
- [ ] A street assessment spoken aloud by a human: does any sentence imply safety?
- [ ] `git grep -iE "api[_-]?key|token|secret" -- ':!*.md' ':!.env.example'` returns nothing

## Adding tests

Every behaviour change in `backend/app` needs a test. Prefer asserting the *spoken*
consequence over the internal function: if a change could alter what a blind user hears,
the test should fail when it does.
