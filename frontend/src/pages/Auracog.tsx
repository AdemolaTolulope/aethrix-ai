/**
 * SYSTEM 06 — AURACOG AI REASONING CENTRE.
 *
 * The router, made visible. Type or speak a request and watch which pipeline is
 * selected, what it costs, and what the safety gate did to the answer. This is
 * the page that answers the judge question "how do you know the model did that?"
 */
import React, { useCallback, useState } from 'react';
import { api, type AssistantTurn } from '@/lib/api';
import { CameraStage } from '@/components/voice/CameraStage';
import {
  Disclaimer, EmptyState, EvidenceTag, Metric, Panel, Skeleton, Spinner,
} from '@/components/ui/Primitives';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

const EXAMPLES = [
  'Describe the road ahead',
  'Read this notice to me',
  'What am I holding?',
  'Explain this document to me',
  'Show me the 3D layout of this room',
  'Repeat that',
  'What can you do?',
];

export function Auracog() {
  const { speak, pushTranscript } = useAccessibility();
  const [transcript, setTranscript] = useState('');
  const [image, setImage] = useState<Blob | null>(null);
  const [turn, setTurn] = useState<AssistantTurn | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (text: string, withImage?: Blob | null) => {
      if (!text.trim()) return;
      setLoading(true);
      setError(null);
      pushTranscript('user', text);
      try {
        const response = await api.turn(text, withImage ?? image ?? undefined);
        setTurn(response);
        speak(response.reply);
      } catch (err: any) {
        setError(err?.message ?? 'The reasoning service did not respond.');
      } finally {
        setLoading(false);
      }
    },
    [image, pushTranscript, speak],
  );

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <p className="ax-label">System 06 · Multimodal orchestration</p>
        <h1 className="mt-1 font-display text-2xl font-black tracking-tight">AURACOG AI Reasoning Centre</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
          Every request is routed to a specific pipeline before it executes. Nothing here guesses:
          an unconnected provider is reported as unavailable, never simulated as working.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <Panel title="Optional visual context" subtitle="Attach a frame to make the request multimodal.">
          <CameraStage onCapture={(blob) => { setImage(blob); setTranscript('Describe the road ahead'); }} busy={loading} />
          {image && (
            <p className="mt-2 rounded-lg border border-aethrix-mint/40 bg-aethrix-mint/10 px-3 py-2 text-xs text-aethrix-ice/80">
              A frame is attached to the next request.
            </p>
          )}
          <div className="mt-3">
            <p className="ax-label mb-1.5">Try a request</p>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setTranscript(example);
                    send(example);
                  }}
                  className="rounded-lg border border-aethrix-line px-2.5 py-1 text-[0.72rem] text-aethrix-ice/75 hover:border-aethrix-cyan/60"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title="Request">
          <label htmlFor="auracog-input" className="ax-label">What would you like AETHRIX to do?</label>
          <textarea
            id="auracog-input"
            className="ax-input mt-1 min-h-[104px] resize-y"
            value={transcript}
            onChange={(event) => setTranscript(event.target.value)}
            placeholder="Describe the road ahead"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) send(transcript);
            }}
          />
          <button
            type="button"
            className="ax-btn ax-btn-primary mt-2 min-h-[52px] w-full"
            onClick={() => send(transcript)}
            disabled={loading}
          >
            {loading ? <Spinner label="Routing and executing" /> : 'Route and execute  ⌘↵'}
          </button>
          {error && <p role="alert" className="mt-2 rounded-lg border border-aethrix-rose/40 bg-aethrix-rose/10 px-3 py-2 text-sm">{error}</p>}

          {loading && <div className="mt-3"><Skeleton rows={4} /></div>}

          {turn && !loading && (
            <div className="mt-3 space-y-3">
              <blockquote className="rounded-xl border-l-2 border-aethrix-cyan bg-aethrix-void/50 px-4 py-3 text-[0.98rem] leading-relaxed">
                {turn.reply}
              </blockquote>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Metric label="Intent" value={<span className="text-xs">{turn.intent}</span>} tone="cyan" />
                <Metric label="Routing conf." value={turn.routing.confidence.toFixed(2)} tone="mint" />
                <Metric label="Latency" value={`${turn.latency_ms.toFixed(0)}ms`} />
                <Metric label="Provider" value={<span className="text-xs">{turn.routing.provider}</span>} />
              </div>
              <div className="rounded-xl border border-aethrix-line/70 bg-aethrix-void/40 p-3">
                <p className="ax-label mb-2">Selected pipeline</p>
                <ol className="flex flex-wrap items-center gap-1.5">
                  {turn.routing.pipeline.map((step, index) => (
                    <li key={`${step}-${index}`} className="flex items-center gap-1.5">
                      <span className="rounded-md border border-aethrix-cyan/40 bg-aethrix-cyan/10 px-2 py-1 font-mono text-[0.65rem] text-aethrix-cyan">
                        {step}
                      </span>
                      {index < turn.routing.pipeline.length - 1 && (
                        <span aria-hidden="true" className="text-aethrix-ice/30">→</span>
                      )}
                    </li>
                  ))}
                </ol>
                <p className="mt-2 text-xs text-aethrix-ice/55">Why: {turn.routing.rationale}</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-aethrix-line/70 bg-aethrix-void/40 p-3">
                  <p className="ax-label mb-1">Safety audit</p>
                  <pre className="overflow-x-auto text-[0.68rem] text-aethrix-ice/70">
{JSON.stringify(turn.safety_audit, null, 2)}
                  </pre>
                </div>
                <div className="rounded-xl border border-aethrix-line/70 bg-aethrix-void/40 p-3">
                  <p className="ax-label mb-1">Perception attached</p>
                  {turn.perception ? (
                    <ul className="text-xs text-aethrix-ice/70">
                      <li>Provider: {turn.perception.provider}</li>
                      <li>Evidence: <EvidenceTag evidence={turn.perception.evidence} /></li>
                      <li>Detections: {turn.perception.detections.length}</li>
                      <li>Inference: {turn.perception.inference_ms.toFixed(0)}ms</li>
                    </ul>
                  ) : (
                    <p className="text-xs text-aethrix-ice/50">No frame was attached to this turn.</p>
                  )}
                </div>
              </div>
            </div>
          )}
          {!turn && !loading && !error && (
            <div className="mt-3">
              <EmptyState title="No turn yet" body="Send a request to see the router's decision, pipeline and safety audit." />
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Routing table" subtitle="Ordered keywords, weighted to resolve verb/noun collisions such as “explain this document”.">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="text-aethrix-ice/50">
                <th scope="col" className="px-2 py-2 font-medium">intent</th>
                <th scope="col" className="px-2 py-2 font-medium">pipeline</th>
                <th scope="col" className="px-2 py-2 font-medium">camera</th>
              </tr>
            </thead>
            <tbody className="text-aethrix-ice/75">
              {[
                ['street.describe', 'capture → preprocess → vision.detect → vision.segment → scene.graph → safety.audit → speech', 'yes'],
                ['read.document', 'capture → preprocess → ocr.extract → layout.order → nlp.summarise → safety.audit → speech', 'yes'],
                ['object.identify', 'capture → preprocess → vision.classify → ocr.extract → reasoning.describe → safety.audit → speech', 'yes'],
                ['spatial.explore', 'capture → vision.detect → depth.estimate → spatial.reconstruct → scene.graph → speech', 'yes'],
                ['learn.explain', 'capture? → ocr.extract → nlp.summarise → reasoning.explain → speech', 'optional'],
                ['settings.adjust', 'settings.update → speech.confirm', 'no'],
                ['system.repeat', 'session.replay', 'no'],
                ['system.stop', 'audio.halt', 'no'],
              ].map(([intent, pipeline, camera]) => (
                <tr key={intent} className="border-t border-aethrix-line/50 align-top">
                  <td className="px-2 py-2 font-mono text-aethrix-cyan">{intent}</td>
                  <td className="px-2 py-2">{pipeline}</td>
                  <td className="px-2 py-2">{camera}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3">
          <Disclaimer tone="info">
            The demo language provider is a deterministic rules-based reasoner, so the platform
            stays fully functional with no API key. Configure `LLM_PROVIDER` and `LLM_API_KEY` to
            route the same pipelines through a hosted model.
          </Disclaimer>
        </div>
      </Panel>
    </div>
  );
}
