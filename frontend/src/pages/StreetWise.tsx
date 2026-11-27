/**
 * SYSTEM 01 — STREETWISE LIVE ENVIRONMENT.
 *
 * Live capture → prioritised spoken report → detection list → scene graph.
 * The safety panel is not decoration: it is the audit trail of the exact
 * sentences that were suppressed or softened before the user heard them.
 */
import React, { useCallback, useState } from 'react';
import { api, type StreetAssessment } from '@/lib/api';
import { useLabCapture } from '@/lib/useLabCapture';
import { CameraStage } from '@/components/voice/CameraStage';
import { Overlay } from '@/components/scene/Overlay';
import {
  Disclaimer, EvidenceTag, EmptyState, Metric, Panel, Skeleton, Spinner,
} from '@/components/ui/Primitives';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

export function StreetWise() {
  const { speak } = useAccessibility();
  const capture = useLabCapture<StreetAssessment>(
    (image) => api.streetAssess(image, 'street'),
    { spokenOnSuccess: (result) => result.spoken },
  );
  const [highlight, setHighlight] = useState<number | null>(null);
  const [showGraph, setShowGraph] = useState(true);
  const result = capture.result;

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="ax-label">System 01 · Spatial environmental intelligence</p>
            <h1 className="mt-1 font-display text-2xl font-black tracking-tight">STREETWISE Live Environment</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
              Camera-based environmental perception with a spatial reasoning layer that reports
              relationships between entities and speaks the result in safety priority order.
              It describes; it never certifies.
            </p>
          </div>
          {result && <EvidenceTag evidence={result.perception.evidence} />}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[0.92fr_1.08fr]">
        <Panel title="Capture" subtitle="Camera frames are processed in memory and discarded.">
          <CameraStage onCapture={capture.onCapture} busy={capture.loading} />
          {capture.error && (
            <p role="alert" className="mt-3 rounded-lg border border-aethrix-rose/40 bg-aethrix-rose/10 px-3 py-2 text-sm">
              {capture.error}
            </p>
          )}
        </Panel>

        <Panel
          title="Spoken assessment"
          actions={
            <div className="flex gap-2">
              <button
                type="button"
                className="ax-btn min-h-[40px] px-3 py-1.5 text-xs"
                disabled={!result}
                onClick={() => result && speak(result.spoken)}
              >
                ↻ Speak again
              </button>
            </div>
          }
        >
          {capture.loading && <Skeleton rows={5} />}
          {!capture.loading && !result && (
            <EmptyState
              title="No assessment yet"
              body="Capture a frame to receive a prioritised spoken description with explicit uncertainty."
            />
          )}
          {result && !capture.loading && (
            <div className="space-y-3">
              <blockquote className="rounded-xl border-l-2 border-aethrix-cyan bg-aethrix-void/50 px-4 py-3 text-[0.98rem] leading-relaxed text-aethrix-ice">
                {result.spoken}
              </blockquote>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Metric label="Objects" value={result.perception.detections.length} tone="cyan" />
                <Metric label="Relations" value={result.perception.relations.length} tone="mint" />
                <Metric
                  label="Crossing marking"
                  value={result.crossing_marking_visible ? 'visible' : 'none'}
                  tone={result.crossing_marking_visible ? 'amber' : 'ice'}
                  hint="Presence only — not a safety signal"
                />
                <Metric
                  label="Inference"
                  value={`${result.perception.inference_ms.toFixed(0)}ms`}
                  hint={result.perception.provider}
                />
              </div>
              {result.priority_items.length > 0 && (
                <div>
                  <p className="ax-label mb-1.5">Safety-priority queue</p>
                  <ol className="space-y-1">
                    {result.priority_items.map((item, index) => (
                      <li key={item} className="flex items-center gap-2 text-sm text-aethrix-ice/85">
                        <span className="font-mono text-[0.65rem] text-aethrix-ice/40">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        {item}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Visual perception" subtitle="Bounding boxes, labels and confidence values.">
          <Overlay
            imageUrl={capture.previewUrl}
            perception={result?.perception ?? null}
            highlightIndex={highlight}
            onHover={setHighlight}
          />
          {result && (
            <ul className="mt-3 max-h-56 space-y-1 overflow-y-auto pr-1 text-sm">
              {result.perception.detections.map((det, index) => (
                <li
                  key={`${det.label}-${index}`}
                  onMouseEnter={() => setHighlight(index)}
                  onMouseLeave={() => setHighlight(null)}
                  className={`flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 ${
                    highlight === index ? 'bg-aethrix-cyan/10' : ''
                  }`}
                >
                  <span className="capitalize text-aethrix-ice/85">{det.label}</span>
                  <span className="flex items-center gap-2">
                    <span className="h-1.5 w-16 overflow-hidden rounded-full bg-aethrix-line">
                      <span
                        className="block h-full rounded-full bg-gradient-to-r from-aethrix-cyan to-aethrix-mint"
                        style={{ width: `${det.confidence * 100}%` }}
                      />
                    </span>
                    <span className="w-10 text-right font-mono text-xs text-aethrix-ice/70">
                      {det.confidence.toFixed(2)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Spatial reasoning graph"
          actions={
            <button
              type="button"
              className="rounded-lg border border-aethrix-line px-2.5 py-1 text-xs"
              onClick={() => setShowGraph((v) => !v)}
              aria-pressed={showGraph}
            >
              {showGraph ? 'Hide' : 'Show'}
            </button>
          }
        >
          {!result && <EmptyState title="Graph appears after capture" body="Nodes are detected entities; edges are relative relations." />}
          {result && showGraph && <SceneGraphView result={result} />}
          {result && (
            <div className="mt-3">
              <p className="ax-label mb-1.5">Uncertainty, spoken to the user</p>
              <ul className="space-y-1 text-xs leading-relaxed text-aethrix-ice/65">
                {result.uncertainty.map((note) => (
                  <li key={note} className="flex gap-2">
                    <span aria-hidden="true" className="text-aethrix-amber">·</span>
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Safety audit trail" subtitle="Every generated sentence passes through the policy gate in backend/app/core/safety.py before it is spoken.">
        <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
          <Disclaimer tone="danger">
            Blocked or softened claims: <strong>{result ? JSON.stringify(result.safety_audit) : 'none yet'}</strong>
          </Disclaimer>
          <Disclaimer>
            The policy blocks safe-to-cross claims, road-clear claims, fabricated speeds and
            distances, and any authoritative crossing command. Wording is replaced, not just
            flagged, and the replacement is logged here.
          </Disclaimer>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Metric label="Provider" value={<span className="text-sm">{result?.perception.provider ?? '—'}</span>} />
          <Metric label="Evidence class" value={<span className="text-sm">{result?.perception.evidence ?? '—'}</span>} />
          <Metric label="Scene class" value={<span className="text-sm">{result?.perception.scene_class ?? '—'}</span>} />
        </div>
      </Panel>
    </div>
  );
}

function SceneGraphView({ result }: { result: StreetAssessment }) {
  const labels = Array.from(new Set(result.perception.detections.map((d) => d.label)));
  const radius = 92;
  const centre = 120;
  return (
    <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
      <svg viewBox="0 0 240 240" className="mx-auto h-[220px] w-[220px]" role="img"
           aria-label="Scene graph: entities positioned radially with relation edges.">
        <circle cx={centre} cy={centre} r={radius} fill="none" stroke="#1E3550" strokeDasharray="3 4" />
        {labels.map((label, index) => {
          const angle = (index / labels.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <g key={label}>
              <line
                x1={centre}
                y1={centre}
                x2={centre + Math.cos(angle) * radius}
                y2={centre + Math.sin(angle) * radius}
                stroke="#13D6E8"
                strokeOpacity={0.25}
              />
            </g>
          );
        })}
        {result.perception.relations.slice(0, 6).map((relation, index) => {
          const a = labels.indexOf(relation.subject);
          const b = labels.indexOf(relation.object);
          if (a < 0 || b < 0) return null;
          const point = (i: number) => {
            const angle = (i / labels.length) * Math.PI * 2 - Math.PI / 2;
            return [centre + Math.cos(angle) * radius, centre + Math.sin(angle) * radius];
          };
          const [x1, y1] = point(a);
          const [x2, y2] = point(b);
          return (
            <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#20C997"
                  strokeOpacity={0.45} strokeWidth={1.4} strokeDasharray="4 3" />
          );
        })}
        {labels.map((label, index) => {
          const angle = (index / labels.length) * Math.PI * 2 - Math.PI / 2;
          const x = centre + Math.cos(angle) * radius;
          const y = centre + Math.sin(angle) * radius;
          const confidence = Math.max(
            ...result.perception.detections.filter((d) => d.label === label).map((d) => d.confidence),
          );
          return (
            <g key={label}>
              <circle cx={x} cy={y} r={5.5} fill="#07111F" stroke="#13D6E8" strokeWidth={1.6} />
              <text x={x} y={y - 10} textAnchor="middle" fontSize="7.5" fill="#F4F8FC"
                    fontFamily="ui-monospace, monospace">
                {label.length > 16 ? `${label.slice(0, 15)}…` : label}
              </text>
              <text x={x} y={y + 15} textAnchor="middle" fontSize="6" fill="#8FA9BF"
                    fontFamily="ui-monospace, monospace">
                {confidence.toFixed(2)}
              </text>
            </g>
          );
        })}
      </svg>
      <div>
        <p className="ax-label mb-1">Relations</p>
        {result.perception.relations.length === 0 && (
          <p className="text-sm text-aethrix-ice/55">No relations were extracted from this frame.</p>
        )}
        <ul className="space-y-1 text-xs">
          {result.perception.relations.map((relation, index) => (
            <li key={index} className="flex items-center justify-between gap-2 rounded border border-aethrix-line/60 px-2 py-1">
              <span className="text-aethrix-ice/80">
                {relation.subject} <span className="text-aethrix-mint">{relation.predicate}</span> {relation.object}
              </span>
              <span className="font-mono text-aethrix-ice/45">{relation.confidence.toFixed(2)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
