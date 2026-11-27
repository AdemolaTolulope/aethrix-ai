# Contributing to AETHRIX

Thank you for considering a contribution. AETHRIX is assistive technology: a
bug here can mislead someone about the world in front of them. Our contribution
rules are therefore stricter than a typical project's.

## The three non-negotiables

1. **Never weaken the safety policy.** No PR may remove, relax or bypass a check
   in `backend/app/core/safety.py` or the refusals in `app/services/objects.py`.
2. **Never present illustrative data as measured.** Anything synthetic must be
   tagged `Evidence.ILLUSTRATIVE` and rendered with an `EvidenceTag`.
3. **Never claim an unconnected capability works.** A provider without
   credentials must report `UNAVAILABLE`.

PRs that break these will be closed, however impressive the feature.

## Ways to contribute that matter most

- **Lived experience.** If you are blind or low-vision, your report on any flow
  is the most valuable contribution available. Please open an issue describing
  what you were trying to do and where it failed.
- **Nigerian languages.** Yorùbá, Hausa, Igbo and Nigerian Pidgin packs: OCR
  traineddata, diacritic handling, tokenisers and TTS voices.
- **Orientation and mobility expertise.** Review our street wording for
  misleading implications we have not spotted.
- **Accessibility testing.** NVDA, JAWS, TalkBack, VoiceOver passes with steps.
- **Model integration.** New vision/OCR providers behind the existing protocols.

## Development setup

```bash
git clone https://github.com/AdemolaTolulope/aethrix-ai.git
cd aethrix-ai

# backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m pytest -q
uvicorn app.main:app --reload --port 8000

# frontend (second terminal)
cd frontend
npm install
npm run dev
```

## Before you open a PR

```bash
cd backend && python -m pytest -q            # must stay green
cd frontend && npm run typecheck && npm run build
```

- Add a test for any behaviour change in `backend/tests/`.
- If you touch spoken output, read it aloud. Short sentences. No jargon.
- If you touch a UI control, check the keyboard path and the 84 px target.
- If you add a provider, register it in `app/providers/registry.py` and add its
  row to the model-swap matrix in `frontend/src/pages/VisionCore.tsx`.
- Update the relevant document in `docs/`.

## Commit style

Conventional commits: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `perf:`,
`a11y:`, `chore:`. Scope where useful: `feat(streetwise): report kerb edges`.

## Code style

- Python: type hints on public functions, `ruff`-clean, docstrings that explain
  *why* rather than restating the signature.
- TypeScript: `strict` mode, no `any` in new code, components under ~250 lines.
- Comments must explain intent. A comment that repeats the code is noise.

## Reviewing

Two things are checked on every PR: does it make the product safer or more
usable for a blind user, and does it stay honest about what it cannot do.

## Code of conduct

Be direct about code and generous with people. Accessibility work attracts
people who have been excluded by technology for years — that experience is
expertise, not a support request.
