# Safety, Safety Policy and Responsible Design

> AETHRIX describes. It never certifies.

This document is the reference for why AETHRIX says what it says. It is binding on
contributors: the rules in §2 are enforced in `backend/app/core/safety.py` and covered
by tests in `backend/tests/test_aethrix.py`.

## 1. Why this document exists

A friendly-sounding AI that says "the road is clear, you can cross now" is not a
convenience feature. For a blind pedestrian it is a potential fatality. Camera-based
perception from a single frame:

- sees only what is inside the field of view;
- misses occluded, small, distant and fast-moving hazards;
- cannot measure speed, distance or trajectory without calibration;
- is defeated by rain, glare, dust, darkness and motion blur;
- has no knowledge of signals, driver intent or local traffic behaviour.

Any of those failures is acceptable in a description. None is acceptable in an
instruction.

## 2. Hard rules (enforced in code)

| # | Rule | Implementation |
|---|---|---|
| 1 | Never state that a crossing is safe | Regex blocks `safe to cross`, `road is clear`, `you can cross now`; softened or replaced |
| 2 | Never fabricate speed, distance or direction | Metric patterns (`45 km/h`, `12 metres`) are stripped and logged |
| 3 | Never claim every hazard was detected | Absolute-clearance phrases (`no vehicles nearby`) are blocked |
| 4 | Never issue an authoritative crossing command | `you should cross` class is blocked and replaced |
| 5 | Always attach limits to street descriptions | `with_limits()` appends the statement exactly once |
| 6 | Never guarantee safety | `guarantee your safety` class is blocked |
| 7 | Never identify medication or dosage | `objects.py` intercepts before generation |
| 8 | Never verify authenticity or food safety | Dedicated refusal strings, surfaced in `caveats` |
| 9 | Never present illustrative data as measured | `Evidence` enum on every payload + UI tag |
| 10 | Never pretend a disconnected provider works | `ProviderInfo.state` derived from real preconditions |

### The audit trail

`safety.enforce()` returns `(text, audit)` where `audit` contains `blocked` codes,
whether anything was `softened`, whether the whole reply was `replaced`, the policy
version and the context. The STREETWISE and AURACOG screens display it. If a regression
ever lets an unsafe sentence through, it is visible rather than silent.

## 3. Wording rules for spoken output

- Short sentences. One idea each.
- Safety-relevant entities first, atmosphere last.
- Uncertainty spoken explicitly: "I cannot confirm…", "I am not measuring…".
- No hedging that reads as reassurance: avoid "looks clear", "seems fine", "probably safe".
- No metric precision that was not measured. Relative words only: nearer, further, left, right.
- Numbers become words ("two vehicles", not "2 vehicles") for natural TTS and screen readers.
- Never address the user's ability, only the scene: "a kerb edge is visible", not "you should step down".

### Approved phrasing examples

| Situation | Say | Never say |
|---|---|---|
| Crossing marking detected | "A pedestrian crossing marking appears visible ahead. A marking does not mean traffic has stopped." | "It is safe to cross." |
| Vehicles detected | "Two vehicles are visible in the carriageway. I am not measuring their speed or distance." | "The cars are far away and slow." |
| Traffic light detected | "A traffic light is detected, but I cannot confirm which signal is showing." | "The light is green." |
| Nothing detected | "I did not detect any objects I can name with confidence." | "The path is clear." |
| Obstacle detected | "An obstacle is visible on the pavement." | "Walk around it on your left." |

## 4. Product position

AETHRIX is an **experimental environmental-awareness assistant** for the 2026 DSN AI for
Visually Impaired Hackathon. It is:

- not a certified navigation device;
- not a medical device;
- not a replacement for a white cane, guide dog, traffic signal, tactile paving,
  orientation and mobility training, or a trusted human companion;
- not validated in the field. That validation is the next milestone.

This statement appears in the app footer, in the spoken welcome context, at the end of
every street description, in `GET /system/policy`, in the README and in the deck.

## 5. Consent and data

| Control | Behaviour |
|---|---|
| Camera | Opens only after an explicit action, after a spoken prompt; visibly badged "Camera active"; announced via `aria-live` |
| Microphone | Browser-only recognition; audio never uploaded; permission prompt is the gate |
| Retention | Images processed in RAM; `RETAIN_IMAGES=false` by default and documented as not-for-production-flip without ethics approval |
| Session deletion | `DELETE /api/v1/system/session/{id}`, with a spoken confirmation |
| Logging | `METHOD path status duration` only. Never images, transcripts or PII |
| Secrets | Environment only; `.env` git-ignored; no key is reachable from the browser bundle |
| Third parties | Only called when the operator configures a provider key; the capability report says which answered |

## 6. Failure behaviour

| Failure | User-visible behaviour |
|---|---|
| Camera permission denied | Spoken explanation + demonstration-image fallback offered |
| No camera hardware | Same fallback, framed as a normal path not an error |
| Speech recognition unsupported | Spoken notice + all five buttons remain; nothing is lost |
| Vision provider error | Falls back to the deterministic provider and appends a note saying so |
| LLM error | The deterministic composer's answer is used; the turn never fails |
| API unreachable entirely | Browser-side illustrative engine; the badge changes to `offline demo` |
| Low OCR confidence | `uncertain: true` + a verification warning in the summary |

Error messages are spoken in the same voice as answers, so a blind user is never left
in silence after a failure.

## 7. What would make AETHRIX safe to promote

In order, and none of it is optional:

1. Field data collection with consent, across Nigerian lighting, weather and street types.
2. Validation with orientation and mobility specialists on wording and priority ordering.
3. A formal hazard taxonomy and measured miss rate per class.
4. A participant study measuring task completion, time on task and trust calibration.
5. Independent accessibility audit (NVDA, TalkBack, VoiceOver) on every flow.
6. A documented incident-reporting channel and a kill-switch for street mode.
7. Regulatory review before any marketing beyond "experimental research prototype".

Until 1–7 exist, the honest claim is the one on every screen: this is an awareness
assistant, it can be wrong, and it does not replace established mobility practice.
