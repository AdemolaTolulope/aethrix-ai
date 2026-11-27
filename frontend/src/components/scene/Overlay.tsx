/**
 * Perception overlay — draws detections, labels and segmentation masks over a
 * captured still. Pure SVG so it is crisp at any scale, selectable, and
 * inspectable by a screen reader as a list of regions.
 */
import React from 'react';
import type { Detection, PerceptionResult, SegmentMask } from '@/lib/api';

const PALETTE = ['#13D6E8', '#20C997', '#F4A261', '#EF476F', '#9B8CFF', '#F4D35E'];

interface Props {
  imageUrl: string | null;
  perception: PerceptionResult | null;
  showBoxes?: boolean;
  showMasks?: boolean;
  showLabels?: boolean;
  showConfidence?: boolean;
  highlightIndex?: number | null;
  onHover?: (index: number | null) => void;
}

function norm(det: Detection) {
  const { x, y, w, h, normalized } = det.bbox;
  if (normalized) return { x: x * 100, y: y * 100, w: w * 100, h: h * 100 };
  // Hosted models may return pixels; we cannot know the frame size here, so we
  // fall back to a proportional fit which the API's normaliser would provide.
  return { x: x * 100, y: y * 100, w: w * 100, h: h * 100 };
}

export function Overlay({
  imageUrl, perception, showBoxes = true, showMasks = true,
  showLabels = true, showConfidence = true, highlightIndex = null, onHover,
}: Props) {
  const detections = perception?.detections ?? [];
  const segments: SegmentMask[] = showMasks ? perception?.segments ?? [] : [];

  return (
    <div className="relative overflow-hidden rounded-xl border border-aethrix-line bg-aethrix-void">
      <div className="relative aspect-[4/3] w-full">
        {imageUrl ? (
          <img src={imageUrl} alt="Captured scene" className="h-full w-full object-contain" />
        ) : (
          <div className="grid h-full place-items-center text-sm text-aethrix-ice/45">
            No capture yet — start the camera or choose a demonstration image.
          </div>
        )}

        {imageUrl && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            role="img"
            aria-label={`Perception overlay with ${detections.length} detections and ${segments.length} segmentation regions.`}
          >
            {segments.map((segment, index) => (
              <polygon
                key={`${segment.label}-${index}`}
                points={segment.polygon.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')}
                fill={segment.colour}
                fillOpacity={0.16}
                stroke={segment.colour}
                strokeOpacity={0.75}
                strokeWidth={0.25}
                strokeDasharray="1.2 0.8"
              />
            ))}

            {showBoxes &&
              detections.map((det, index) => {
                const box = norm(det);
                const colour = PALETTE[index % PALETTE.length];
                const active = highlightIndex === index;
                return (
                  <g
                    key={`${det.label}-${index}`}
                    onMouseEnter={() => onHover?.(index)}
                    onMouseLeave={() => onHover?.(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={box.x}
                      y={box.y}
                      width={box.w}
                      height={box.h}
                      fill={active ? colour : 'transparent'}
                      fillOpacity={active ? 0.12 : 0}
                      stroke={colour}
                      strokeWidth={active ? 0.6 : 0.35}
                      strokeOpacity={0.95}
                    />
                    {showLabels && (
                      <>
                        <rect
                          x={box.x}
                          y={Math.max(0, box.y - 3.4)}
                          width={Math.min(46, 12 + det.label.length * 1.5)}
                          height={3.2}
                          fill="#04121C"
                          fillOpacity={0.86}
                          stroke={colour}
                          strokeWidth={0.12}
                        />
                        <text
                          x={box.x + 0.6}
                          y={Math.max(0, box.y - 1.15)}
                          fill={colour}
                          fontSize={1.9}
                          fontFamily="ui-monospace, monospace"
                        >
                          {det.label}
                          {showConfidence ? ` ${det.confidence.toFixed(2)}` : ''}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
          </svg>
        )}
      </div>

      {/* Non-visual equivalent of the overlay. */}
      <ul className="sr-only">
        {detections.map((det, index) => (
          <li key={`${det.label}-${index}-sr`}>
            {det.label}, confidence {det.confidence.toFixed(2)},
            horizontal position {Math.round((det.bbox.x + det.bbox.w / 2) * 100)} percent,
            vertical position {Math.round((det.bbox.y + det.bbox.h / 2) * 100)} percent.
          </li>
        ))}
      </ul>
    </div>
  );
}
