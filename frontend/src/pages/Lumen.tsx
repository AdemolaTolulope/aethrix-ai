/**
 * SYSTEM 07 — LUMEN ACCESSIBILITY CENTRE.
 *
 * Spoken learning, comprehension checks and accessibility profiles. The profile
 * cards are functional, not decorative: choosing one applies the settings that a
 * blind power user, a low-vision user or a first-time learner actually needs.
 */
import React, { useState } from 'react';
import { api, type DocumentUnderstanding } from '@/lib/api';
import { useLabCapture } from '@/lib/useLabCapture';
import { CameraStage } from '@/components/voice/CameraStage';
import {
  Disclaimer, EmptyState, Metric, Panel, Skeleton,
} from '@/components/ui/Primitives';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

const PROFILES = [
  { id: 'default', label: 'Balanced', body: 'Standard contrast, natural speech rate.' },
  { id: 'blind_power_user', label: 'Blind power user', body: 'Fast speech, concise answers, reduced motion.' },
  { id: 'low_vision', label: 'Low vision', body: 'High contrast, 1.35× text, concise answers.' },
  { id: 'first_time_learner', label: 'First-time learner', body: 'Slower speech, detailed answers, larger text.' },
  { id: 'low_bandwidth', label: 'Low bandwidth', body: 'Concise output, reduced motion, no haptics.' },
];

interface Explanation {
  level: string;
  spoken: string;
  key_terms: string[];
  comprehension_check: { question: string; answer_hint: string }[];
  evidence: string;
  word_count: number;
  estimated_study_minutes: number;
}

export function Lumen() {
  const { speak, update, settings } = useAccessibility();
  const [level, setLevel] = useState('secondary');
  const [activeProfile, setActiveProfile] = useState('default');
  const capture = useLabCapture<Explanation>((image) => api.explain(image, level));

  const applyProfile = async (id: string) => {
    setActiveProfile(id);
    try {
      const profile = await api.learnProfile(id);
      update({
        speechRate: profile.speech_rate,
        verbosity: profile.verbosity as any,
        contrast: profile.contrast as any,
        fontScale: profile.font_scale,
        reduceMotion: profile.reduce_motion,
        haptics: profile.haptics,
      });
      speak(`${id.replace(/_/g, ' ')} profile applied. Speech rate ${profile.speech_rate}.`);
    } catch {
      speak('The profile service did not respond.');
    }
  };

  const result = capture.result;

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <p className="ax-label">System 07 · Personal accessibility and learning</p>
        <h1 className="mt-1 font-display text-2xl font-black tracking-tight">LUMEN Accessibility Centre</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
          Spoken study material, layered explanations, comprehension checks and per-user
          accessibility profiles. Everything is generated from text the learner supplied.
        </p>
      </header>

      <Panel title="Accessibility profiles" subtitle="One tap applies speech rate, contrast, text scale, motion and haptic preferences together.">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {PROFILES.map((profile) => (
            <button
              key={profile.id}
              type="button"
              onClick={() => applyProfile(profile.id)}
              aria-pressed={activeProfile === profile.id}
              className={`rounded-xl border p-3 text-left transition ${
                activeProfile === profile.id
                  ? 'border-aethrix-cyan bg-aethrix-cyan/12'
                  : 'border-aethrix-line hover:border-aethrix-cyan/50'
              }`}
            >
              <p className="text-sm font-semibold text-aethrix-ice">{profile.label}</p>
              <p className="mt-1 text-[0.7rem] leading-snug text-aethrix-ice/55">{profile.body}</p>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-aethrix-ice/50">
          Current: speech ×{settings.speechRate.toFixed(2)} · verbosity {settings.verbosity} ·
          contrast {settings.contrast} · text ×{settings.fontScale.toFixed(2)}
        </p>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
        <Panel title="Study material" subtitle="Photograph a page; LUMEN explains it at the level you choose.">
          <CameraStage onCapture={capture.onCapture} busy={capture.loading} />
          <div className="mt-3">
            <p className="ax-label mb-1.5">Explanation level</p>
            <div className="flex flex-wrap gap-1.5">
              {['primary', 'secondary', 'tertiary', 'professional'].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setLevel(option)}
                  aria-pressed={level === option}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize ${
                    level === option
                      ? 'border-aethrix-cyan bg-aethrix-cyan/15'
                      : 'border-aethrix-line text-aethrix-ice/65'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title="Spoken explanation and comprehension check">
          {capture.loading && <Skeleton rows={5} />}
          {!capture.loading && !result && (
            <EmptyState title="No material captured" body="Capture a page and LUMEN will explain it, then check your understanding." />
          )}
          {result && (
            <div className="space-y-3">
              <blockquote className="rounded-xl border-l-2 border-aethrix-mint bg-aethrix-void/50 px-4 py-3 text-[0.98rem] leading-relaxed">
                {result.spoken}
              </blockquote>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className="ax-btn min-h-[44px] px-3 text-xs" onClick={() => speak(result.spoken)}>
                  ↻ Repeat explanation
                </button>
                <button
                  type="button"
                  className="ax-btn min-h-[44px] px-3 text-xs"
                  onClick={() => {
                    const slower = Math.max(0.6, Number((settings.speechRate - 0.15).toFixed(2)));
                    update({ speechRate: slower });
                    speak('Slower.');
                  }}
                >
                  🐢 Slower
                </button>
                <button
                  type="button"
                  className="ax-btn min-h-[44px] px-3 text-xs"
                  onClick={() => {
                    const faster = Math.min(1.8, Number((settings.speechRate + 0.15).toFixed(2)));
                    update({ speechRate: faster });
                    speak('Faster.');
                  }}
                >
                  🐇 Faster
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Metric label="Words" value={result.word_count} tone="cyan" />
                <Metric label="Study time" value={`${result.estimated_study_minutes}m`} tone="mint" />
                <Metric label="Level" value={<span className="text-xs capitalize">{result.level}</span>} />
              </div>
              {result.key_terms.length > 0 && (
                <div>
                  <p className="ax-label mb-1">Key terms</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.key_terms.map((term) => (
                      <span key={term} className="ax-chip">{term}</span>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="ax-label mb-1.5">Comprehension check</p>
                <ol className="space-y-2">
                  {result.comprehension_check.map((item, index) => (
                    <li key={item.question} className="rounded-xl border border-aethrix-line/70 bg-aethrix-void/40 p-3">
                      <p className="text-sm text-aethrix-ice">{index + 1}. {item.question}</p>
                      <details className="mt-1">
                        <summary className="cursor-pointer text-xs text-aethrix-cyan">Hear the model answer</summary>
                        <p className="mt-1 text-xs text-aethrix-ice/65">{item.answer_hint}</p>
                        <button
                          type="button"
                          className="mt-1 text-xs font-semibold text-aethrix-mint underline"
                          onClick={() => speak(item.answer_hint)}
                        >
                          Speak the answer
                        </button>
                      </details>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Deployment reality" subtitle="Designed for the conditions the pilot will actually meet.">
        <div className="grid gap-3 md:grid-cols-3">
          {[
            ['Low-end Android', 'Browser speech recognition and synthesis run on-device. Images are downscaled to 1024px before upload — typically 90% smaller.'],
            ['Unreliable connectivity', 'Every capability has a deterministic local fallback; the UI states which provider answered.'],
            ['Metered data', 'Client-side compression, gzip responses and no polling. A description turn is a single request.'],
          ].map(([title, body]) => (
            <div key={title} className="ax-panel-tight p-4">
              <p className="text-sm font-semibold text-aethrix-ice">{title}</p>
              <p className="mt-1 text-xs leading-relaxed text-aethrix-ice/60">{body}</p>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <Disclaimer tone="info">
            Field performance on real Nigerian networks and devices has not yet been measured.
            The evaluation harness is ready; the pilot study is the next milestone.
          </Disclaimer>
        </div>
      </Panel>
    </div>
  );
}
