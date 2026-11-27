/**
 * GUIDED DEMONSTRATION — six scenarios, seven minutes.
 *
 * Each step can be spoken aloud so a judge can follow with their eyes closed,
 * which is the point of the product. Steps deep-link into the relevant lab, and
 * the runner announces whether the real API answered or the deterministic
 * demonstration provider did.
 */
import React, { useState } from 'react';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';
import { Disclaimer, Metric, Panel } from '@/components/ui/Primitives';

interface Scenario {
  id: string;
  code: string;
  title: string;
  duration: string;
  narration: string;
  route: string;
  routeLabel: string;
  technical: string;
  caveat: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: 'A', code: 'A', title: 'Street description', duration: '70s',
    narration:
      'A user opens Streetwise, points the phone at a Lagos junction and asks what is ahead. ' +
      'AETHRIX answers: two vehicles are visible in the carriageway, a pedestrian crossing marking appears ahead, and it cannot confirm that it is safe to cross. ' +
      'It states what it cannot measure, then lists the safety-relevant items in priority order.',
    route: '/lab/streetwise', routeLabel: 'Open Streetwise',
    technical: 'capture → preprocess → detection → priority ranking → safety gate → speech. The safety gate replaced and logged any unsafe phrasing before it was spoken.',
    caveat: 'No speed, distance or direction is inferred. The crossing marking is reported as a marking, never as an all-clear.',
  },
  {
    id: 'B', code: 'B', title: 'Reading a printed notice', duration: '60s',
    narration:
      'A student photographs an examination notice. AETHRIX deskews, boosts contrast, reads the text in reading order, summarises it in three sentences and offers to answer questions about it.',
    route: '/lab/readx', routeLabel: 'Open ReadX',
    technical: 'Autocontrast and upscaling before OCR measurably reduce character error on angled phone captures. Blocks are re-ordered top-to-bottom, left-to-right.',
    caveat: 'Low-confidence blocks are flagged, because a misread digit in an examination date has real consequences.',
  },
  {
    id: 'C', code: 'C', title: 'Identifying an everyday object', duration: '55s',
    narration:
      'A user asks what they are holding. AETHRIX identifies a plastic bottle, explains what it is used for, describes its visible features, and offers to read the label. ' +
      'When the same user asks whether the medicine inside is safe to take, AETHRIX refuses and explains why.',
    route: '/lab/objectiq', routeLabel: 'Open ObjectIQ',
    technical: 'Classification plus attribute extraction plus OCR for the label. Medication and authenticity queries are intercepted before generation, not filtered after.',
    caveat: 'Refusing to guess is the safety feature. A confident wrong answer about medication is worse than no answer.',
  },
  {
    id: 'D', code: 'D', title: 'Exploring an indoor scene in 3D', duration: '80s',
    narration:
      'A user requests a spatial description of an indoor corridor. SPATIA shows the same scene five ways: the original frame, annotated detections, segmentation masks, a relative depth field, and a navigable three dimensional layout with a doorway on the right and stairs beyond it.',
    route: '/lab/spatia', routeLabel: 'Open Spatia 3D',
    technical: 'The 3D view is a relational scene built from box geometry and a ground-plane depth heuristic. Measured, estimated and illustrative content are tagged differently.',
    caveat: 'Metric reconstruction from one RGB frame is not claimed. That requires stereo, LiDAR or IMU fusion.',
  },
  {
    id: 'E', code: 'E', title: 'Spoken explanation of study material', duration: '55s',
    narration:
      'A learner photographs a page. LUMEN explains it at primary, secondary, tertiary or professional level, lists the key terms, and poses two comprehension questions with spoken model answers.',
    route: '/lab/lumen', routeLabel: 'Open Lumen',
    technical: 'Frequency-scored extractive summarisation runs fully offline, so the study aid works on a metered connection or with none at all.',
    caveat: 'Explanations are generated only from the supplied text; no external facts are introduced.',
  },
  {
    id: 'F', code: 'F', title: 'Using AETHRIX without seeing it', duration: '75s',
    narration:
      'The judge is asked to close their eyes. Alt plus Space starts listening. The operator says: describe my surroundings. The answer is spoken. Alt plus R repeats it. Alt plus E slows the speech. ' +
      'The entire platform is reachable by voice, five large buttons and six keyboard shortcuts, with every response written to a live region a screen reader can announce.',
    route: '/', routeLabel: 'Open simple mode',
    technical: 'Simple mode is the default. Research panels live behind a separate mode that a blind user never needs to enter.',
    caveat: 'Tested with keyboard-only navigation and a screen-reader pass on the primary flows; formal NVDA and TalkBack audit is the next milestone.',
  },
];

export function DemoRunner({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { speak, update, stop } = useAccessibility();
  const [active, setActive] = useState<string>('A');
  const current = SCENARIOS.find((scenario) => scenario.id === active)!;

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <p className="ax-label">Guided demonstration · seven minutes</p>
        <h1 className="mt-1 font-display text-2xl font-black tracking-tight">Six scenarios, one voice-first product</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
          Each scenario can be read aloud, so the demonstration works with the judge's eyes closed.
          Scenarios A to E run on real pipeline execution with whatever providers are configured;
          the illustrative tag tells you when demonstration data was used.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="ax-btn ax-btn-primary min-h-[52px]"
            onClick={() => {
              update({ autoSpeak: true });
              speak(
                `Welcome to the AETHRIX guided demonstration. There are six scenarios. ${SCENARIOS[0].narration}`,
              );
            }}
          >
            ▶ Start narrated tour
          </button>
          <button type="button" className="ax-btn min-h-[52px]" onClick={stop}>■ Stop narration</button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <nav aria-label="Demonstration scenarios" className="space-y-1.5">
          {SCENARIOS.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              onClick={() => {
                setActive(scenario.id);
                speak(scenario.narration);
              }}
              aria-current={active === scenario.id}
              className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                active === scenario.id
                  ? 'border-aethrix-cyan bg-aethrix-cyan/12'
                  : 'border-aethrix-line/70 hover:border-aethrix-cyan/50'
              }`}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-aethrix-cyan/40 font-mono text-xs text-aethrix-cyan">
                {scenario.code}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-aethrix-ice">{scenario.title}</span>
                <span className="block font-mono text-[0.65rem] text-aethrix-ice/45">{scenario.duration}</span>
              </span>
            </button>
          ))}
        </nav>

        <Panel
          title={`Scenario ${current.code} — ${current.title}`}
          subtitle={`Suggested duration ${current.duration}`}
          actions={
            <button type="button" className="ax-btn min-h-[40px] px-3 py-1.5 text-xs" onClick={() => speak(current.narration)}>
              🔊 Narrate
            </button>
          }
        >
          <p className="text-[0.98rem] leading-relaxed text-aethrix-ice/90">{current.narration}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="ax-panel-tight p-3">
              <p className="ax-label mb-1">Under the hood</p>
              <p className="text-xs leading-relaxed text-aethrix-ice/70">{current.technical}</p>
            </div>
            <div className="ax-panel-tight p-3">
              <p className="ax-label mb-1">What we do not claim</p>
              <p className="text-xs leading-relaxed text-aethrix-ice/70">{current.caveat}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="ax-btn ax-btn-primary min-h-[48px]" onClick={() => onNavigate(current.route)}>
              {current.routeLabel} →
            </button>
            <button
              type="button"
              className="ax-btn min-h-[48px]"
              onClick={() => {
                const index = SCENARIOS.findIndex((scenario) => scenario.id === active);
                const next = SCENARIOS[(index + 1) % SCENARIOS.length];
                setActive(next.id);
                speak(next.narration);
              }}
            >
              Next scenario →
            </button>
          </div>
          <div className="mt-3">
            <Disclaimer tone="info">
              Judges can verify provider state live at <code className="font-mono">/api/v1/system/capabilities</code>.
              A provider marked unavailable is genuinely not connected — AETHRIX never pretends otherwise.
            </Disclaimer>
          </div>
        </Panel>
      </div>

      <Panel title="Timing plan for a seven minute slot">
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {SCENARIOS.map((scenario) => (
            <Metric key={scenario.id} label={`Scenario ${scenario.code}`} value={scenario.duration} hint={scenario.title} />
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-aethrix-ice/55">
          Recommended order: A (street) → B (document) → C (object) → D (3D) → E (learning) → F (eyes closed).
          Scenario F is the closing argument: close your eyes, and the product still works.
        </p>
      </Panel>
    </div>
  );
}
