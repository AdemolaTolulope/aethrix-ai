/** Visible transcript — what the screen-reader live region is saying, in text. */
import React, { useEffect, useRef } from 'react';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

export function Transcript({ className = '' }: { className?: string }) {
  const { transcript, lastSpoken, isSpeaking, repeat } = useAccessibility();
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
  }, [transcript.length]);

  return (
    <div className={`ax-panel p-4 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="ax-label">Conversation</h2>
        <button
          type="button"
          onClick={repeat}
          className="rounded-lg border border-aethrix-line px-2.5 py-1 text-xs font-semibold hover:border-aethrix-cyan/60"
          aria-label="Repeat the last response"
        >
          ↻ Repeat last
        </button>
      </div>
      <div
        ref={scroller}
        className="max-h-64 space-y-2.5 overflow-y-auto pr-1"
        role="log"
        aria-label="Conversation transcript"
        aria-live="polite"
      >
        {transcript.length === 0 && (
          <p className="text-sm text-aethrix-ice/50">
            Nothing spoken yet. Press the microphone, or one of the five large buttons.
          </p>
        )}
        {transcript.slice(-14).map((entry, index) => (
          <div
            key={`${entry.at}-${index}`}
            className={`rounded-xl border px-3 py-2 text-sm leading-relaxed ${
              entry.role === 'user'
                ? 'border-aethrix-mint/30 bg-aethrix-mint/10 text-aethrix-ice'
                : 'border-aethrix-line/70 bg-aethrix-void/50 text-aethrix-ice/90'
            }`}
          >
            <span className="ax-label mb-0.5 block">{entry.role === 'user' ? 'You said' : 'AETHRIX'}</span>
            {entry.text}
          </div>
        ))}
      </div>
      {/* Screen-reader live region: the single source of spoken truth. */}
      <p className="ax-sr-only" aria-live="assertive" aria-atomic="true">
        {isSpeaking ? '' : lastSpoken}
      </p>
    </div>
  );
}
