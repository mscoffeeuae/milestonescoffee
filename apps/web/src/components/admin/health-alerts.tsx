import Link from 'next/link';
import { studioEditUrl, type AdminBranch } from '@/lib/admin/data';
import type { HealthGroup } from '@/lib/admin/health';
import type { T } from '@/lib/admin/i18n';
import { Card } from './ui';

const VIEW_ALL: Record<HealthGroup['key'], string> = {
  noArabic: '/admin/menu?issue=noar',
  hiddenItems: '/admin/menu?issue=hidden',
  unoptimised: '/admin/menu?issue=unoptimised',
  branchNoHours: '/admin/branches?missing=hours',
  branchNoPhotos: '/admin/branches?missing=photos',
};

/** Where to fix one flagged item. */
function itemLink(key: HealthGroup['key'], id: string, branches: AdminBranch[]): { href: string; external: boolean } {
  if (key === 'noArabic' || key === 'hiddenItems' || key === 'unoptimised') return { href: `/admin/menu/${encodeURIComponent(id)}`, external: false };
  const b = branches.find((x) => x.id === id);
  if (key === 'branchNoPhotos' && b && !b.isFallback) return { href: `/admin/branches/${encodeURIComponent(id)}/gallery`, external: false };
  return { href: b ? studioEditUrl(b) : '/admin/branches', external: Boolean(b) };
}

/** "Content to fix": one card per issue type with its count and the first few offenders. */
export function HealthAlerts({ groups, branches, t }: { groups: HealthGroup[]; branches: AdminBranch[]; t: T }) {
  const total = groups.reduce((n, g) => n + g.count, 0);
  return (
    <section aria-labelledby="health-alerts" className="space-y-[var(--spacing-md)]">
      <h2 id="health-alerts" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
        {t('healthAlerts')}
        <span className="ms-2 text-sm font-normal text-[var(--color-text-muted)]">({total})</span>
      </h2>
      {total === 0 && <p role="status" className="text-sm text-[var(--color-success)]">{t('healthOk')}</p>}
      <div className="grid gap-[var(--spacing-md)] sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => (
          <Card key={g.key}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold">{t(g.key)}</h3>
              <span
                className="rounded-[var(--radius-full)] px-2.5 py-0.5 text-sm font-semibold tabular-nums"
                style={{ color: g.count ? 'var(--color-warning)' : 'var(--color-success)', border: `1px solid ${g.count ? 'var(--color-warning)' : 'var(--color-success)'}` }}
              >
                {g.count}
              </span>
            </div>
            {g.count > 0 && (
              <>
                <ul className="mt-3 space-y-1 text-sm">
                  {g.items.map((i) => {
                    const l = itemLink(g.key, i.id, branches);
                    return (
                      <li key={i.id} className="truncate">
                        {l.external ? (
                          <a href={l.href} target="_blank" rel="noreferrer" className="text-[var(--color-interactive-hover)] hover:underline">{i.name}</a>
                        ) : (
                          <Link href={l.href} className="text-[var(--color-interactive-hover)] hover:underline">{i.name}</Link>
                        )}
                      </li>
                    );
                  })}
                  {g.count > g.items.length && <li className="text-xs text-[var(--color-text-muted)]">+{g.count - g.items.length} {t('andMore')}</li>}
                </ul>
                <Link href={VIEW_ALL[g.key]} className="mt-3 inline-block text-sm font-medium text-[var(--color-interactive-hover)] hover:underline">
                  {t('viewAll')} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span>
                </Link>
              </>
            )}
          </Card>
        ))}
      </div>
    </section>
  );
}

/** Compact "Content to fix" for the dashboard: one row per open issue, worst first, with a Fix link. */
export function HealthSummary({ groups, branches, t }: { groups: HealthGroup[]; branches: AdminBranch[]; t: T }) {
  const open = groups.filter((g) => g.count > 0).sort((a, b) => b.count - a.count);
  const total = open.reduce((n, g) => n + g.count, 0);
  return (
    <Card>
      <h2 className="mt-0 mb-3 flex items-center gap-2 text-base font-semibold text-[var(--color-text-primary)]">
        {t('healthAlerts')}
        {total > 0 && (
          <span className="rounded-[var(--radius-full)] bg-[var(--color-bg-muted)] px-2 py-0.5 text-xs font-semibold tabular-nums text-[var(--color-text-secondary)]">{total}</span>
        )}
      </h2>
      {open.length === 0 ? (
        <p role="status" className="text-sm text-[var(--color-success)]">✓ {t('dAllGood')}</p>
      ) : (
        <ul className="m-0 list-none divide-y divide-[var(--color-border)] p-0">
          {open.map((g) => (
            <li key={g.key} className="py-2.5">
              <div className="flex items-center gap-3">
                <span
                  className="grid h-6 min-w-6 place-items-center rounded-[var(--radius-full)] px-1.5 text-xs font-semibold tabular-nums"
                  style={{ color: 'var(--color-warning)', border: '1px solid var(--color-warning)' }}
                >
                  {g.count}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--color-text-primary)]">{t(g.key)}</span>
                <Link href={VIEW_ALL[g.key]} className="shrink-0 text-sm font-medium text-[var(--color-interactive-hover)] hover:underline">
                  {t('dFix')} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span>
                </Link>
              </div>
              <p className="m-0 mt-1 truncate ps-9 text-xs text-[var(--color-text-muted)]">
                {g.items.slice(0, 3).map((i, n) => {
                  const l = itemLink(g.key, i.id, branches);
                  return (
                    <span key={i.id}>
                      {n > 0 && ' · '}
                      <a href={l.href} {...(l.external ? { target: '_blank', rel: 'noreferrer' } : {})} className="text-[var(--color-text-secondary)] hover:underline">{i.name}</a>
                    </span>
                  );
                })}
                {g.count > 3 && ` · +${g.count - 3}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
