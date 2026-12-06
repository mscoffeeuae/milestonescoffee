'use client';

import { useId, useRef, useState } from 'react';

/**
 * Single-series daily trend: 2px copper line, 10% area wash, crosshair + tooltip on hover/touch/keyboard,
 * and a "Show data" table toggle. Always LTR (time flows left→right) even in the Arabic admin.
 */
export function TrendChart({
  points,
  label,
  valueLabel,
  showData,
  hideData,
  dateLabel,
  locale,
}: {
  points: { date: string; total: number }[];
  label: string;
  valueLabel: string;
  showData: string;
  hideData: string;
  dateLabel: string;
  locale: string;
}) {
  const W = 640;
  const H = 200;
  const PL = 32;
  const PR = 8;
  const PT = 10;
  const PB = 22;
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const id = useId();
  if (points.length < 2) return null;

  const rawMax = Math.max(...points.map((p) => p.total), 0);
  const step = niceStep(rawMax);
  const max = Math.max(step * 4, 4);
  const x = (i: number) => PL + (i / (points.length - 1)) * (W - PL - PR);
  const y = (v: number) => H - PB - (v / max) * (H - PT - PB);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${H - PB} L${x(0).toFixed(1)},${H - PB} Z`;
  const fmtDay = (d: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  const ticks = [0, 1, 2, 3, 4].map((n) => n * (max / 4));
  const xTicks = [0, Math.floor((points.length - 1) / 2), points.length - 1];

  function pick(clientX: number) {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return;
    const sx = ((clientX - r.left) / r.width) * W;
    const i = Math.round(((sx - PL) / (W - PL - PR)) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  }

  const h = hover === null ? null : points[hover]!;
  const tipLeft = hover === null ? 0 : (x(hover) / W) * 100;

  return (
    <figure dir="ltr" className="m-0">
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={label}
          aria-describedby={`${id}-desc`}
          tabIndex={0}
          className="h-auto w-full touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-interactive-focus)] rounded-[var(--radius-sm)]"
          onPointerMove={(e) => pick(e.clientX)}
          onPointerDown={(e) => pick(e.clientX)}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') setHover((v) => Math.min(points.length - 1, (v ?? -1) + 1));
            else if (e.key === 'ArrowLeft') setHover((v) => Math.max(0, (v ?? points.length) - 1));
            else return;
            e.preventDefault();
          }}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PL} x2={W - PR} y1={y(v)} y2={y(v)} stroke="var(--color-border)" strokeWidth="1" strokeDasharray={v ? '2 4' : undefined} />
              <text x={PL - 6} y={y(v) + 3.5} textAnchor="end" fontSize="10" fill="var(--color-text-muted)">{fmtNum(v)}</text>
            </g>
          ))}
          {xTicks.map((i, n) => (
            <text key={i} x={x(i)} y={H - 6} textAnchor={n === 0 ? 'start' : n === 2 ? 'end' : 'middle'} fontSize="10" fill="var(--color-text-muted)">
              {fmtDay(points[i]!.date)}
            </text>
          ))}
          <path d={area} fill="var(--color-interactive)" opacity="0.1" />
          <path d={line} fill="none" stroke="var(--color-interactive)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {h && hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PT} y2={H - PB} stroke="var(--color-text-muted)" strokeWidth="1" />
              <circle cx={x(hover)} cy={y(h.total)} r="4.5" fill="var(--color-interactive)" stroke="var(--color-bg-elevated)" strokeWidth="2" />
            </g>
          )}
        </svg>
        {h && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-xs shadow-[var(--shadow-md,0_4px_12px_rgba(0,0,0,.12))]"
            style={{ left: `${Math.min(88, Math.max(12, tipLeft))}%` }}
          >
            <div className="text-[var(--color-text-muted)]">{fmtDay(h.date)}</div>
            <div className="font-semibold tabular-nums text-[var(--color-text-primary)]">
              {h.total.toLocaleString(locale)} <span className="font-normal text-[var(--color-text-secondary)]">{valueLabel}</span>
            </div>
          </div>
        )}
      </div>
      <figcaption id={`${id}-desc`} className="mt-2 flex items-center justify-end">
        <button
          type="button"
          onClick={() => setTable((v) => !v)}
          aria-expanded={table}
          className="cursor-pointer border-0 bg-transparent p-0 text-xs font-medium text-[var(--color-interactive-hover)] underline-offset-2 hover:underline"
        >
          {table ? hideData : showData}
        </button>
      </figcaption>
      {table && (
        <div className="mt-2 max-h-56 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[var(--color-bg-muted)]">
              <tr>
                <th className="px-3 py-1.5 text-start font-medium text-[var(--color-text-secondary)]">{dateLabel}</th>
                <th className="px-3 py-1.5 text-end font-medium text-[var(--color-text-secondary)]">{valueLabel}</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.date} className="border-t border-[var(--color-border)]">
                  <td className="px-3 py-1 text-[var(--color-text-primary)]">{fmtDay(p.date)}</td>
                  <td className="px-3 py-1 text-end tabular-nums text-[var(--color-text-primary)]">{p.total.toLocaleString(locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}

function niceStep(max: number): number {
  const raw = Math.max(max, 1) / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = raw / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

function fmtNum(v: number): string {
  return v >= 1000 ? `${(v / 1000).toFixed(v % 1000 ? 1 : 0)}k` : String(Math.round(v));
}
