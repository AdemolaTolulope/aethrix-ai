/**
 * SpatiaViewer — accessible wrapper around the imperative Three.js world.
 *
 * A 3D canvas is useless to a blind user, so every piece of interactivity here
 * is duplicated in text and sound: layer toggles are real buttons, objects are
 * focusable list items, and selecting an object is spoken.
 */
import React, { useEffect, useRef, useState } from 'react';
import { UrbanWorld, type LayerId } from '@/three/UrbanWorld';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

const LAYERS: { id: LayerId; label: string; hint: string }[] = [
  { id: 'ground', label: 'Ground & markings', hint: 'Carriageway, pavements, kerbs, zebra marking' },
  { id: 'structures', label: 'Structures', hint: 'Buildings, lamps, kiosks, signs' },
  { id: 'hazards', label: 'Safety-relevant', hint: 'Traffic light, stairs, obstacles' },
  { id: 'dynamic', label: 'Dynamic actors', hint: 'Danfo, okada, pedestrian' },
  { id: 'labels', label: 'Labels', hint: 'Floating text labels' },
];

const FOCUSABLE = [
  'Zebra marking',
  'Kerb edge',
  'Traffic light',
  'Four steps',
  'Waste bin',
  'Danfo minibus',
  'Okada motorcycle',
  'Pedestrian',
  'Left pavement',
  'Carriageway',
];

export function SpatiaViewer({ height = 460 }: { height?: number }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<UrbanWorld | null>(null);
  const { settings, speak, vibrate } = useAccessibility();
  const [layers, setLayers] = useState<Record<LayerId, boolean>>({
    ground: true, structures: true, hazards: true, dynamic: true, labels: true,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [frames, setFrames] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!mountRef.current) return;
    try {
      const world = new UrbanWorld({
        container: mountRef.current,
        reducedMotion: settings.reduceMotion,
        onSelect: (name) => {
          setSelected(name);
          if (name) {
            speak(`${name}. Selected in the spatial model.`);
            vibrate(18);
          } else {
            speak('Empty space. No labelled object at that point.');
          }
        },
      });
      worldRef.current = world;
      const ticker = window.setInterval(() => setFrames(world.frameTime()), 1000);
      return () => {
        window.clearInterval(ticker);
        world.dispose();
        worldRef.current = null;
      };
    } catch (error) {
      setFailed(true);
      return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    worldRef.current?.setReducedMotion(settings.reduceMotion);
  }, [settings.reduceMotion]);

  const toggle = (id: LayerId) => {
    const next = !layers[id];
    setLayers({ ...layers, [id]: next });
    worldRef.current?.setLayer(id, next);
    vibrate(16);
    speak(`${LAYERS.find((l) => l.id === id)?.label} layer ${next ? 'shown' : 'hidden'}.`);
  };

  const focus = (name: string) => {
    const ok = worldRef.current?.focusObject(name);
    speak(ok ? `Moved the view to ${name}.` : `${name} is not in this scene.`);
    if (ok) setSelected(name);
  };

  return (
    <div className="space-y-3">
      <div
        className="relative overflow-hidden rounded-2xl border border-aethrix-line bg-aethrix-void"
        style={{ height }}
      >
        <div ref={mountRef} className="h-full w-full" role="img"
             aria-label="Interactive three dimensional illustration of a Lagos street block. All geometry is authored, not measured. Use the object list below for a non-visual equivalent." />
        <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-aethrix-cyan/40 bg-aethrix-void/80 px-3 py-1.5 font-mono text-[0.62rem] uppercase tracking-[0.16em] text-aethrix-cyan">
          SPATIA · authored geometry
        </div>
        <div className="pointer-events-none absolute right-3 top-3 rounded-lg bg-aethrix-void/80 px-3 py-1.5 font-mono text-[0.62rem] text-aethrix-ice/70">
          {frames} frames · {failed ? 'webgl unavailable' : 'webgl live'}
        </div>
        <p className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-aethrix-void/80 px-3 py-1.5 font-mono text-[0.62rem] text-aethrix-ice/60">
          drag · orbit | wheel · zoom | tap · inspect
        </p>
        {selected && (
          <p className="absolute bottom-3 right-3 max-w-[60%] rounded-lg border border-aethrix-mint/40 bg-aethrix-void/90 px-3 py-1.5 text-xs text-aethrix-ice">
            {selected}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <fieldset className="ax-panel-tight p-3">
          <legend className="ax-label px-1">Layers</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {LAYERS.map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => toggle(layer.id)}
                aria-pressed={layers[layer.id]}
                aria-label={`${layer.label}. ${layer.hint}. ${layers[layer.id] ? 'Shown' : 'Hidden'}.`}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  layers[layer.id]
                    ? 'border-aethrix-cyan/70 bg-aethrix-cyan/15 text-aethrix-ice'
                    : 'border-aethrix-line text-aethrix-ice/50'
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="ax-panel-tight p-3">
          <p className="ax-label mb-1">Inspect an object</p>
          <div className="flex flex-wrap gap-1.5">
            {FOCUSABLE.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => focus(name)}
                className="rounded-md border border-aethrix-line px-2 py-1 text-[0.72rem] text-aethrix-ice/80 hover:border-aethrix-mint/60 hover:text-aethrix-ice"
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
