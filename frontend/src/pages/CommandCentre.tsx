/**
 * AETHRIX COMMAND CENTRE.
 *
 * The overview environment: system status, the seven intelligence systems, the
 * safety posture, and a live demonstration launcher. Judges land here; a blind
 * user never needs to.
 */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type Capabilities, type EvaluationReport } from '@/lib/api';
import {
  Disclaimer, EvidenceTag, Metric, Panel, Skeleton, StateBadge,
} from '@/components/ui/Primitives';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

const SYSTEMS = [
  { code: '01', name: 'STREETWISE', role: 'Spatial environmental intelligence', to: '/lab/streetwise',
    detail: 'Camera perception, priority-ordered spoken reports, scene graphs, explicit uncertainty.' },
  { code: '02', name: 'VISIONCORE', role: 'Advanced computer vision', to: '/lab/visioncore',
    detail: 'Detection, segmentation, classification and relation extraction behind a swap-in provider.' },
  { code: '03', name: 'SPATIA', role: '3D spatial intelligence', to: '/lab/spatia',
    detail: 'Five linked representations, from raw frame to navigable authored 3D world.' },
  { code: '04', name: 'READX', role: 'Document and text intelligence', to: '/lab/readx',
    detail: 'OCR, reading-order reconstruction, summarisation and grounded question answering.' },
  { code: '05', name: 'OBJECTIQ', role: 'Object and product intelligence', to: '/lab/objectiq',
    detail: 'Conversational identification with explicit, principled refusals.' },
  { code: '06', name: 'AURACOG', role: 'Multimodal reasoning engine', to: '/lab/auracog',
    detail: 'Intent routing, pipeline selection, confidence-aware generation, safety gating.' },
  { code: '07', name: 'LUMEN', role: 'Accessibility and learning', to: '/lab/lumen',
    detail: 'Spoken study material, layered explanations, comprehension checks, profiles.' },
];

export function CommandCentre({
  capabilities, apiOnline,
}: { capabilities: Capabilities | null; apiOnline: boolean | null }) {
  const { speak } = useAccessibility();
  const [health, setHealth] = useState<any>(null);
  const [suite, setSuite] = useState<EvaluationReport | null>(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
    api.evaluation().then(setSuite).catch(() => setSuite(null));
  }, []);

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg relative overflow-hidden p-6">
        <div className="pointer-events-none absolute inset-0 opacity-60">
          <div className="absolute -left-24 top-0 h-64 w-64 rounded-full bg-aethrix-cyan/10 blur-3xl" />
          <div className="absolute -right-16 bottom-0 h-64 w-64 rounded-full bg-aethrix-mint/10 blur-3xl" />
        </div>
        <div className="relative">
          <p className="ax-label">Project AETHRIX · Command Centre</p>
          <h1 className="mt-2 font-display text-3xl font-black leading-tight tracking-tight sm:text-[2.6rem]">
            BEYOND VISION.<br />
            <span className="bg-gradient-to-r from-aethrix-cyan to-aethrix-mint bg-clip-text text-transparent">
              INTO INDEPENDENCE.
            </span>
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
            An advanced multimodal AI, spatial intelligence and human-centred assistive technology
            ecosystem for blind and low-vision people. Seven intelligence systems, one voice-first
            interface, and a safety policy that constrains every sentence it speaks.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/demo" className="ax-btn ax-btn-primary min-h-[52px]">▶ Run guided demonstration</Link>
            <Link to="/" className="ax-btn min-h-[52px]">🎙 Simple assistive mode</Link>
            <button
              type="button"
              className="ax-btn min-h-[52px]"
              onClick={() =>
                speak(
                  'AETHRIX command centre. Seven intelligence systems: Streetwise, Visioncore, Spatia, ReadX, ObjectIQ, Auracog and Lumen. Press the guided demonstration button to begin.',
                )
              }
            >
              🔊 Speak this page
            </button>
          </div>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="API" value={apiOnline === null ? '…' : apiOnline ? 'online' : 'offline'} tone={apiOnline ? 'mint' : 'rose'}
                hint={health ? `v${health.version} · up ${Math.round(health.uptime_seconds)}s` : 'health check pending'} />
        <Metric label="Providers ready" value={capabilities ? `${capabilities.providers.filter((p) => p.state === 'ready').length}/${capabilities.providers.length}` : '…'}
                tone="cyan" hint="Disconnected providers are reported, never simulated" />
        <Metric label="Safety policy" value={capabilities?.safety_policy_version ?? '…'} hint="Constrains every generated sentence" />
        <Metric label="Detection F1 (fixture)" value={suite ? suite.detection.f1.toFixed(3) : '…'} tone="amber"
                hint="Illustrative fixture — see Evaluation" />
      </div>

      <Panel
        title="Seven intelligence systems"
        subtitle="Each system is independently replaceable and independently evaluable."
        actions={<EvidenceTag evidence="measured" />}
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {SYSTEMS.map((system) => (
            <Link
              key={system.code}
              to={system.to}
              className="group rounded-xl border border-aethrix-line/70 bg-aethrix-void/40 p-4 transition hover:border-aethrix-cyan/60 hover:bg-aethrix-panelHi/60"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[0.62rem] tracking-[0.3em] text-aethrix-cyan/70">{system.code}</span>
                <span aria-hidden="true" className="text-aethrix-ice/25 transition group-hover:text-aethrix-cyan">→</span>
              </div>
              <p className="mt-1 font-display text-base font-black tracking-[0.12em] text-aethrix-ice">{system.name}</p>
              <p className="text-[0.7rem] uppercase tracking-[0.14em] text-aethrix-mint/80">{system.role}</p>
              <p className="mt-2 text-xs leading-relaxed text-aethrix-ice/60">{system.detail}</p>
            </Link>
          ))}
          <Link
            to="/lab/evaluation"
            className="rounded-xl border border-dashed border-aethrix-amber/40 bg-aethrix-amber/5 p-4 transition hover:border-aethrix-amber"
          >
            <span className="font-mono text-[0.62rem] tracking-[0.3em] text-aethrix-amber/70">09</span>
            <p className="mt-1 font-display text-base font-black tracking-[0.12em]">EVALUATION</p>
            <p className="text-[0.7rem] uppercase tracking-[0.14em] text-aethrix-amber/80">Honest measurement</p>
            <p className="mt-2 text-xs leading-relaxed text-aethrix-ice/60">
              Computed metrics, a synthetic fixture, and an explicit list of what has not been measured yet.
            </p>
          </Link>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <Panel title="Provider inventory" subtitle="Reported by the running API — no capability is assumed.">
          {!capabilities && <Skeleton rows={5} />}
          {capabilities && (
            <ul className="space-y-1.5">
              {capabilities.providers.map((provider) => (
                <li key={provider.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-aethrix-line/60 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-xs text-aethrix-cyan">{provider.name}</span>
                    <span className="block truncate text-[0.7rem] text-aethrix-ice/50">{provider.detail}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {provider.model && <span className="hidden font-mono text-[0.65rem] text-aethrix-ice/40 sm:inline">{provider.model}</span>}
                    <StateBadge state={provider.state} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Safety posture" subtitle="Hard constraints, enforced in code.">
          <ul className="space-y-1.5 text-xs leading-relaxed text-aethrix-ice/75">
            {[
              'Never states that a crossing is safe.',
              'Never fabricates vehicle speed, distance or direction.',
              'Never claims every hazard was detected.',
              'Always appends an explicit limitation statement to street descriptions.',
              'Never identifies medication, dosage, authenticity or food safety.',
              'Labels every illustrative artefact as illustrative.',
            ].map((line) => (
              <li key={line} className="flex gap-2">
                <span aria-hidden="true" className="text-aethrix-mint">✓</span>
                {line}
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <Disclaimer>
              AETHRIX is an experimental environmental-awareness assistant, not a certified
              navigation device. It does not replace white canes, guide dogs, traffic signals or
              orientation and mobility training.
            </Disclaimer>
          </div>
        </Panel>
      </div>

      <Panel title="Hackathon deliverable map" subtitle="Where each brief requirement is implemented.">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Voice-first accessibility', 'Simple mode — welcome, five controls, Alt shortcuts, live region.', '/'],
            ['Streetwise safety layer', 'backend/app/core/safety.py + /lab/streetwise audit trail.', '/lab/streetwise'],
            ['3D spatial lab', 'Three.js urban world + five scene representations.', '/lab/spatia'],
            ['Document intelligence', 'Preprocess → OCR → reading order → summary → speech.', '/lab/readx'],
            ['Multimodal routing', 'Interpretable intent router with pipeline display.', '/lab/auracog'],
            ['Evaluation framework', 'Computed metrics + explicit not-yet-measured list.', '/lab/evaluation'],
            ['Privacy and consent', 'In-memory processing, permission gating, session deletion.', '/lab/settings'],
            ['Six demo scenarios', 'Guided runner with spoken narration.', '/demo'],
          ].map(([title, body, to]) => (
            <Link key={title} to={to} className="rounded-lg border border-aethrix-line/60 px-3 py-2 transition hover:border-aethrix-cyan/60">
              <p className="text-xs font-semibold text-aethrix-ice/90">{title}</p>
              <p className="mt-0.5 text-[0.7rem] leading-relaxed text-aethrix-ice/55">{body}</p>
            </Link>
          ))}
        </div>
      </Panel>
    </div>
  );
}
