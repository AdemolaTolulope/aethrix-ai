/**
 * SIMPLE ASSISTIVE MODE — the product experience.
 *
 * The whole platform is reachable from here with five buttons and one
 * microphone. No graphs, no metrics, no research controls. Everything that
 * happens is spoken, and the same words appear in the transcript.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';
import { VoiceDock, type DockAction } from '@/components/voice/VoiceDock';
import { Transcript } from '@/components/voice/Transcript';
import { CameraStage } from '@/components/voice/CameraStage';
import { EvidenceTag, Panel, Disclaimer } from '@/components/ui/Primitives';
import { api, compressImage, type Capabilities } from '@/lib/api';

const WELCOME =
  'Welcome to AETHRIX. I am here to help you understand your surroundings and access information. ' +
  'Tell me what you would like to do, or press one of the five large buttons. ' +
  'To describe what is in front of you, press D for describe. To read a document, press R.';

export function SimpleHome({ capabilities }: { capabilities: Capabilities | null }) {
  const { speak, stop, pushTranscript, settings, update } = useAccessibility();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Ready');
  const [spokenReply, setSpokenReply] = useState<{
    text: string; evidence?: string; priority?: string[]; mode?: string;
  } | null>(null);
  const [pendingAction, setPendingAction] = useState<DockAction | null>(null);
  const [level, setLevel] = useState('secondary');
  const greeted = useRef(false);

  useEffect(() => {
    if (greeted.current) return;
    greeted.current = true;
    const timer = window.setTimeout(() => speak(WELCOME), 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAction = useCallback(
    async (action: DockAction, transcript?: string) => {
      if (action === 'stop') {
        stop();
        setBusy(false);
        setStatus('Stopped');
        setPendingAction(null);
        speak('Stopped.');
        return;
      }
      if (transcript) pushTranscript('user', transcript);
      setPendingAction(action);
      setStatus('Point the camera, then press capture');
      const prompts: Record<DockAction, string> = {
        describe:
          'Point the camera forward and press capture. I will describe what is visible, and tell you what I cannot confirm.',
        read: 'Hold the document steady in front of the camera and press capture. I will read it aloud.',
        object: 'Point the camera at the object and press capture. Ask me anything about it afterwards.',
        learn: 'Photograph the study material and press capture. I will explain it and set you a short check.',
        stop: '',
      };
      speak(prompts[action]);
    },
    [pushTranscript, speak, stop],
  );

  const runPipeline = useCallback(
    async (image: Blob, source: 'camera' | 'demo') => {
      const action = pendingAction ?? 'describe';
      setBusy(true);
      setStatus('Analysing');
      speak('Analysing. One moment.');
      try {
        const compressed = await compressImage(image);
        if (action === 'describe') {
          const result = await api.streetAssess(compressed, 'street');
          setSpokenReply({
            text: result.spoken,
            evidence: result.perception.evidence,
            priority: result.priority_items,
            mode: 'street',
          });
          speak(result.spoken);
          setStatus('Description ready');
        } else if (action === 'read') {
          const doc = await api.readDocument(compressed);
          const text = `${doc.summary} I estimate ${doc.reading_seconds} seconds to read the full text. Say read the full text if you want every line.`;
          setSpokenReply({ text, evidence: doc.ocr.evidence, mode: 'document' });
          speak(text);
          setStatus('Document read');
        } else if (action === 'object') {
          const obj = await api.identifyObject(compressed);
          const text = `${obj.spoken} ${obj.follow_ups[0] ?? ''}`;
          setSpokenReply({ text, evidence: obj.perception?.evidence, mode: 'object' });
          speak(text);
          setStatus('Object identified');
        } else {
          const explanation = await api.explain(compressed, level);
          const text = `${explanation.spoken} I have prepared a short check for you after this.`;
          setSpokenReply({ text, evidence: explanation.evidence, mode: 'learning' });
          speak(text);
          setStatus('Explanation ready');
        }
        if (source === 'demo') {
          pushTranscript('system', '(Demonstration image used — results labelled illustrative.)');
        }
      } catch (error: any) {
        const message =
          error?.message?.includes('415')
            ? 'That file type is not supported. Please use a photo.'
            : 'I could not reach the analysis service. Check the connection, then try again.';
        speak(message);
        setStatus('Error — try again');
        setSpokenReply({ text: message, evidence: 'unavailable' });
      } finally {
        setBusy(false);
      }
    },
    [pendingAction, level, pushTranscript, speak],
  );

  return (
    <div className="space-y-4">
      {/* Hero: identity, then immediately the controls. No scrolling required. */}
      <section className="ax-panel ax-grid-bg relative overflow-hidden p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-aethrix-cyan/10 blur-3xl" />
        <div className="relative">
          <p className="ax-label">Voice-first assistive mode</p>
          <h1 className="mt-2 font-display text-2xl font-black leading-tight tracking-tight text-aethrix-ice sm:text-[2rem]">
            Beyond vision. Into independence.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-aethrix-ice/70 sm:text-base">
            AETHRIX describes your surroundings, reads documents aloud, identifies objects and
            explains study material. Everything works by voice. You never need to read this screen.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="ax-btn ax-btn-primary min-h-[52px]"
              onClick={() => speak(WELCOME)}
            >
              🔊 Hear the welcome again
            </button>
            <Link to="/settings" className="ax-btn min-h-[52px]">
              ⚙ Speech and display settings
            </Link>
            <Link to="/demo" className="ax-btn min-h-[52px]">
              ▶ Guided demonstration
            </Link>
          </div>
        </div>
      </section>

      <VoiceDock onAction={handleAction} busy={busy} status={status} />

      {(pendingAction || busy) && (
        <Panel
          title={
            pendingAction === 'read'
              ? 'Document capture'
              : pendingAction === 'object'
              ? 'Object capture'
              : pendingAction === 'learn'
              ? 'Study material capture'
              : 'Street capture'
          }
          subtitle="The camera opens only when you start it, and frames are never stored."
        >
          <CameraStage onCapture={runPipeline} busy={busy} />
          {pendingAction === 'learn' && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="ax-label">Explanation level</span>
              {['primary', 'secondary', 'tertiary', 'professional'].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setLevel(option);
                    speak(`${option} level selected.`);
                  }}
                  aria-pressed={level === option}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize ${
                    level === option
                      ? 'border-aethrix-cyan bg-aethrix-cyan/15 text-aethrix-ice'
                      : 'border-aethrix-line text-aethrix-ice/60'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          )}
        </Panel>
      )}

      {spokenReply && (
        <Panel
          title="AETHRIX says"
          actions={<EvidenceTag evidence={spokenReply.evidence} />}
        >
          <p className="text-[1.02rem] leading-relaxed text-aethrix-ice" aria-live="polite">
            {spokenReply.text}
          </p>
          {spokenReply.priority && spokenReply.priority.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {spokenReply.priority.map((item) => (
                <span key={item} className="ax-chip">{item}</span>
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="ax-btn min-h-[52px]"
              onClick={() => speak(spokenReply.text)}
            >
              ↻ Repeat this
            </button>
            <button
              type="button"
              className="ax-btn min-h-[52px]"
              onClick={() => {
                update({ speechRate: Math.max(0.6, Number((settings.speechRate - 0.15).toFixed(2))) });
                speak('Slower speech.');
              }}
            >
              🐢 Slower
            </button>
            <button
              type="button"
              className="ax-btn min-h-[52px]"
              onClick={() => {
                update({ speechRate: Math.min(1.8, Number((settings.speechRate + 0.15).toFixed(2))) });
                speak('Faster speech.');
              }}
            >
              🐇 Faster
            </button>
          </div>
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Transcript />
        <Panel title="What AETHRIX can do" subtitle="Four capabilities, one voice.">
          <ul className="space-y-2.5 text-sm text-aethrix-ice/80">
            {[
              ['Describe my surroundings', 'Street, pavement, vehicles, crossings, doors, stairs and obstacles — described, never certified.'],
              ['Read for me', 'Notices, textbooks, examination instructions, labels, receipts, menus and road signs.'],
              ['What am I holding', 'Identify an object, hear what it is used for, and have its label read aloud.'],
              ['Explain and study', 'Summaries, plain-language explanations and short comprehension checks.'],
            ].map(([title, body]) => (
              <li key={title} className="rounded-xl border border-aethrix-line/60 bg-aethrix-void/40 px-3 py-2.5">
                <p className="font-semibold text-aethrix-ice">{title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-aethrix-ice/60">{body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2">
            <Disclaimer>
              AETHRIX is an experimental environmental-awareness assistant. It cannot guarantee
              safe road crossing, does not detect every hazard, and does not replace your cane,
              guide dog, traffic signals or orientation and mobility training.
            </Disclaimer>
            <p className="text-xs leading-relaxed text-aethrix-ice/50">
              Keyboard shortcuts: Alt + Space to speak · Alt + D describe · Alt + R read ·
              Alt + O object · Alt + E explain · Alt + S stop.
              {capabilities && (
                <>
                  {' '}Active providers: {capabilities.providers.filter((p) => p.state !== 'unavailable').length} of{' '}
                  {capabilities.providers.length}.
                </>
              )}
            </p>
          </div>
        </Panel>
      </div>
    </div>
  );
}
