import type { ReactNode } from 'react';

/** 12-point sparkline (last points of the series). Decorative — the tile states the number. */
export function Sparkline({ values }: { values: number[] }) {
  const pts = values.slice(-12);
  if (pts.length < 2) return null;
  const W = 96;
  const H = 28;
  const max = Math.max(...pts, 1);
  const x = (i: number) => (i / (pts.length - 1)) * (W - 4) + 2;
  const y = (v: number) => H - 3 - (v / max) * (H - 6);
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden className="hidden h-7 w-24 shrink-0 sm:block">
      <path d={`${d} L${x(pts.length - 1)},${H} L2,${H} Z`} fill="var(--color-interactive)" opacity="0.1" />
      <path d={d} fill="none" stroke="var(--color-interactive)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1]!)} r="2.5" fill="var(--color-interactive)" />
    </svg>
  );
}

/** Delta chip: arrow + % in text colour; the arrow carries direction, not colour alone. */
export function Delta({ pct, vs }: { pct: number | null; vs: string }) {
  if (pct === null) return <span className="text-xs text-[var(--color-text-muted)]">{vs}</span>;
  const up = pct > 0;
  const flat = pct === 0;
  const color = flat ? 'var(--color-text-muted)' : up ? 'var(--color-success)' : 'var(--color-error)';
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className="whitespace-nowrap font-semibold tabular-nums" style={{ color }} dir="ltr">
        {flat ? '→' : up ? '↑' : '↓'} {Math.abs(pct)}%
      </span>
      <span className="hidden text-[var(--color-text-muted)] sm:inline">{vs}</span>
    </span>
  );
}

export function KpiTile({
  label,
  value,
  sub,
  spark,
  href,
  icon,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  spark?: number[] | undefined;
  href?: string;
  icon: ReactNode;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)] sm:text-xs">{label}</span>
        <span aria-hidden className="grid size-8 place-items-center rounded-[var(--radius-md)] bg-[var(--color-bg-muted)] text-[var(--color-interactive)]">{icon}</span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <span className="text-2xl font-semibold tabular-nums leading-none sm:text-3xl text-[var(--color-text-primary)]" style={{ fontFamily: 'var(--font-heading)' }}>{value}</span>
        {spark && <Sparkline values={spark} />}
      </div>
      {sub && <div className="mt-2 min-h-4">{sub}</div>}
    </>
  );
  const cls = 'block rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-[var(--spacing-md)] shadow-[var(--shadow-sm)] no-underline';
  return href ? (
    <a href={href} className={`${cls} transition-colors hover:border-[var(--color-interactive)]`}>{body}</a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Labelled progress meter with the count shown as text. */
export function Meter({ label, done, total, href }: { label: string; done: number; total: number; href?: string | undefined }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  const tone = pct >= 90 ? 'var(--color-success)' : pct >= 60 ? 'var(--color-interactive)' : 'var(--color-warning)';
  const name = href ? <a href={href} className="text-[var(--color-text-primary)] underline-offset-2 hover:underline">{label}</a> : label;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-[var(--color-text-primary)]">{name}</span>
        <span className="shrink-0 tabular-nums text-[var(--color-text-secondary)]" dir="ltr">
          {done}/{total} · <span className="font-semibold text-[var(--color-text-primary)]">{pct}%</span>
        </span>
      </div>
      <div className="mt-1.5 h-2 rounded-full bg-[var(--color-bg-muted)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: tone, minWidth: pct ? 4 : 0 }} />
      </div>
    </div>
  );
}

/** Circular score (0–100) for overall content completeness. */
export function ScoreRing({ score, label }: { score: number; label: string }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const tone = score >= 90 ? 'var(--color-success)' : score >= 60 ? 'var(--color-interactive)' : 'var(--color-warning)';
  return (
    <div className="relative size-24 shrink-0" role="img" aria-label={`${label}: ${score}%`}>
      <svg viewBox="0 0 80 80" className="size-24 -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--color-bg-muted)" strokeWidth="7" />
        <circle cx="40" cy="40" r={r} fill="none" stroke={tone} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-xl font-semibold tabular-nums text-[var(--color-text-primary)]" dir="ltr">{score}%</div>
    </div>
  );
}

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const Icon = {
  tap: <svg viewBox="0 0 24 24" className="size-4" {...P}><path d="M9 11V5a2 2 0 1 1 4 0v6" /><path d="M13 9.5a2 2 0 1 1 4 0V12" /><path d="M17 11a2 2 0 1 1 4 0v3a7 7 0 0 1-7 7h-1.5a6 6 0 0 1-4.6-2.2L4.6 15.6a1.8 1.8 0 0 1 2.7-2.3L9 15" /></svg>,
  store: <svg viewBox="0 0 24 24" className="size-4" {...P}><path d="M3 9l1.5-5h15L21 9" /><path d="M4 9v11h16V9" /><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" /><path d="M10 20v-5h4v5" /></svg>,
  cup: <svg viewBox="0 0 24 24" className="size-4" {...P}><path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" /><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17" /><path d="M8 3v2M12 3v2" /></svg>,
  tag: <svg viewBox="0 0 24 24" className="size-4" {...P}><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>,
  plus: <svg viewBox="0 0 24 24" className="size-4" {...P}><path d="M12 5v14M5 12h14" /></svg>,
  qr: <svg viewBox="0 0 24 24" className="size-4" {...P}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3M21 14v.01M17 21h4v-4M14 18v3" /></svg>,
  chart: <svg viewBox="0 0 24 24" className="size-4" {...P}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  ext: <svg viewBox="0 0 24 24" className="size-4" {...P}><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>,
  grid: <svg viewBox="0 0 24 24" className="size-4" {...P}><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>,
  clock: <svg viewBox="0 0 24 24" className="size-4" {...P}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  gear: <svg viewBox="0 0 24 24" className="size-4" {...P}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  upload: <svg viewBox="0 0 24 24" className="size-4" {...P}><path d="M12 15V3M7 8l5-5 5 5" /><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" /></svg>,
  pin: <svg viewBox="0 0 24 24" className="size-4" {...P}><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></svg>,
};
