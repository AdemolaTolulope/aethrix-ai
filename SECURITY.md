# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 1.0.x | ✅ |

## Reporting a vulnerability

Please **do not** open a public issue for a security problem.

Email the maintainer via the contact listed on
[github.com/AdemolaTolulope](https://github.com/AdemolaTolulope), or use GitHub's
private vulnerability reporting on this repository
(*Security → Report a vulnerability*).

Include: affected component, reproduction steps, impact, and whether user data
could be exposed. We aim to acknowledge within 72 hours and to ship a fix or
mitigation within 14 days for confirmed issues.

## What counts as a security issue here

Because AETHRIX processes camera frames and speech from blind and low-vision
users, the following are treated as high severity:

- Any path that persists an image, audio clip or transcript without explicit consent.
- Any bypass of the camera/microphone permission gate.
- Any way to make the safety policy emit a crossing-safety guarantee.
- Any secret leakage through the API, logs, error messages or the bundle.
- Cross-site scripting through OCR text, model labels or transcripts.
- Denial of service against the inference endpoints.

## Built-in controls

| Control | Implementation |
|---|---|
| Secret management | All credentials via environment; `.env` git-ignored; `.env.example` values empty |
| No credential exposure | No key is read in the frontend bundle; the browser talks only to our API |
| Data minimisation | Images processed in memory, never written to disk (`RETAIN_IMAGES=false`) |
| Consent gating | `getUserMedia` called only from an explicit user action, after a spoken prompt |
| Visible capture state | "Camera active" badge plus an `aria-live` announcement |
| Upload validation | MIME allow-list, 12 MB ceiling, empty-payload rejection |
| Transport | HTTPS everywhere on deployed hosts; HSTS at the platform layer |
| Logging hygiene | Route + status + duration only. No images, transcripts or PII |
| Response headers | `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` |
| Session deletion | `DELETE /api/v1/system/session/{id}`, announced to the user |
| Rate/size limits | Upload ceiling, batch ceiling, transcript length ceiling |
| Dependency hygiene | Pinned backend requirements; `npm audit` in CI |

## Operational recommendations

1. Set `CORS_ORIGINS` to your real frontend origin in production — not `*`.
2. Terminate TLS at the platform proxy and keep the API on private networking.
3. Set `RETAIN_IMAGES=false` permanently unless you have ethics approval and a
   documented consent flow.
4. Rotate any provider key that is ever pasted into a terminal, issue or chat.
5. Monitor `GET /api/v1/system/capabilities`: a provider silently flipping to
   `unavailable` is the first sign of a key or quota problem.

## Out of scope

- Findings that require physical access to the user's unlocked device.
- Missing headers on static GitHub Pages hosting (platform controlled).
- The deterministic demonstration providers returning fixed illustrative data —
  this is documented behaviour, clearly labelled in the UI.
