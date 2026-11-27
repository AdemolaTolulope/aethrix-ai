/**
 * SYSTEM 05 — OBJECTIQ RECOGNITION LAB.
 *
 * Conversational object understanding, with the refusals rendered as first-class
 * UI rather than hidden failures. A user must be able to see *why* AETHRIX will
 * not identify a medicine.
 */
import React, { useState } from 'react';
import { api, type ObjectUnderstanding } from '@/lib/api';
import { useLabCapture } from '@/lib/useLabCapture';
import { CameraStage } from '@/components/voice/CameraStage';
import { Overlay } from '@/components/scene/Overlay';
import {
  Disclaimer, EmptyState, EvidenceTag, Metric, Panel, Skeleton,
} from '@/components/ui/Primitives';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

const SUGGESTIONS = [
  'What is this item used for?',
  'Can you read the label?',
  'Is this a bottle or a container?',
  'Is this medicine safe to take?',
  'Is this product genuine?',
];

export function ObjectIQ() {
  const { speak } = useAccessibility();
  const capture = useLabCapture<ObjectUnderstanding>(
    (image) => api.identifyObject(image),
    { spokenOnSuccess: (result) => result.spoken },
  );
  const [question, setQuestion] = useState('');
  const [followUp, setFollowUp] = useState<ObjectUnderstanding | null>(null);
  const [asking, setAsking] = useState(false);
  const result = followUp ?? capture.result;

  const ask = async (text: string) => {
    if (!capture.image || !text.trim()) return;
    setAsking(true);
    try {
      const response = await api.identifyObject(capture.image, text.trim());
      setFollowUp(response);
      speak(response.spoken);
    } catch {
      speak('I could not answer that follow-up question.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="ax-label">System 05 · Object and product intelligence</p>
            <h1 className="mt-1 font-display text-2xl font-black tracking-tight">OBJECTIQ Recognition Lab</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
              Conversational object recognition: what it is, what it is used for, what is visibly
              attached to it, and — explicitly — what AETHRIX refuses to claim.
            </p>
          </div>
          {result?.perception && <EvidenceTag evidence={result.perception.evidence} />}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <Panel title="Object capture" subtitle="Plain background, close frame, steady hand.">
          <CameraStage onCapture={capture.onCapture} busy={capture.loading} />
          <Overlay imageUrl={capture.previewUrl} perception={result?.perception ?? null} showMasks={false} />
        </Panel>

        <Panel title="Conversational understanding">
          {capture.loading && <Skeleton rows={4} />}
          {!capture.loading && !result && (
            <EmptyState
              title="Nothing captured"
              body="Photograph an object and AETHRIX will tell you what it is, what it does and what it cannot verify."
            />
          )}
          {result && (
            <div className="space-y-3">
              <blockquote className="rounded-xl border-l-2 border-aethrix-mint bg-aethrix-void/50 px-4 py-3 text-[0.98rem] leading-relaxed">
                {result.spoken}
              </blockquote>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Metric label="Label" value={<span className="text-sm capitalize">{result.label}</span>} tone="cyan" />
                <Metric label="Attributes" value={result.attributes.length} tone="mint" />
                <Metric label="Caveats" value={result.caveats.length} tone={result.caveats.length ? 'amber' : 'ice'} />
              </div>
              {result.attributes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {result.attributes.map((attribute) => (
                    <span key={attribute} className="ax-chip">{attribute}</span>
                  ))}
                </div>
              )}
              {result.caveats.length > 0 && (
                <div className="space-y-1.5">
                  {result.caveats.map((caveat) => (
                    <Disclaimer key={caveat} tone="danger">{caveat}</Disclaimer>
                  ))}
                </div>
              )}
              <div>
                <label htmlFor="follow-up" className="ax-label">Ask a follow-up question</label>
                <input
                  id="follow-up"
                  className="ax-input mt-1"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Can you read the label?"
                  onKeyDown={(event) => event.key === 'Enter' && ask(question)}
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => {
                        setQuestion(suggestion);
                        ask(suggestion);
                      }}
                      className="rounded-lg border border-aethrix-line px-2.5 py-1 text-[0.7rem] text-aethrix-ice/70 hover:border-aethrix-cyan/60"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="ax-btn ax-btn-primary mt-2 min-h-[48px] w-full"
                  onClick={() => ask(question)}
                  disabled={asking}
                >
                  {asking ? 'Thinking…' : 'Ask OBJECTIQ'}
                </button>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Deliberate refusals" subtitle="Safety boundaries, not missing features.">
        <div className="grid gap-3 md:grid-cols-2">
          {[
            ['Medication identity and dosage', 'A camera cannot reliably distinguish paracetamol from a look-alike blister. A wrong answer is dangerous, so AETHRIX refuses and redirects to a pharmacist or the printed label.'],
            ['Product authenticity', 'Counterfeit detection needs supply-chain verification, not pixels. AETHRIX will read a verification code but will not judge genuineness.'],
            ['Food safety and expiry', 'Seal integrity, storage history and microbial spoilage are not visually determinable.'],
            ['Chemical composition', 'Not inferable from appearance and never will be from a single photo.'],
          ].map(([title, body]) => (
            <div key={title} className="rounded-xl border border-aethrix-line/70 bg-aethrix-void/40 p-4">
              <p className="text-sm font-semibold text-aethrix-ice">{title}</p>
              <p className="mt-1 text-xs leading-relaxed text-aethrix-ice/60">{body}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
