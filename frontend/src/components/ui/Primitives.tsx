/** Shared accessible primitives: panels, badges, evidence tags, meters, status. */
import React from 'react';

export function Panel({
  title, subtitle, actions, children, className = '', dense = false, id,
}: {
  title?: string; subtitle?: string; actions?: React.ReactNode;
  children: React.ReactNode; className?: string; dense?: boolean; id?: string;
}) {
  return (
    <section
      id={id}
      className={`ax-panel ${dense ? 'p-4' : 'p-5 sm:p-6'} ${className}`}
      aria-label={title}
    >
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-lg font-semibold tracking-tight text-aethrix-ice">{title}</h2>}
            {subtitle && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-aethrix-ice/65">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function EvidenceTag({ evidence }: { evidence?: string }) {
  const map: Record<string, { label: string; className: string; title: string }> = {
    measured: {
      label: 'measured', className: 'border-aethrix-mint/60 text-aethrix-mint bg-aethrix-mint/10',
      title: 'Computed from live inference in this session.',
    },
    estimated: {
      label: 'model-estimated', className: 'border-aethrix-amber/60 text-aethrix-amber bg-aethrix-amber/10',
      title: 'Model estimate, not a metric measurement.',
    },
    illustrative: {
      label: 'illustrative', className: 'border-aethrix-violet/60 text-aethrix-violet bg-aethrix-violet/10',
      title: 'Clearly-labelled demonstration data, not a live model output.',
    },
    unavailable: {
      label: 'unavailable', className: 'border-aethrix-rose/60 text-aethrix-rose bg-aethrix-rose/10',
      title: 'This capability is not connected in the current environment.',
    },
  };
  const item = map[evidence ?? 'unavailable'] ?? map.unavailable;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[0.65rem] uppercase tracking-[0.14em] ${item.className}`}
      title={item.title}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {item.label}
    </span>
  );
}

export function StateBadge({ state }: { state?: string }) {
  const map: Record<string, string> = {
    ready: 'border-aethrix-mint/50 text-aethrix-mint',
    demo: 'border-aethrix-violet/50 text-aethrix-violet',
    unavailable: 'border-aethrix-rose/50 text-aethrix-rose',
  };
  return (
    <span className={`inline-flex h-6 items-center rounded-full border px-2 font-mono text-[0.65rem] uppercase leading-none tracking-wider ${map[state ?? ''] ?? 'border-aethrix-line text-aethrix-ice/60'}`}>
      {state ?? 'unknown'}
    </span>
  );
}

export function Meter({
  value, label, max = 1, tone = 'cyan', suffix,
}: { value: number; label: string; max?: number; tone?: 'cyan' | 'mint' | 'amber' | 'rose'; suffix?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const toneClass = {
    cyan: 'from-aethrix-cyan to-aethrix-cyan/60',
    mint: 'from-aethrix-mint to-aethrix-mint/60',
    amber: 'from-aethrix-amber to-aethrix-amber/60',
    rose: 'from-aethrix-rose to-aethrix-rose/60',
  }[tone];
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-aethrix-ice/70">{label}</span>
        <span className="font-mono text-xs text-aethrix-ice/90">
          {typeof value === 'number' ? value.toFixed(value < 10 ? 2 : 1) : value}
          {suffix}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-aethrix-line/60" role="presentation">
        <div className={`h-full rounded-full bg-gradient-to-r ${toneClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Metric({
  label, value, hint, tone = 'ice',
}: { label: string; value: React.ReactNode; hint?: string; tone?: 'ice' | 'cyan' | 'mint' | 'amber' | 'rose' }) {
  const colour = {
    ice: 'text-aethrix-ice', cyan: 'text-aethrix-cyan', mint: 'text-aethrix-mint',
    amber: 'text-aethrix-amber', rose: 'text-aethrix-rose',
  }[tone];
  return (
    <div className="ax-panel-tight p-4">
      <p className="ax-label">{label}</p>
      <p className={`mt-1 font-mono text-2xl font-semibold ${colour}`}>{value}</p>
      {hint && <p className="mt-1 text-xs leading-snug text-aethrix-ice/55">{hint}</p>}
    </div>
  );
}

export function Disclaimer({ tone = 'warn', children }: { tone?: 'warn' | 'info' | 'danger'; children: React.ReactNode }) {
  const styles = {
    warn: 'border-aethrix-amber/40 bg-aethrix-amber/10 text-aethrix-amber',
    info: 'border-aethrix-cyan/40 bg-aethrix-cyan/10 text-aethrix-cyan',
    danger: 'border-aethrix-rose/50 bg-aethrix-rose/10 text-aethrix-rose',
  }[tone];
  return (
    <div role="note" className={`flex gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed ${styles}`}>
      <span aria-hidden="true" className="mt-0.5 font-mono text-xs">!</span>
      <div className="text-aethrix-ice/85">{children}</div>
    </div>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-3 animate-pulse rounded bg-aethrix-line/50"
          style={{ width: `${88 - i * 12}%` }}
        />
      ))}
    </div>
  );
}

export function Spinner({ label = 'Processing' }: { label?: string }) {
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-2 text-xs text-aethrix-ice/70">
      <span
        aria-hidden="true"
        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-aethrix-cyan/30 border-t-aethrix-cyan"
      />
      {label}
    </span>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-aethrix-line/70 px-5 py-10 text-center">
      <p className="font-medium text-aethrix-ice/85">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-aethrix-ice/55">{body}</p>
    </div>
  );
}
