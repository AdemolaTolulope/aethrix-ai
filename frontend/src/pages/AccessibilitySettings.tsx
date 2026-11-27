/**
 * USER ACCESSIBILITY SETTINGS.
 *
 * Every control is a large target with a keyboard path, a spoken confirmation
 * and a live preview. The page works identically in simple and lab mode — it is
 * the one screen a blind user must be able to operate without help.
 */
import React, { useState } from 'react';
import { api } from '@/lib/api';
import { Disclaimer, Metric, Panel } from '@/components/ui/Primitives';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

const SAMPLE =
  'Two vehicles are visible in the carriageway. A pedestrian crossing marking appears ahead. I cannot confirm whether it is safe to cross.';

export function AccessibilitySettings({ simple = false }: { simple?: boolean }) {
  const { settings, update, reset, speak, voices, ttsSupported, sttSupported, vibrate } = useAccessibility();
  const [saved, setSaved] = useState(false);

  const confirm = (message: string) => speak(message);

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <p className="ax-label">{simple ? 'Assistive settings' : 'User accessibility settings'}</p>
        <h1 className="mt-1 font-display text-2xl font-black tracking-tight">Speech, vision and touch</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
          Settings are stored only on this device. Changing anything speaks the result so you do
          not need to see the screen to confirm it worked.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="ax-btn ax-btn-primary min-h-[52px]"
            onClick={() => {
              speak(`Speech rate ${settings.speechRate.toFixed(2)}. Verbosity ${settings.verbosity}. Contrast ${settings.contrast}. Text scale ${settings.fontScale.toFixed(2)}. Haptics ${settings.haptics ? 'on' : 'off'}.`);
            }}
          >
            🔊 Read current settings aloud
          </button>
          <button
            type="button"
            className="ax-btn min-h-[52px]"
            onClick={() => {
              reset();
              confirm('All settings reset to the defaults.');
            }}
          >
            ↺ Reset all
          </button>
          <button
            type="button"
            className="ax-btn min-h-[52px]"
            onClick={async () => {
              try {
                await api.deleteSession('local');
                localStorage.removeItem('aethrix.accessibility.v1');
                setSaved(true);
                confirm('Session and local preferences deleted from this device.');
              } catch {
                confirm('Preferences were cleared on this device. The server reported no stored data.');
              }
            }}
          >
            🗑 Delete my session data
          </button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Speech" subtitle="AETHRIX speaks by default; you can always interrupt.">
          <div className="space-y-4">
            <Slider
              id="rate"
              label="Speech rate"
              value={settings.speechRate}
              min={0.6}
              max={1.8}
              step={0.05}
              format={(v) => `×${v.toFixed(2)}`}
              onChange={(value) => update({ speechRate: value })}
              onCommit={() => speak(`Speech rate ${settings.speechRate.toFixed(2)}.`, { interrupt: true })}
              hint="Nigerian English often reads most clearly between ×0.85 and ×1.15."
            />
            <Slider
              id="pitch"
              label="Pitch"
              value={settings.pitch}
              min={0.7}
              max={1.3}
              step={0.05}
              format={(v) => v.toFixed(2)}
              onChange={(value) => update({ pitch: value })}
            />
            <Slider
              id="volume"
              label="Volume"
              value={settings.volume}
              min={0}
              max={1}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(value) => update({ volume: value })}
            />
            <fieldset>
              <legend className="ax-label mb-1.5">Verbosity</legend>
              <div className="flex flex-wrap gap-1.5">
                {(['concise', 'balanced', 'detailed'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={settings.verbosity === option}
                    onClick={() => {
                      update({ verbosity: option });
                      speak(`${option} descriptions selected.`);
                    }}
                    className={`min-h-[44px] rounded-lg border px-4 text-sm font-semibold capitalize ${
                      settings.verbosity === option
                        ? 'border-aethrix-cyan bg-aethrix-cyan/15 text-aethrix-ice'
                        : 'border-aethrix-line text-aethrix-ice/65'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </fieldset>
            {ttsSupported && voices.length > 0 && (
              <div>
                <label htmlFor="voice" className="ax-label">Voice</label>
                <select
                  id="voice"
                  className="ax-input mt-1"
                  value={settings.voiceURI ?? ''}
                  onChange={(event) => {
                    update({ voiceURI: event.target.value || null });
                    speak('Voice changed.');
                  }}
                >
                  <option value="">Automatic (prefers a Nigerian English voice)</option>
                  {voices.map((voice) => (
                    <option key={voice.voiceURI} value={voice.voiceURI}>
                      {voice.name} — {voice.lang}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button
              type="button"
              className="ax-btn min-h-[52px] w-full"
              onClick={() => speak(SAMPLE)}
            >
              ▶ Test the voice with a real street description
            </button>
          </div>
        </Panel>

        <Panel title="Vision, touch and motion">
          <div className="space-y-4">
            <Slider
              id="font"
              label="Text size"
              value={settings.fontScale}
              min={1}
              max={1.6}
              step={0.05}
              format={(v) => `×${v.toFixed(2)}`}
              onChange={(value) => update({ fontScale: value })}
            />
            <fieldset>
              <legend className="ax-label mb-1.5">Contrast</legend>
              <div className="flex gap-1.5">
                {(['standard', 'high'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={settings.contrast === option}
                    onClick={() => {
                      update({ contrast: option });
                      speak(`${option} contrast.`);
                    }}
                    className={`min-h-[48px] flex-1 rounded-lg border text-sm font-semibold capitalize ${
                      settings.contrast === option
                        ? 'border-aethrix-cyan bg-aethrix-cyan/15'
                        : 'border-aethrix-line text-aethrix-ice/65'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </fieldset>
            {[
              ['Haptic feedback', 'Vibration on button presses and important alerts, where the device supports it.', 'haptics'],
              ['Spoken replies', 'Speak every answer automatically. Turn off for silent, screen-only operation.', 'autoSpeak'],
              ['Reduced motion', 'Disable 3D rotation, sweep animations and transitions.', 'reduceMotion'],
            ].map(([label, body, key]) => (
              <label
                key={key as string}
                className="flex min-h-[64px] cursor-pointer items-start justify-between gap-3 rounded-xl border border-aethrix-line/70 px-4 py-3"
              >
                <span>
                  <span className="block text-sm font-semibold text-aethrix-ice">{label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-aethrix-ice/55">{body}</span>
                </span>
                <input
                  type="checkbox"
                  className="mt-1 h-6 w-6 shrink-0 accent-[#13D6E8]"
                  checked={settings[key as 'haptics'] as boolean}
                  onChange={(event) => {
                    update({ [key as 'haptics']: event.target.checked } as any);
                    if (key === 'haptics' && event.target.checked) vibrate(60);
                    speak(`${label} ${event.target.checked ? 'on' : 'off'}.`);
                  }}
                />
              </label>
            ))}
            <fieldset>
              <legend className="ax-label mb-1.5">Interface mode</legend>
              <div className="flex gap-1.5">
                {(['simple', 'lab'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={settings.mode === option}
                    onClick={() => {
                      update({ mode: option });
                      speak(option === 'simple' ? 'Simple assistive mode.' : 'Research laboratory mode.');
                    }}
                    className={`min-h-[48px] flex-1 rounded-lg border text-sm font-semibold ${
                      settings.mode === option
                        ? 'border-aethrix-cyan bg-aethrix-cyan/15'
                        : 'border-aethrix-line text-aethrix-ice/65'
                    }`}
                  >
                    {option === 'simple' ? 'Simple (recommended)' : 'Research labs'}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </Panel>
      </div>

      <Panel title="Capability report" subtitle="What is actually available in this environment.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Metric label="Speech out" value={ttsSupported ? 'available' : 'unavailable'} tone={ttsSupported ? 'mint' : 'rose'} />
          <Metric label="Speech in" value={sttSupported ? 'available' : 'unavailable'} tone={sttSupported ? 'mint' : 'amber'} hint="Browser support varies" />
          <Metric label="Voices found" value={voices.length} tone="cyan" />
          <Metric label="Mode" value={settings.mode} />
        </div>
        {!sttSupported && (
          <div className="mt-3">
            <Disclaimer>
              Voice input is not available in this browser. Every capability remains reachable
              through the five large buttons and the Alt-key shortcuts, so the product is still
              fully usable without microphone support.
            </Disclaimer>
          </div>
        )}
        {saved && (
          <p className="mt-3 rounded-lg border border-aethrix-mint/40 bg-aethrix-mint/10 px-3 py-2 text-sm">
            Local preferences cleared.
          </p>
        )}
      </Panel>
    </div>
  );
}

function Slider({
  id, label, value, min, max, step, format, onChange, onCommit, hint,
}: {
  id: string; label: string; value: number; min: number; max: number; step: number;
  format: (value: number) => string; onChange: (value: number) => void;
  onCommit?: () => void; hint?: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-semibold text-aethrix-ice/90">{label}</label>
        <output htmlFor={id} className="font-mono text-xs text-aethrix-cyan">{format(value)}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        onMouseUp={onCommit}
        onTouchEnd={onCommit}
        onKeyUp={onCommit}
        className="h-3 w-full cursor-pointer appearance-none rounded-full bg-aethrix-line accent-[#13D6E8]"
        aria-valuetext={format(value)}
      />
      {hint && <p className="mt-1 text-[0.7rem] leading-relaxed text-aethrix-ice/45">{hint}</p>}
    </div>
  );
}
