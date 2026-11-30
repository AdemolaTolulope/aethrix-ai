# Publishing record

**Status: published ✅**

| Step | Result |
|---|---|
| Repository | <https://github.com/AdemolaTolulope/aethrix-ai> (public, default branch `main`) |
| Files pushed | 102 tracked files, verified against the GitHub tree API |
| Token permissions | contents: write confirmed (a `.probe` write returned `201`, then was removed) |
| CI (`ci.yml`) | ✅ success — backend tests on 3.11 and 3.12, frontend typecheck + build |
| Pages (`deploy-pages.yml`) | ✅ success — site published |
| Live demo | <https://ademolatolulope.github.io/aethrix-ai/> (HTTP 200, assets 200, hash deep links work) |
| Browser smoke test | ✅ zero JavaScript errors; street flow labels itself `illustrative` and states it cannot confirm crossing safety |

## Enablement details

- Pages was created via `POST /repos/{owner}/{repo}/pages` with `build_type: workflow`.
- The deploy workflow also carries `enablement: true`, so it self-heals if Pages is ever
  switched off.
- `dist/404.html` and `.nojekyll` are generated during the build so hash routes and
  asset paths resolve on a static host.

## Re-publishing

Any push to `main` triggers both workflows:

```bash
git add -A && git commit -m "feat: ..." && git push
```

Watch them at <https://github.com/AdemolaTolulope/aethrix-ai/actions>.

## Connecting a real backend later

The static build uses the in-browser engine because no API is reachable. To switch it to
a hosted FastAPI instance, rebuild with:

```bash
cd frontend
VITE_API_BASE=https://your-api.onrender.com VITE_ROUTER=browser VITE_BASE_PATH=/ npm run build
```

Then confirm `GET https://your-api.onrender.com/api/v1/system/capabilities` reports
`vision: ready` before telling anyone the live models are on. The header badge will read
`api live` only when that is genuinely true.
