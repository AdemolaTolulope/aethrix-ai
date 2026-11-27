# Development Roadmap

The hackathon is a starting line, not the finish. This roadmap is ordered by *risk
reduction for blind users*, not by how impressive a feature looks in a demo.

## Phase 0 — Hackathon submission (complete)

- [x] Seven intelligence systems with documented contracts
- [x] Voice-first simple mode; five controls; Alt shortcuts; live regions
- [x] Model-independent safety policy with an audit trail and CI tests
- [x] Ten laboratory environments + guided demonstration
- [x] 36 backend tests; strict TypeScript; zero console errors on all routes
- [x] Public repository, docs, deck, seven-minute demo script
- [x] Static deployment with a browser-side illustrative engine

## Phase 1 — Validation (next 3 months, the most important phase)

- [ ] **Ethics approval** for a pilot cohort (universities, schools for the blind, O&M clinics)
- [ ] Field capture set: Lagos streets across daylight, dusk, rain, market congestion, okada traffic
- [ ] Wording review with orientation and mobility specialists
- [ ] Hazard taxonomy with a measured miss rate per class
- [ ] Participant study: task completion, time on task, trust calibration (n=12–20)
- [ ] Formal accessibility audit: NVDA, TalkBack, VoiceOver
- [ ] Publish the pilot protocol and results, favourable or not
- [ ] Incident reporting channel and a street-mode kill switch

**Gate:** no promotional claim beyond "experimental research prototype" until Phase 1 lands.

## Phase 2 — Real perception (months 3–6)

- [ ] On-device YOLOv8n/v11 quantization for offline detection on mid-range Android
- [ ] Depth Anything / MiDaS integration, clearly labelled `estimated`
- [ ] Temporal filtering across frames (the single biggest accuracy win available)
- [ ] Segmentation upgrade (SAM-lite / MobileSAM) for pavement and doorway geometry
- [ ] Nigerian-context detector fine-tune: danfo, okada, keke, market stalls, kerb cuts,
      open drains, hanging signage
- [ ] Publish measured mAP/CER on a licensed Nigerian dataset

## Phase 3 — Language and literacy (months 4–9)

- [ ] Yorùbá: OCR traineddata with diacritics, TTS voice, spoken UI strings
- [ ] Hausa (Boko orthography) and Igbo (tonal diacritics) packs
- [ ] Nigerian Pidgin normalisation and voice front-end
- [ ] Multilingual exam-mode reading for WAEC/NECO/JAMB materials
- [ ] Community validation: native-speaker review of every spoken string

## Phase 4 — Wearables and true spatial awareness (months 6–12)

- [ ] Smart-glasses camera pipeline (Meta Ray-Ban, Even Realities class devices)
- [ ] Bone-conduction audio profile and haptic directional cues
- [ ] Stereo / IMU fused depth for genuine metric layout (with calibration, and only then
      will any number be shown in metres)
- [ ] Continuous awareness mode with strict anti-narration-fatigue design
- [ ] Battery and thermal budget for a full school day

## Phase 5 — Everyday independence (months 9–18)

- [ ] Public transport: BRT and danfo route information, stop announcements, spoken signage
- [ ] Indoor accessibility mapping of campuses, banks, hospitals and government offices
- [ ] Currency and product recognition tuned to Nigerian notes and packaged goods
- [ ] Accessible examination mode with institutions (a real procurement path)
- [ ] Offline multimodal inference: compact VLM + OCR in one on-device bundle
- [ ] Community deployment kit: cheap Android reference device, printed quick-start in
      Braille and large print, local champion training

## Phase 6 — Institution and scale (18 months+)

- [ ] Partnerships: NAB (Nigeria Association of the Blind), schools for the blind,
      state ministries of education, disability rights commissions
- [ ] Data governance: participant-owned data, community review board, published policy
- [ ] Regional expansion (Ghana, Kenya) with in-country validation before launch
- [ ] Sustainable model: institutional licensing funds free individual access
- [ ] Open research: publish the safety policy and evaluation harness for other teams

## Explicitly out of scope

- Autonomous navigation guidance of any kind
- Medication identification or dosage advice
- Replacing O&M training or a white cane
- Any claim of certified safety
- Collecting user images without informed consent

## How progress is measured

| Quarter | Evidence of progress |
|---|---|
| Q1 2026 | Pilot protocol approved; ≥5 blind participants tested; audit published |
| Q2 2026 | Measured field metrics on a licensed Nigerian dataset, published with provenance |
| Q3 2026 | One Nigerian language in production use with community sign-off |
| Q4 2026 | Wearable prototype in a 4-week supervised trial |
| 2027 | Institutional deployment in ≥3 schools with measured learner outcomes |

Every milestone is judged by one question: **did it make a blind person more independent
today, without making them less safe?**
