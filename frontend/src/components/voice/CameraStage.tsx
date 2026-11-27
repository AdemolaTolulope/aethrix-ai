/**
 * CameraStage — explicit, consent-gated camera surface.
 *
 * When the camera is active the frame is visibly marked "CAMERA ACTIVE" and the
 * state is announced to assistive technology. Nothing is uploaded until the
 * user presses capture, and the captured still is held in memory only.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CaptureError, startCamera, syntheticImage, type CaptureHandle } from '@/lib/capture';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

interface Props {
  onCapture: (image: Blob, source: 'camera' | 'demo') => void;
  busy?: boolean;
  autocapture?: boolean;
}

export function CameraStage({ onCapture, busy, autocapture = false }: Props) {
  const { speak } = useAccessibility();
  const [handle, setHandle] = useState<CaptureHandle | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceKind, setSourceKind] = useState<'street' | 'indoor' | 'document' | 'object'>('street');
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (handle && mountRef.current) {
      handle.video.className = 'h-full w-full object-cover';
      mountRef.current.replaceChildren(handle.video);
    }
  }, [handle]);

  useEffect(() => () => handle?.stop(), [handle]);

  const enableCamera = useCallback(async () => {
    setError(null);
    speak('Starting the camera. You will be told what I can see, and I will not claim the road is safe.');
    try {
      const next = await startCamera('environment');
      setHandle(next);
      setActive(true);
      speak('Camera active. Frame your scene and press capture.');
      if (autocapture) {
        window.setTimeout(async () => {
          try {
            onCapture(await next.capture(), 'camera');
          } catch {
            /* user can retry */
          }
        }, 1200);
      }
    } catch (captureError) {
      const message = captureError instanceof CaptureError ? captureError.message : 'Camera unavailable.';
      setError(message);
      setActive(false);
      speak(message);
    }
  }, [autocapture, onCapture, speak]);

  const stop = useCallback(() => {
    handle?.stop();
    setHandle(null);
    setActive(false);
    speak('Camera stopped.');
  }, [handle, speak]);

  const capture = useCallback(async () => {
    if (!handle) return;
    try {
      const blob = await handle.capture();
      onCapture(blob, 'camera');
    } catch {
      speak('I could not capture that frame. Please try again.');
    }
  }, [handle, onCapture, speak]);

  const useDemo = useCallback(
    async (kind: typeof sourceKind) => {
      const blob = await syntheticImage(kind);
      speak('Using a demonstration image. Results will be labelled illustrative.');
      onCapture(blob, 'demo');
    },
    [onCapture, speak],
  );

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-aethrix-line bg-aethrix-void">
        <div
          ref={mountRef}
          className="aspect-[4/3] w-full bg-[linear-gradient(140deg,#0b1a2b,#07111F)]"
          aria-hidden={!active}
        />
        {!active && (
          <div className="absolute inset-0 grid place-items-center px-6 text-center">
            <div>
              <p className="font-display text-lg font-semibold text-aethrix-ice/85">Camera is not active</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-aethrix-ice/55">
                AETHRIX only opens the camera after you ask, and never records in the background.
              </p>
            </div>
          </div>
        )}
        {active && (
          <>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 animate-sweep bg-gradient-to-b from-transparent via-aethrix-cyan/25 to-transparent" />
            <p className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-aethrix-rose/90 px-3 py-1 text-xs font-bold uppercase tracking-widest text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" aria-hidden="true" />
              Camera active
            </p>
            <p className="absolute bottom-3 left-3 rounded-lg bg-aethrix-void/85 px-3 py-1.5 font-mono text-[0.68rem] text-aethrix-ice/80">
              frames stay on this device · nothing is stored
            </p>
          </>
        )}
      </div>

      <p className="ax-sr-only" role="status" aria-live="polite">
        {active ? 'Camera is active.' : 'Camera is not active.'}
      </p>

      <div className="flex flex-wrap gap-2">
        {!active ? (
          <button type="button" className="ax-btn ax-btn-primary flex-1" onClick={enableCamera} disabled={busy}>
            ◉ Start camera
          </button>
        ) : (
          <>
            <button type="button" className="ax-btn ax-btn-primary flex-1" onClick={capture} disabled={busy}>
              ◉ Capture and analyse
            </button>
            <button type="button" className="ax-btn" onClick={stop}>
              ■ Stop camera
            </button>
          </>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-aethrix-rose/40 bg-aethrix-rose/10 px-4 py-3 text-sm text-aethrix-ice/85" role="alert">
          {error}
        </p>
      )}

      <details className="rounded-xl border border-aethrix-line/70 bg-aethrix-void/40 px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-aethrix-ice/80">
          No camera? Use a demonstration image
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(['street', 'indoor', 'document', 'object'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => {
                setSourceKind(kind);
                useDemo(kind);
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize transition ${
                sourceKind === kind
                  ? 'border-aethrix-cyan bg-aethrix-cyan/15 text-aethrix-ice'
                  : 'border-aethrix-line text-aethrix-ice/70 hover:border-aethrix-cyan/60'
              }`}
            >
              {kind}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-aethrix-ice/50">
          Demonstration frames are generated locally and returned results are marked
          <span className="text-aethrix-violet"> illustrative</span>.
        </p>
      </details>
    </div>
  );
}
