/**
 * SYSTEM 03 — SPATIA 3D WORLD.
 *
 * Five linked representations of one scene: original image, annotated image,
 * segmentation, model-estimated relative depth, and a navigable 3D scene.
 * The evidence tag on every pane makes the difference between measured and
 * estimated impossible to miss.
 */
import React, { useCallback, useState } from 'react';
import { api, type PerceptionResult, type SpatialScene } from '@/lib/api';
import { useLabCapture } from '@/lib/useLabCapture';
import { SpatiaViewer } from '@/components/scene/SpatiaViewer';
import { Overlay } from '@/components/scene/Overlay';
import { CameraStage } from '@/components/voice/CameraStage';
import { DepthField } from '@/components/scene/DepthField';
import {
  Disclaimer, EmptyState, EvidenceTag, Metric, Panel, Skeleton,
} from '@/components/ui/Primitives';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

type ViewMode = 'original' | 'annotated' | 'segmentation' | 'depth' | 'scene3d';

const VIEWS: { id: ViewMode; label: string; evidence: string; hint: string }[] = [
  { id: 'original', label: 'Original image', evidence: 'measured', hint: 'Exactly what the camera captured.' },
  { id: 'annotated', label: 'Annotated', evidence: 'measured', hint: 'Detections drawn over the true frame.' },
  { id: 'segmentation', label: 'Segmentation', evidence: 'measured', hint: 'Region masks from the perception model.' },
  { id: 'depth', label: 'Depth map', evidence: 'estimated', hint: 'Relative depth field — not metres.' },
  { id: 'scene3d', label: '3D scene', evidence: 'estimated', hint: 'Relational layout from box geometry.' },
];

interface SpatiaPayload {
  perception: PerceptionResult;
  spatial: SpatialScene;
}

export function Spatia() {
  const { settings } = useAccessibility();
  const capture = useLabCapture<SpatiaPayload>(async (image) => {
    const [perception, spatial] = await Promise.all([
      api.perceive(image, 'street'),
      api.reconstruct(image, 'street'),
    ]);
    return { perception, spatial };
  });
  const [view, setView] = useState<ViewMode>('annotated');

  const evidenceFor = useCallback(
    (id: ViewMode) => {
      if (id === 'depth' || id === 'scene3d') return capture.result?.spatial.evidence;
      return capture.result?.perception.evidence;
    },
    [capture.result],
  );

  const data = capture.result;

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <p className="ax-label">System 03 · 3D spatial intelligence</p>
        <h1 className="mt-1 font-display text-2xl font-black tracking-tight">SPATIA 3D World</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
          An environment reconstruction laboratory. Single-frame RGB cannot yield metric depth, so
          SPATIA distinguishes measured detections from model-estimated relative spatial layout —
          and says which is which, everywhere.
        </p>
      </header>

      <Panel title="Illustrative Lagos street world" subtitle="Authored geometry for demonstration and spatial reasoning practice. Not a scan.">
        <SpatiaViewer height={480} />
        <div className="mt-3">
          <Disclaimer>
            This world is <strong>illustrative</strong>. Its dimensions are relative units, not metres,
            and its traffic light deliberately has no signal state — AETHRIX never asserts one.
          </Disclaimer>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <Panel title="Reconstruct from a capture" subtitle="A frame becomes a relational scene graph.">
          <CameraStage onCapture={capture.onCapture} busy={capture.loading} />
        </Panel>

        <Panel
          title="Scene representations"
          subtitle="Switch between the five views of the same capture."
          actions={data ? <EvidenceTag evidence={evidenceFor(view)} /> : undefined}
        >
          <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Scene representation">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={view === item.id}
                onClick={() => setView(item.id)}
                title={item.hint}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  view === item.id
                    ? 'border-aethrix-cyan bg-aethrix-cyan/15 text-aethrix-ice'
                    : 'border-aethrix-line text-aethrix-ice/60 hover:border-aethrix-cyan/50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {capture.loading && <Skeleton rows={6} />}
          {!capture.loading && !data && (
            <EmptyState title="No capture yet" body="Capture a frame to compare all five representations side by side." />
          )}

          {data && !capture.loading && (
            <div className="space-y-3">
              {view === 'original' && (
                <Overlay imageUrl={capture.previewUrl} perception={null} />
              )}
              {view === 'annotated' && (
                <Overlay imageUrl={capture.previewUrl} perception={data.perception} />
              )}
              {view === 'segmentation' && (
                <Overlay imageUrl={capture.previewUrl} perception={data.perception} showBoxes={false} />
              )}
              {view === 'depth' && (
                <DepthField perception={data.perception} previewUrl={capture.previewUrl} />
              )}
              {view === 'scene3d' && (
                <SpatiaViewer height={340} />
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Metric label="Objects" value={data.spatial.objects.length} tone="cyan" />
                <Metric label="Layers" value={data.spatial.layers.length} tone="mint" />
                <Metric
                  label="Metric recon"
                  value={data.spatial.metric_reconstruction ? 'yes' : 'no'}
                  tone={data.spatial.metric_reconstruction ? 'mint' : 'rose'}
                  hint="Single-frame limitation, stated honestly"
                />
                <Metric label="Depth source" value={<span className="text-xs">{data.spatial.depth_source}</span>} />
              </div>

              <div>
                <p className="ax-label mb-1.5">Relational layout</p>
                <ul className="max-h-52 space-y-1 overflow-y-auto pr-1 text-xs">
                  {data.spatial.objects.map((object) => (
                    <li key={object.id} className="flex items-center justify-between gap-2 rounded border border-aethrix-line/60 px-2.5 py-1.5">
                      <span className="capitalize text-aethrix-ice/85">{object.label}</span>
                      <span className="text-aethrix-ice/55">
                        {object.lateral_description} · {object.depth_description}
                      </span>
                      <span className="font-mono text-aethrix-ice/45">{object.confidence.toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-xs leading-relaxed text-aethrix-ice/50">{data.spatial.metric_reconstruction_note}</p>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Coordinate honesty" subtitle="What SPATIA does and does not claim.">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="ax-panel-tight p-4">
            <p className="ax-label">Coordinate system</p>
            <p className="mt-1 text-sm text-aethrix-ice/80">{data?.spatial.coordinate_system ?? 'normalised screen-space with pseudo-depth (not metres)'}</p>
          </div>
          <div className="ax-panel-tight p-4">
            <p className="ax-label">Measured</p>
            <p className="mt-1 text-sm text-aethrix-ice/80">Bounding boxes, label confidences, segmentation polygons from the perception model.</p>
          </div>
          <div className="ax-panel-tight p-4">
            <p className="ax-label">Not measured</p>
            <p className="mt-1 text-sm text-aethrix-ice/80">Absolute depth, distance in metres, vehicle speed, and any 3D coordinate of a real wall.</p>
          </div>
        </div>
        <div className="mt-3">
          <Disclaimer tone="info">
            Moving to true metric reconstruction requires stereo, LiDAR or IMU fusion and field
            calibration against surveyed ground truth. That work is on the roadmap, not in this demo.
          </Disclaimer>
        </div>
      </Panel>
    </div>
  );
}
