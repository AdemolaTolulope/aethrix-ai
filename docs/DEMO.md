# Seven-Minute Demonstration Script

Two people are useful: an **operator** (drives the interface) and a **narrator**
(introduces each scenario). One is enough if you are comfortable talking while clicking.

**Setup before you start**

- Open the deployed demo (or `npm run dev` locally). Confirm the header badge says
  `api live` — if it says `offline demo`, say so out loud; honesty is part of the pitch.
- Set speech rate to ×1.0, contrast standard, in Settings.
- Open a second tab on `/demo` so you can jump between scenarios.
- Have a printed notice, a water bottle and a book on the table.

---

## 0:00 — Opening (30 s)

> "2.7 million Nigerians live with serious sight loss. Almost every digital tool we build
> assumes you can see an icon. We built AETHRIX so that a blind user never has to learn to
> operate software to benefit from it. Maximum computational intelligence, minimum human
> interaction. Seven intelligence systems, one voice."

Press **"Hear the welcome again"** so the room hears the product, not just you.

---

## 0:30 — Scenario A · STREETWISE (70 s)

Navigate to `/lab/streetwise` → Start camera (or demonstration image → street).

> "A user asks: describe the road ahead. AETHRIX answers with what it can see — two
> vehicles, a crossing marking, a traffic light — and then it does something we consider
> non-negotiable: it says what it cannot confirm. It will not tell this person the road is
> safe. It cannot measure speed or distance from one frame, and it says so."

Point at the **Safety audit trail** panel.

> "Every generated sentence passes a policy gate before it is spoken. If the model had
> said 'the road is clear', that sentence would be rewritten and logged here. The safety
> layer is model-independent, so swapping the detector cannot weaken it."

---

## 1:40 — Scenario B · READX (60 s)

`/lab/readx` → capture the printed notice.

> "A student photographs an examination notice. READX boosts contrast, upscales, reads in
> order, summarises in three sentences and offers to answer questions. A misread digit in
> an examination date is not a cosmetic error, so low-confidence blocks are flagged."

Ask a question in **Ask the document** — e.g. "How early must candidates arrive?"

---

## 2:40 — Scenario C · OBJECTIQ (55 s)

`/lab/objectiq` → capture the bottle.

> "What am I holding? It identifies the object, explains what it is used for, describes
> visible features, and offers to read the label."

Then click the suggestion **"Is this medicine safe to take?"**

> "Watch what it refuses to do. It will not identify medication. A confident wrong answer
> about a drug is worse than no answer, so refusal is the feature, and it says why."

---

## 3:35 — Scenario D · SPATIA (80 s)

`/lab/spatia`.

> "This is the part people remember. One scene, five representations: the original frame,
> annotated detections, segmentation masks, a relative depth field, and a navigable 3D
> layout. Drag it."

Orbit the world, toggle the **Safety-relevant** layer, click **Traffic light**.

> "Note the label on the traffic light: signal unconfirmed. We never assert a signal state.
> And note the tag on this panel: *estimated*, not measured. A single RGB frame cannot give
> metric depth. We say that everywhere instead of hiding it behind a nice render."

---

## 4:55 — Scenario E · LUMEN (55 s)

`/lab/lumen` → capture a page of the book → choose **primary**, then **professional**.

> "Same document, four reading levels, plus comprehension questions with spoken model
> answers. The summariser runs fully offline, so the study aid works with no data at all."

---

## 5:50 — Scenario F · Eyes closed (70 s)

Go to `/`. Ask the room to close their eyes.

> "Now the closing argument. Everything you have watched me click, a blind user reaches by
> voice or five large buttons."

Press `Alt+Space` and say **"describe my surroundings"**. Let the answer play in full.
Then `Alt+R` to repeat, `Alt+E` to change the answer's level.

> "One mode. One microphone. Five buttons. All seven systems behind it. And the entire
> research laboratory you saw is hidden from this user by default, because they do not need
> it and it would only get in the way."

---

## 7:00 — Close (20 s)

> "AETHRIX is not a certified navigation device, and we will not pretend it is. What it is:
> a working, tested, documented platform where the safety policy is code, the metrics are
> computed honestly, and the interface assumes the user cannot see it. The next step is
> field validation with mobility specialists and blind participants across Lagos. Our ask is
> partnership, not just a prize."

---

## Fallbacks if technology fails

| Failure | What to do |
|---|---|
| No internet | The static build runs the in-browser engine; say "this is our offline demonstration engine" |
| Camera blocked | Use **No camera? Use a demonstration image** — it is a first-class path, not an excuse |
| No audio from the laptop | The transcript carries every spoken sentence; read one aloud yourself |
| Backend asleep (free tier) | Pre-warm `/api/v1/system/health` before you present |
| Beamer washes out contrast | Switch to high contrast in Settings, and mention it as a low-vision feature |

## Questions judges usually ask

**"Is this actually working or is it a mock-up?"**
Open `/api/v1/system/capabilities`. It reports the provider, its state, and its model for
each capability. Anything marked `demo` is deterministic illustrative output; anything
marked `ready` is a live model. Nothing is hidden.

**"How do you know it is accurate?"**
We do not, yet — and we say so. The evaluation harness computes precision, recall, F1,
mAP, CER, WER and latency. The shipped numbers come from a synthetic fixture and are
labelled illustrative. Field validation is the next milestone, not a claim we make now.

**"What stops it giving dangerous advice?"**
`backend/app/core/safety.py`. Ten hard rules, six unsafe phrasings in the test suite, and a
policy gate that runs after generation and before speech. The audit trail is shown in the UI.

**"What about Nigerian languages?"**
English today, with a modular pack structure and Yorùbá, Hausa, Igbo and Pidgin listed as
planned or experimental in the interface itself. We will not claim a language works before
it does.

**"Does it work without internet?"**
Yes: browser speech, client-side compression, and a browser-side illustrative engine that
mirrors the server's deterministic providers. The header badge tells you which engine answered.
