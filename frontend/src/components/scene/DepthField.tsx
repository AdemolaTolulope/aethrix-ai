/**
 * DepthField — model-estimated relative depth visualisation.
 *
 * Renders the depth ordering that SPATIA derives from ground-plane position and
 * bounding-box geometry. It is a *relative* field: nearer is brighter. No metric
 * value is displayed because none is measured.
 */
import React, { useMemo } from 'react';
import type { PerceptionResult } from '@/lib/api';

export function DepthField({
  perception, previewUrl, resolution = 48,
}: { perception: PerceptionResult; previewUrl: string | null; resolution?: number }) {
  const cells = useMemo(() => {
    const grid: { x: number; y: number; depth: number }[] = [];
    for (let row = 0; row < resolution; row += 1) {
      for (let col = 0; col < resolution; col += 1) {
        const x = col / (resolution - 1);
        const y = row / (resolution - 1);
        // Ground-plane assumption: lower in frame ⇒ nearer. Deliberately simple
        // and documented, rather than presenting a fake network output.
        let depth = y;
        for (const det of perception.detections) {
          const cx = det.bbox.x + det.bbox.w / 2;
          const cy = det.bbox.y + det.bbox.h / 2;
          const dx = x - cx;
          const dy = y - cy;
          const influence = Math.exp(-(dx * dx + dy * dy) * 18) * 0.35;
          depth = Math.min(1, Math.max(0, depth * (1 - influence) + cy * influence));
        }
        grid.push({ x, y, depth });
      }
    }
    return grid;
  }, [perception, resolution]);

  const colour = (depth: number) => {
    // near = cyan/mint (bright), far = deep navy
    const r = Math.round(7 + depth * -7);
    const g = Math.round(17 + (1 - depth) * 185);
    const b = Math.round(31 + (1 - depth) * 170);
    return `rgb(${r},${g},${b})`;
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {previewUrl && (
          <figure>
            <img src={previewUrl} alt="Captured frame for comparison" className="w-full rounded-xl border border-aethrix-line object-contain" />
            <figcaption className="mt-1 text-center text-[0.7rem] text-aethrix-ice/50">Captured frame</figcaption>
          </figure>
        )}
        <figure>
          <svg viewBox="0 0 100 100" className="w-full rounded-xl border border-aethrix-line" role="img"
               aria-label="Relative depth field, brighter is nearer. Values are relative, not metric.">
            {cells.map((cell, index) => (
              <rect
                key={index}
                x={cell.x * 100}
                y={cell.y * 100}
                width={100 / resolution + 0.4}
                height={100 / resolution + 0.4}
                fill={colour(cell.depth)}
              />
            ))}
            {perception.detections.map((det, index) => (
              <rect
                key={index}
                x={det.bbox.x * 100}
                y={det.bbox.y * 100}
                width={det.bbox.w * 100}
                height={det.bbox.h * 100}
                fill="none"
                stroke="#F4F8FC"
                strokeOpacity={0.7}
                strokeWidth={0.3}
                strokeDasharray="1.5 1"
              />
            ))}
          </svg>
          <figcaption className="mt-1 text-center text-[0.7rem] text-aethrix-ice/50">
            Relative depth (brighter = nearer) · model-estimated
          </figcaption>
        </figure>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-aethrix-line/70 px-3 py-2 text-[0.7rem] text-aethrix-ice/60">
        <span>near</span>
        <span className="mx-3 h-1.5 flex-1 rounded-full bg-gradient-to-r from-aethrix-mint via-aethrix-cyan to-[#0b1a2b]" />
        <span>far</span>
      </div>
    </div>
  );
}
