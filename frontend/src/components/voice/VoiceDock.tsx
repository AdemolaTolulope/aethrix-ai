/**
 * VoiceDock — the primary control surface of AETHRIX.
 *
 * It is deliberately enormous, keyboard operable, and readable by a screen
 * reader without any visual reference: five actions, each with a spoken label.
 * A blind user reaches every capability of the platform from here.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRecogniser } from '@/lib/capture';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

export type DockAction = 'describe' | 'read' | 'object' | 'learn' | 'stop';

interface Props {
  onAction: (action: DockAction, transcript?: string) => void;
  busy?: boolean;
  status?: string;
}

const ACTIONS: { id: DockAction; label: string; hint: string; key: string; glyph: string }[] = [
  { id: 'describe', label: 'Describe my surroundings', hint: 'Camera picture, then a spoken description', key: 'D', glyph: '◉' },
  { id: 'read', label: 'Read a document', hint: 'Photograph a notice, book or label', key: 'R', glyph: '▤' },
  { id: 'object', label: 'What am I holding', hint: 'Identify and explain an object', key: 'O', glyph: '◧' },
  { id: 'learn', label: 'Explain or study', hint: 'Spoken explanation, summary and quiz', key: 'E', glyph: '◈' },
  { id: 'stop', label: 'Stop', hint: 'Stop speaking and stop the camera', key: 'S', glyph: '■' },
];

export function VoiceDock({ onAction, busy, status }: Props) {
  const { speak, stop, repeat, vibrate, isSpeaking, settings, sttSupported, pushTranscript } = useAccessibility();
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const recogniserRef = useRef<ReturnType<typeof createRecogniser> | null>(null);

  const startListening = useCallback(() => {
    if (!sttSupported) {
      speak('Voice input is not available in this browser. Use the five large buttons instead.');
      return;
    }
    if (listening) {
      recogniserRef.current?.stop();
      return;
    }
    vibrate(30);
    speak('Listening', { interrupt: true });
    const recogniser = createRecogniser({
      language: settings.language,
      onResult: (text, isFinal) => {
        setInterim(text);
        if (isFinal && text) {
          pushTranscript('user', text);
          setInterim('');
          setListening(false);
          routeTranscript(text);
        }
      },
      onError: (message) => {
        setListening(false);
        setInterim('');
        speak(message);
      },
      onEnd: () => setListening(false),
    });
    if (!recogniser) {
      speak('Voice input is not available in this browser. Use the large buttons instead.');
      return;
    }
    recogniserRef.current = recogniser;
    recogniser.start();
    setListening(true);
  }, [listening, pushTranscript, settings.language, speak, sttSupported, vibrate]);

  const routeTranscript = useCallback(
    (text: string) => {
      const lower = text.toLowerCase();
      if (/(stop|quiet|silence|cancel)/.test(lower)) return onAction('stop', text);
      if (/(read|notice|document|letter|book|sign|label|receipt|menu)/.test(lower)) return onAction('read', text);
      if (/(holding|object|what is this|identify|item)/.test(lower)) return onAction('object', text);
      if (/(explain|summar|study|learn|teach|mean)/.test(lower)) return onAction('learn', text);
      if (/(repeat|again)/.test(lower)) return repeat();
      return onAction('describe', text);
    },
    [onAction, repeat],
  );

  // Keyboard shortcuts let a low-vision user drive the whole app without aiming.
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return;
      if (event.key === ' ' && event.altKey) {
        event.preventDefault();
        startListening();
        return;
      }
      const match = ACTIONS.find((a) => a.key.toLowerCase() === event.key.toLowerCase());
      if (match && (event.altKey || event.ctrlKey)) {
        event.preventDefault();
        vibrate(20);
        onAction(match.id);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onAction, startListening, vibrate]);

  return (
    <div className="ax-panel p-4 sm:p-5" role="group" aria-label="Primary assistive controls">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`relative inline-flex h-3 w-3 rounded-full ${listening ? 'bg-aethrix-rose' : busy ? 'bg-aethrix-amber' : 'bg-aethrix-mint'}`}
            aria-hidden="true"
          >
            {(listening || busy) && (
              <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-60" />
            )}
          </span>
          <p className="text-sm font-semibold text-aethrix-ice" aria-live="polite">
            {listening ? 'Listening…' : busy ? 'Working…' : status ?? 'Ready'}
          </p>
          {isSpeaking && <span className="ax-chip">speaking</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="ax-btn ax-btn-ghost min-h-[44px] px-3 py-2 text-sm"
            onClick={repeat}
            aria-label="Repeat the last spoken response"
            title="Repeat last response (R)"
          >
            ↻ Repeat
          </button>
          <button
            type="button"
            className="ax-btn ax-btn-ghost min-h-[44px] px-3 py-2 text-sm"
            onClick={() => {
              stop();
              onAction('stop');
            }}
            aria-label="Stop speaking and stop the camera"
          >
            ■ Stop
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={startListening}
        aria-pressed={listening}
        aria-label={listening ? 'Stop listening' : 'Speak to AETHRIX. Press Alt plus Space.'}
        className={`group relative flex min-h-[104px] w-full items-center justify-center gap-4 rounded-2xl border-2 px-5 text-left transition ${
          listening
            ? 'animate-pulseRing border-aethrix-rose bg-aethrix-rose/15'
            : 'border-aethrix-cyan/50 bg-gradient-to-r from-aethrix-cyan/15 via-aethrix-panelHi/60 to-aethrix-mint/15 hover:border-aethrix-cyan'
        }`}
      >
        <span aria-hidden="true" className="text-3xl">{listening ? '◉' : '🎙'}</span>
        <span>
          <span className="block text-lg font-semibold text-aethrix-ice">
            {listening ? 'Listening — speak now' : 'Speak to AETHRIX'}
          </span>
          <span className="mt-0.5 block text-sm text-aethrix-ice/65">
            {interim || (sttSupported
              ? 'Say “describe my surroundings” or “read this notice”. Alt + Space.'
              : 'Voice input unavailable here — use the buttons below.')}
          </span>
        </span>
      </button>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {ACTIONS.filter((a) => a.id !== 'stop').map((action) => (
          <button
            key={action.id}
            type="button"
            onClick={() => {
              vibrate(24);
              onAction(action.id);
            }}
            disabled={busy && action.id !== 'stop'}
            className="ax-btn min-h-[84px] flex-col items-start gap-1 text-left disabled:opacity-50"
            aria-label={`${action.label}. ${action.hint}. Shortcut Alt ${action.key}.`}
          >
            <span className="flex w-full items-center justify-between">
              <span aria-hidden="true" className="text-lg text-aethrix-cyan">{action.glyph}</span>
              <span className="font-mono text-[0.6rem] uppercase tracking-widest text-aethrix-ice/40">
                Alt {action.key}
              </span>
            </span>
            <span className="text-[0.95rem] font-semibold leading-tight">{action.label}</span>
            <span className="text-xs font-normal leading-snug text-aethrix-ice/60">{action.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
