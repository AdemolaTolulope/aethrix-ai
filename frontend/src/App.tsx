/**
 * AETHRIX application shell.
 *
 * Two environments share one codebase:
 *   • SIMPLE — voice-first, five large actions, no research controls. This is the
 *     product a blind user meets, and it is the default.
 *   • LAB — the technical laboratories for researchers, developers and judges.
 *
 * Mode is a user setting, announced on change, never hidden behind an icon.
 */
import React, { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';
import { api, type Capabilities } from '@/lib/api';
import { SimpleHome } from '@/pages/SimpleHome';
import { CommandCentre } from '@/pages/CommandCentre';
import { StreetWise } from '@/pages/StreetWise';
import { Spatia } from '@/pages/Spatia';
import { VisionCore } from '@/pages/VisionCore';
import { ReadX } from '@/pages/ReadX';
import { ObjectIQ } from '@/pages/ObjectIQ';
import { Auracog } from '@/pages/Auracog';
import { Lumen } from '@/pages/Lumen';
import { AccessibilitySettings } from '@/pages/AccessibilitySettings';
import { Evaluation } from '@/pages/Evaluation';
import { DemoRunner } from '@/pages/DemoRunner';
import { StateBadge } from '@/components/ui/Primitives';

const LAB_ROUTES = [
  { to: '/lab/command', label: 'Command Centre', code: '00' },
  { to: '/lab/streetwise', label: 'Streetwise', code: '01' },
  { to: '/lab/spatia', label: 'Spatia 3D', code: '03' },
  { to: '/lab/visioncore', label: 'VisionCore', code: '02' },
  { to: '/lab/readx', label: 'ReadX', code: '04' },
  { to: '/lab/objectiq', label: 'ObjectIQ', code: '05' },
  { to: '/lab/auracog', label: 'Auracog', code: '06' },
  { to: '/lab/lumen', label: 'Lumen', code: '07' },
  { to: '/lab/evaluation', label: 'Evaluation', code: '09' },
  { to: '/lab/settings', label: 'Settings', code: '—' },
];

export function App() {
  const { settings, update, speak, stop } = useAccessibility();
  const location = useLocation();
  const navigate = useNavigate();
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [engine, setEngine] = useState<'checking' | 'api' | 'offline' | 'error'>('checking');
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .capabilities()
      .then((data) => {
        if (cancelled) return;
        setCapabilities(data);
        const isOffline = data.environment === 'offline-demo';
        setEngine(isOffline ? 'offline' : 'api');
        setApiOnline(!isOffline);
      })
      .catch(() => {
        if (cancelled) return;
        setEngine('error');
        setApiOnline(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Announce every route change — a blind user must always know where they are.
  useEffect(() => {
    const path = location.pathname;
    const label =
      path === '/'
        ? 'Simple assistive mode'
        : path.startsWith('/demo')
        ? 'Guided demonstration'
        : LAB_ROUTES.find((r) => path.startsWith(r.to))?.label ?? 'AETHRIX';
    // Deferred so a page's own welcome/announcement is not cancelled by navigation.
    const timer = window.setTimeout(() => speak(`${label}.`), 1400);
    setNavOpen(false);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    document.title = 'AETHRIX · Beyond vision. Into independence.';
  }, []);

  const isSimple = settings.mode === 'simple';
  const visionProvider = capabilities?.providers.find((p) => p.kind === 'vision');

  return (
    <div className="min-h-screen">
      <a href="#main" className="ax-skip">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-aethrix-line/60 bg-aethrix-void/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-4 py-3 sm:px-6">
          <NavLink to="/" className="flex items-center gap-3" aria-label="AETHRIX home">
            <span
              aria-hidden="true"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-aethrix-cyan/50 bg-gradient-to-br from-aethrix-cyan/25 to-aethrix-mint/15 font-mono text-base font-black text-aethrix-cyan"
            >
              A
            </span>
            <span className="leading-tight">
              <span className="block font-display text-[1.05rem] font-black tracking-[0.22em] text-aethrix-ice">
                AETHRIX
              </span>
              <span className="hidden text-[0.62rem] uppercase tracking-[0.24em] text-aethrix-ice/45 sm:block">
                Beyond vision · into independence
              </span>
            </span>
          </NavLink>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span
              className="hidden items-center gap-2 self-center rounded-full border border-aethrix-line px-3 py-1.5 text-xs leading-none sm:flex"
              title={
                engine === 'offline'
                  ? 'No API reachable. AETHRIX is running its browser-side illustrative engine.'
                  : engine === 'error'
                  ? 'API unreachable and the local engine did not initialise.'
                  : 'Live FastAPI backend connected'
              }
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  engine === 'api' ? 'bg-aethrix-mint' : engine === 'offline' ? 'bg-aethrix-violet' : engine === 'error' ? 'bg-aethrix-rose' : 'bg-aethrix-amber animate-pulse'
                }`}
              />
              <span className="text-aethrix-ice/70">
                {engine === 'api' ? 'api live' : engine === 'offline' ? 'offline demo' : engine === 'error' ? 'no engine' : 'connecting'}
              </span>
            </span>
            <span className="hidden sm:inline-flex">
              <StateBadge state={visionProvider?.state} />
            </span>
            <button
              type="button"
              className="ax-btn min-h-[44px] px-3 py-2 text-sm"
              onClick={() => {
                const next = isSimple ? 'lab' : 'simple';
                update({ mode: next });
                speak(next === 'lab' ? 'Research laboratories opened.' : 'Simple assistive mode.');
                if (next === 'simple') navigate('/');
              }}
              aria-label={isSimple ? 'Switch to research laboratory mode' : 'Switch to simple assistive mode'}
            >
              {isSimple ? 'Research labs' : 'Simple mode'}
            </button>
            <button
              type="button"
              className="rounded-lg border border-aethrix-line px-3 py-2 text-sm font-semibold lg:hidden"
              aria-expanded={navOpen}
              aria-controls="primary-navigation"
              onClick={() => setNavOpen((v) => !v)}
            >
              Menu
            </button>
          </div>
        </div>
      </header>

      {!isSimple && (
        <nav
          id="primary-navigation"
          aria-label="Laboratory navigation"
          className={`${navOpen ? 'block' : 'hidden'} border-b border-aethrix-line/60 bg-aethrix-panel/70 lg:block`}
        >
          <div className="mx-auto flex max-w-[1500px] flex-wrap gap-1 px-3 py-2 sm:px-5">
            {LAB_ROUTES.map((route) => (
              <NavLink
                key={route.to}
                to={route.to}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg px-3 py-2 text-[0.82rem] font-medium transition ${
                    isActive
                      ? 'bg-aethrix-cyan/15 text-aethrix-cyan'
                      : 'text-aethrix-ice/65 hover:bg-aethrix-panelHi/60 hover:text-aethrix-ice'
                  }`
                }
              >
                <span aria-hidden="true" className="font-mono text-[0.6rem] text-aethrix-ice/35">
                  {route.code}
                </span>
                {route.label}
              </NavLink>
            ))}
            <NavLink
              to="/demo"
              className={({ isActive }) =>
                `ml-auto flex items-center gap-2 rounded-lg border px-3 py-2 text-[0.82rem] font-semibold transition ${
                  isActive
                    ? 'border-aethrix-mint bg-aethrix-mint/15 text-aethrix-mint'
                    : 'border-aethrix-mint/40 text-aethrix-mint hover:bg-aethrix-mint/10'
                }`
              }
            >
              ▶ Guided demo
            </NavLink>
          </div>
        </nav>
      )}

      <main id="main" className="mx-auto max-w-[1500px] px-3 py-5 sm:px-6 sm:py-7">
        <Routes>
          <Route path="/" element={<SimpleHome capabilities={capabilities} />} />
          <Route path="/demo" element={<DemoRunner onNavigate={(path) => navigate(path)} />} />
          <Route path="/lab/command" element={<CommandCentre capabilities={capabilities} apiOnline={apiOnline} />} />
          <Route path="/lab/streetwise" element={<StreetWise />} />
          <Route path="/lab/spatia" element={<Spatia />} />
          <Route path="/lab/visioncore" element={<VisionCore />} />
          <Route path="/lab/readx" element={<ReadX />} />
          <Route path="/lab/objectiq" element={<ObjectIQ />} />
          <Route path="/lab/auracog" element={<Auracog />} />
          <Route path="/lab/lumen" element={<Lumen />} />
          <Route path="/lab/evaluation" element={<Evaluation />} />
          <Route path="/lab/settings" element={<AccessibilitySettings />} />
          <Route path="/settings" element={<AccessibilitySettings simple />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="mt-10 border-t border-aethrix-line/60 bg-aethrix-void/70">
        <div className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <p className="font-display text-sm font-black tracking-[0.2em] text-aethrix-ice">AETHRIX</p>
              <p className="mt-1 text-xs leading-relaxed text-aethrix-ice/55">
                Assistive Environmental &amp; Tactile-Haptic Reasoning Intelligence eXperience.
                Built for the Data Science Nigeria AI for Visually Impaired Hackathon 2026.
              </p>
            </div>
            <div className="text-xs leading-relaxed text-aethrix-ice/55">
              <p className="font-semibold text-aethrix-ice/80">Safety position</p>
              <p className="mt-1">
                AETHRIX is an experimental environmental-awareness assistant. It does not
                guarantee safe road crossing and does not replace white canes, guide dogs,
                traffic signals, orientation and mobility specialists or established practice.
              </p>
            </div>
            <div className="text-xs leading-relaxed text-aethrix-ice/55">
              <p className="font-semibold text-aethrix-ice/80">Privacy</p>
              <p className="mt-1">
                Images are processed in memory and never stored. Camera and microphone require
                explicit permission. Sessions can be deleted at any time.
              </p>
              <p className="mt-2 font-mono text-[0.65rem] text-aethrix-ice/40">
                safety policy {capabilities?.safety_policy_version ?? '2026.1'} · Lagos, Nigeria
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
