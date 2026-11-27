/**
 * EXPERIMENTAL PERFORMANCE AND MODEL EVALUATION.
 *
 * The rule this page enforces: a number never appears without its provenance.
 * Computed metrics are labelled computed; the sample dataset is labelled
 * illustrative; anything not yet measured is labelled unavailable. No fabricated
 * benchmarks, no invented user studies.
 */
import React, { useEffect, useState } from 'react';
import { api, type EvaluationReport } from '@/lib/api';
import {
  Disclaimer, EvidenceTag, EmptyState, Metric, Panel, Skeleton,
} from '@/components/ui/Primitives';

const PLANNED = [
  ['Object relationship accuracy', 'Scene-graph triple agreement against human annotation.'],
  ['Scene description quality', 'Rubric-scored by blind reviewers, not by a model.'],
  ['Spatial interpretation errors', 'Rate of left/right and near/far inversions.'],
  ['Task completion rate', 'Can a participant finish a task unaided?'],
  ['Time on task', 'Seconds from intent to completed task.'],
  ['Screen-reader compatibility', 'NVDA and TalkBack passes on every flow.'],
  ['Field latency', 'Measured on 3G and 4G in Lagos, not on lab Wi-Fi.'],
];

export function Evaluation() {
  const [report, setReport] = useState<EvaluationReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .evaluation()
      .then(setReport)
      .catch((err) => setError(err?.message ?? 'Evaluation service unavailable.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="ax-label">Experimental framework</p>
            <h1 className="mt-1 font-display text-2xl font-black tracking-tight">
              Performance and Model Evaluation
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
              Computed metrics from the repository's own harness, run against a synthetic
              fixture. Every figure states whether it is measured, estimated or illustrative.
            </p>
          </div>
          <EvidenceTag evidence={report?.evidence} />
        </div>
      </header>

      {loading && (
        <Panel title="Running the suite">
          <Skeleton rows={6} />
        </Panel>
      )}

      {error && (
        <Panel title="Evaluation unavailable">
          <EmptyState title="The harness did not respond" body={error} />
        </Panel>
      )}

      {report && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Panel title="Dataset" dense>
              <dl className="space-y-1.5 text-xs">
                <Row term="name" value={report.dataset.name} />
                <Row term="images" value={String(report.dataset.images)} />
                <Row term="provenance" value={report.dataset.provenance} />
                <Row term="licence" value={report.dataset.licence} />
                <Row term="split" value={report.split} />
              </dl>
            </Panel>
            <Panel title="Detection" dense>
              <div className="grid grid-cols-2 gap-2">
                <Metric label="Precision" value={report.detection.precision.toFixed(3)} tone="cyan" />
                <Metric label="Recall" value={report.detection.recall.toFixed(3)} tone="cyan" />
                <Metric label="F1" value={report.detection.f1.toFixed(3)} tone="mint" />
                <Metric label="mAP@0.5" value={report.detection.map50.toFixed(3)} tone="mint" />
              </div>
              <p className="mt-2 text-[0.68rem] leading-relaxed text-aethrix-ice/45">
                Computed with IoU ≥ 0.5 matching over {report.detection.ground_truth_boxes} annotated boxes.
              </p>
            </Panel>
            <Panel title="System" dense>
              <div className="grid grid-cols-2 gap-2">
                <Metric label="Latency p50" value={`${report.system.latency_p50_ms ?? '—'}ms`} tone="amber" />
                <Metric label="Latency max" value={`${report.system.latency_max_ms ?? '—'}ms`} tone="amber" />
                <Metric label="Samples" value={String(report.system.latency_samples ?? 0)} />
                <Metric label="Split" value={<span className="text-xs">{report.split}</span>} />
              </div>
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="OCR character and word error" subtitle="Lower is better.">
              <div className="grid grid-cols-2 gap-2">
                <Metric label="Mean CER" value={report.ocr.mean_cer ?? '—'} tone="mint" />
                <Metric label="Mean WER" value={report.ocr.mean_wer ?? '—'} tone="mint" />
              </div>
              <BarList
                rows={report.ocr.rows.map((row) => ({ label: row.id, value: row.cer, suffix: 'CER' }))}
                max={0.35}
                tone="mint"
              />
            </Panel>
            <Panel title="Speech recognition" subtitle="Word error rate against reference transcripts.">
              <div className="grid grid-cols-2 gap-2">
                <Metric label="Mean WER" value={report.speech.mean_wer ?? '—'} tone="cyan" />
                <Metric label="Samples" value={report.speech.rows.length} />
              </div>
              <BarList
                rows={report.speech.rows.map((row) => ({ label: row.id, value: row.wer, suffix: 'WER' }))}
                max={0.35}
                tone="cyan"
              />
            </Panel>
          </div>

          <Panel title="Metric definitions" subtitle="Implemented in backend/app/services/evaluation.py — reproducible by anyone.">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="text-aethrix-ice/50">
                    <th scope="col" className="px-2 py-2 font-medium">metric</th>
                    <th scope="col" className="px-2 py-2 font-medium">definition</th>
                    <th scope="col" className="px-2 py-2 font-medium">status</th>
                  </tr>
                </thead>
                <tbody className="text-aethrix-ice/75">
                  {[
                    ['Precision / Recall / F1', 'Greedy IoU ≥ 0.5 matching per class.', 'computed'],
                    ['mAP@0.5', '11-point interpolated average precision.', 'computed'],
                    ['CER / WER', 'Levenshtein distance normalised by reference length.', 'computed'],
                    ['Latency', 'Wall-clock milliseconds per fixture item.', 'computed'],
                    ['Field accuracy on Nigerian streets', 'Requires a licensed, consented field dataset.', 'not yet measured'],
                    ['User task completion with blind participants', 'Requires ethics approval and a pilot cohort.', 'not yet measured'],
                  ].map(([metric, definition, status]) => (
                    <tr key={metric} className="border-t border-aethrix-line/50">
                      <td className="px-2 py-2 text-aethrix-ice/90">{metric}</td>
                      <td className="px-2 py-2">{definition}</td>
                      <td className="px-2 py-2">
                        <span className={status === 'computed' ? 'text-aethrix-mint' : 'text-aethrix-amber'}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3">
              <Disclaimer tone="danger">{report.disclaimer}</Disclaimer>
            </div>
          </Panel>

          <Panel title="Planned evaluation instruments" subtitle="Built but not yet run. Listed so the gap is visible rather than hidden.">
            <ul className="grid gap-2 sm:grid-cols-2">
              {PLANNED.map(([title, body]) => (
                <li key={title} className="rounded-xl border border-aethrix-line/70 bg-aethrix-void/40 p-3">
                  <p className="text-sm font-semibold text-aethrix-ice">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-aethrix-ice/55">{body}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </div>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-aethrix-ice/45">{term}</dt>
      <dd className="text-right text-aethrix-ice/85">{value}</dd>
    </div>
  );
}

function BarList({
  rows, max, tone,
}: { rows: { label: string; value: number; suffix: string }[]; max: number; tone: 'cyan' | 'mint' }) {
  if (rows.length === 0) return <p className="mt-3 text-xs text-aethrix-ice/45">No samples in this split.</p>;
  return (
    <ul className="mt-3 space-y-2">
      {rows.map((row) => (
        <li key={row.label} className="flex items-center gap-3">
          <span className="w-24 truncate font-mono text-[0.68rem] text-aethrix-ice/60">{row.label}</span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-aethrix-line/60">
            <span
              className={`block h-full rounded-full ${tone === 'mint' ? 'bg-aethrix-mint' : 'bg-aethrix-cyan'}`}
              style={{ width: `${Math.min(100, (row.value / max) * 100)}%` }}
            />
          </span>
          <span className="w-16 text-right font-mono text-[0.68rem] text-aethrix-ice/70">
            {row.value.toFixed(3)}
          </span>
        </li>
      ))}
    </ul>
  );
}
