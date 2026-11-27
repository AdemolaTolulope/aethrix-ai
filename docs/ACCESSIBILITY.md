# Accessibility Design and Audit

Target: **WCAG 2.2 AA** principles, and beyond that, usability without sight.

## 1. The governing test

> Can a blind user, who has never used AETHRIX, complete each of the four core tasks
> without help and without seeing the screen?

Core tasks: describe surroundings · read a document · identify an object · hear an
explanation. If a change makes any of them harder, it is a regression.

## 2. Interface modes

| Mode | Audience | Default | Contents |
|---|---|---|---|
| `simple` | Blind and low-vision users | ✅ | Welcome, five controls, microphone, transcript, capture, settings |
| `lab` | Researchers, developers, judges | – | Ten technical environments with metrics, graphs and 3D |

Simple mode hides every research control. Switching is a large button in the header and
is announced. Simple mode is the product; the lab is the evidence.

## 3. Voice-first interaction

- On open, AETHRIX speaks a welcome and explains what to do, unprompted.
- `VoiceDock` offers five controls, each ≥84 px tall, with spoken labels and hints.
- Microphone button is ≥104 px tall and states whether it is listening.
- Every reply is spoken **and** written to a transcript; either can be the user's channel.
- "Repeat last" and "Stop" are always available and never buried.
- Speech rate, pitch, volume and voice are adjustable; a Nigerian English voice is
  preferred automatically when one is installed.
- Responses are chunked into short sentences for intelligible TTS and clean interruption.

## 4. Keyboard

| Shortcut | Action |
|---|---|
| `Alt` + `Space` | Start / stop listening |
| `Alt` + `D` | Describe surroundings |
| `Alt` + `R` | Read a document |
| `Alt` + `O` | Identify an object |
| `Alt` + `E` | Explain / study |
| `Alt` + `S` | Stop |
| `Tab` / `Shift+Tab` | Move focus (visible 3 px cyan ring, offset 3 px) |
| First `Tab` | Reveals "Skip to main content" |

No control relies on hover. No action is reachable only by mouse or touch.

## 5. Screen-reader semantics

- Landmarks: `header`, `nav[aria-label]`, `main#main`, `footer`.
- One `h1` per page; heading order never skipped.
- Live regions: a polite `aria-live` transcript log and an assertive region for the
  most recent spoken reply.
- Icon-only buttons never appear without an `aria-label` describing the action.
- Toggle state exposed via `aria-pressed`; selected tabs use `role="tab"` + `aria-selected`.
- Every image has meaningful `alt`; decorative overlays are `aria-hidden`.
- The 3D canvas has `role="img"` with a description **and** a focusable object list, so
  the spatial content is available non-visually.
- Tables use `<caption>` (visually hidden where appropriate) and `<th scope>`.
- Form controls are always paired with a `<label>` or `aria-label`; range inputs expose
  `aria-valuetext` (e.g. "×1.25").

## 6. Visual accessibility

| Setting | Range | Implementation |
|---|---|---|
| Text scale | ×1.0 – ×1.6 | Root `--ax-font-scale`; layout uses relative units |
| Contrast | standard / high | High mode forces pure black background, white text, `#6ff2ff` accents |
| Touch targets | ≥44 px (primary ≥84 px) | Enforced in the `.ax-btn` component class |
| Focus ring | 3 px solid cyan, 3 px offset | Never removed |
| Reduced motion | toggle + `prefers-reduced-motion` | Animations collapse; 3D auto-rotation stops |
| Colour | never the only signal | Every state also has text ("Shown"/"Hidden", "illustrative") |

Contrast ratios: body text `#F4F8FC` on `#07111F` ≈ 16.4:1; secondary `#C6D8E9` on
`#101D2E` ≈ 9.6:1; cyan `#13D6E8` on `#07111F` ≈ 10.9:1. All exceed AA (4.5:1).

## 7. Error recovery

Every failure speaks a plain-language explanation and offers the next step. There is no
dead end: no camera → demonstration image; no speech input → five buttons; no API →
browser engine; low OCR confidence → verification warning. Errors never appear only as
a red box.

## 8. Audit checklist

- [x] Keyboard-only pass on every route
- [x] Visible focus everywhere, including SVG and canvas wrappers
- [x] Live regions announce route changes, spoken replies and camera state
- [x] Every icon has a text or `aria-label` equivalent
- [x] Reduced-motion and high-contrast modes verified
- [x] Text scale to ×1.6 without clipping or horizontal scroll
- [x] Transcript provides the full conversation history
- [x] No support for functionality that requires sight alone
- [ ] Automated axe-core sweep in CI *(planned — see ROADMAP)*
- [ ] Formal NVDA desktop audit *(planned)*
- [ ] Formal TalkBack Android audit *(planned)*
- [ ] Formal VoiceOver iOS audit *(planned)*
- [ ] Participant testing with blind users *(planned — requires ethics approval)*

The unchecked items are stated openly rather than implied to be complete.

## 9. Known limitations

1. **3D content** is inherently visual. Non-visual equivalence is provided through layers,
   an object list and spoken selection — not through a truly equivalent spatial experience.
2. **Speech synthesis voices** vary by platform; a Nigerian English voice may not be
   installed, in which case the closest English voice is used and the user is told.
3. **Speech recognition** accuracy for Nigerian-accented English is untested here; the
   button-only path exists precisely because of that risk.
4. **Yorùbá, Hausa and Igbo** are not supported yet. Planned packs are listed as
   `planned` in the interface so nobody assumes they work.
5. **Screen-reader audit** is a keyboard-and-semantics pass today, not a certified audit.
