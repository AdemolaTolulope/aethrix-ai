/**
 * SYSTEM 02 — VISIONCORE COMPUTER VISION LAB.
 *
 * The central perception engine, instrumented. This page exists for
 * researchers and judges: it exposes provider identity, per-class confidence,
 * mask counts, relation extraction and execution time — all the material needed
 * to decide whether a model swap improved anything.
 */
import React, { useState } from 'react';
import { api, type PerceptionResult } from '@/lib/api';
import { useLabCapture } from '@/lib/useLabCapture';
import { CameraStage } from '@/components/voice/CameraStage';
import { Overlay } from '@/components/scene/Overlay';
import {
  EmptyState, EvidenceTag, Meter, Metric, Panel, Skeleton,
} from '@/components/ui/Primitives';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

export function VisionCore() {
  const { speak } = useAccessibility();
  const capture = useLabCapture<PerceptionResult>((image) => api.perceive(image, ''));
  const [toggles, setToggles] = useState({
    boxes: true, masks: true, labels: true, confidence: true,
  });
  const [hover, setHover] = useState<number | null>(null);
  const result = capture.result;

  const classHistogram = result
    ? Object.entries(
        result.detections.reduce<Record<string, { count: number; maxConfidence: number }>>((acc, det) => {
          const entry = acc[det.label] ?? { count: 0, maxConfidence: 0 };
          entry.count += 1;
          entry.maxConfidence = Math.max(entry.maxConfidence, det.confidence);
          acc[det.label] = entry;
          return acc;
        }, {}),
      ).sort((a, b) => b[1].maxConfidence - a[1].maxConfidence)
    : [];

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <p className="ax-label">System 02 · Central perception engine</p>
        <h1 className="mt-1 font-display text-2xl font-black tracking-tight">VISIONCORE Computer Vision Lab</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
          Configurable inference architecture: object detection, classification, segmentation,
          bounding-box interpretation and relation extraction. Models are replaceable through the
          provider registry without touching application code.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <Panel title="Inference input" subtitle="One frame in, one structured perception object out.">
          <CameraStage onCapture={capture.onCapture} busy={capture.loading} />
          <div className="mt-3 space-y-2">
            {([
              ['boxes', 'Bounding boxes'],
              ['masks', 'Segmentation masks'],
              ['labels', 'Class labels'],
              ['confidence', 'Confidence values'],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-aethrix-line/70 px-3 py-2 text-sm">
                <span>{label}</span>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-[#13D6E8]"
                  checked={toggles[key]}
                  onChange={(event) => setToggles({ ...toggles, [key]: event.target.checked })}
                />
              </label>
            ))}
          </div>
        </Panel>

        <Panel
          title="Annotated output"
          actions={result && <EvidenceTag evidence={result.evidence} />}
        >
          <Overlay
            imageUrl={capture.previewUrl}
            perception={result}
            showBoxes={toggles.boxes}
            showMasks={toggles.masks}
            showLabels={toggles.labels}
            showConfidence={toggles.confidence}
            highlightIndex={hover}
            onHover={setHover}
          />
          {capture.loading && <div className="mt-3"><Skeleton rows={3} /></div>}
          {result && (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Metric label="Detections" value={result.detections.length} tone="cyan" />
              <Metric label="Masks" value={result.segments.length} tone="mint" />
              <Metric label="Relations" value={result.relations.length} tone="amber" />
              <Metric label="Execution" value={`${result.inference_ms.toFixed(0)}ms`} hint={result.provider} />
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Class confidence profile" subtitle="Per-class maximum confidence across this frame.">
          {!result && <EmptyState title="Awaiting capture" body="Confidence profiles appear after a frame is analysed." />}
          {result && (
            <div className="space-y-2.5">
              {classHistogram.map(([label, stat]) => (
                <div key={label} className="flex items-center gap-3">
                  <span className="w-40 truncate text-sm capitalize text-aethrix-ice/85" title={label}>{label}</span>
                  <span className="flex-1">
                    <Meter
                      label=""
                      value={stat.maxConfidence}
                      tone={stat.maxConfidence > 0.85 ? 'mint' : stat.maxConfidence > 0.7 ? 'cyan' : 'amber'}
                    />
                  </span>
                  <span className="w-8 text-right font-mono text-[0.7rem] text-aethrix-ice/50">×{stat.count}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Detection table" subtitle="Raw structured output — the contract downstream systems consume.">
          {!result && <EmptyState title="Nothing to tabulate" body="Capture a frame first." />}
          {result && (
            <div className="max-h-[320px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <caption className="ax-sr-only">Detected objects with confidence and bounding box</caption>
                <thead className="sticky top-0 bg-aethrix-panel">
                  <tr className="text-aethrix-ice/50">
                    <th scope="col" className="px-2 py-1.5 font-medium">label</th>
                    <th scope="col" className="px-2 py-1.5 font-medium">conf</th>
                    <th scope="col" className="px-2 py-1.5 font-medium">x</th>
                    <th scope="col" className="px-2 py-1.5 font-medium">y</th>
                    <th scope="col" className="px-2 py-1.5 font-medium">w</th>
                    <th scope="col" className="px-2 py-1.5 font-medium">h</th>
                  </tr>
                </thead>
                <tbody>
                  {result.detections.map((det, index) => (
                    <tr
                      key={`${det.label}-${index}`}
                      onMouseEnter={() => setHover(index)}
                      onMouseLeave={() => setHover(null)}
                      className={`border-t border-aethrix-line/50 ${hover === index ? 'bg-aethrix-cyan/10' : ''}`}
                    >
                      <td className="px-2 py-1 capitalize text-aethrix-ice/85">{det.label}</td>
                      <td className="px-2 py-1 font-mono text-aethrix-mint">{det.confidence.toFixed(3)}</td>
                      <td className="px-2 py-1 font-mono text-aethrix-ice/60">{det.bbox.x.toFixed(2)}</td>
                      <td className="px-2 py-1 font-mono text-aethrix-ice/60">{det.bbox.y.toFixed(2)}</td>
                      <td className="px-2 py-1 font-mono text-aethrix-ice/60">{det.bbox.w.toFixed(2)}</td>
                      <td className="px-2 py-1 font-mono text-aethrix-ice/60">{det.bbox.h.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Model swap matrix" subtitle="Change these environment variables to replace the engine; the application does not change.">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="text-aethrix-ice/50">
                <th scope="col" className="px-2 py-2 font-medium">capability</th>
                <th scope="col" className="px-2 py-2 font-medium">variable</th>
                <th scope="col" className="px-2 py-2 font-medium">options</th>
                <th scope="col" className="px-2 py-2 font-medium">notes</th>
              </tr>
            </thead>
            <tbody className="text-aethrix-ice/75">
              {[
                ['Object detection', 'VISION_PROVIDER', 'auto · hosted · local · demo', 'hosted = Hugging Face DETR; local = Ultralytics YOLO offline'],
                ['Detection model', 'VISION_MODEL', 'any HF object-detection checkpoint', 'e.g. facebook/detr-resnet-50'],
                ['OCR', 'OCR_PROVIDER', 'auto · tesseract · paddle · demo', 'Tesseract runs fully offline'],
                ['Reasoning', 'LLM_PROVIDER', 'auto · openai · groq · ollama · demo', 'Any OpenAI-compatible endpoint, including local Ollama'],
                ['Speech in', 'STT_PROVIDER', 'auto · browser · whisper · demo', 'Browser STT keeps audio on device'],
              ].map(([capability, variable, options, notes]) => (
                <tr key={variable} className="border-t border-aethrix-line/50 align-top">
                  <td className="px-2 py-2 text-aethrix-ice/90">{capability}</td>
                  <td className="px-2 py-2 font-mono text-aethrix-cyan">{variable}</td>
                  <td className="px-2 py-2">{options}</td>
                  <td className="px-2 py-2 text-aethrix-ice/55">{notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          className="ax-btn mt-3 min-h-[44px] text-sm"
          onClick={() =>
            speak(
              result
                ? `Vision provider ${result.provider}. ${result.detections.length} detections, ${result.segments.length} masks, execution ${Math.round(result.inference_ms)} milliseconds.`
                : 'Capture a frame first, then I will read the perception summary.',
            )
          }
        >
          🔊 Speak the perception summary
        </button>
      </Panel>
    </div>
  );
}
