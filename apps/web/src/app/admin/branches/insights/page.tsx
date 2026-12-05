import Link from 'next/link';
import { requireAdmin } from '@/lib/admin/guard';
import { getT } from '@/lib/admin/lang';
import { getSnapshot } from '@/lib/admin/data';
import { CLICK_KINDS, clickTotals } from '@/lib/branch-clicks';
import { Card, Table, td, th } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';
const RANGES = [7, 30, 90] as const;

export default async function BranchInsightsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const { days: raw } = await searchParams;
  const days = RANGES.find((d) => String(d) === raw) ?? 30;
  const { lang, t } = await getT();
  const [{ rows, configured }, snap] = await Promise.all([clickTotals(days), getSnapshot({ includeHidden: true })]);
  const names = new Map(snap.branches.map((b) => [b.slug, lang === 'ar' && b.nameAr ? b.nameAr : b.nameEn]));
  names.set('all', t('qrAnyBranch'));
  const sum = Object.fromEntries(CLICK_KINDS.map((k) => [k, rows.reduce((n, r) => n + r.counts[k], 0)])) as Record<string, number>;
  const total = rows.reduce((n, r) => n + r.total, 0);
  const label: Record<string, string> = {
    directions: t('kDirections'), call: t('kCall'), whatsapp: 'WhatsApp', talabat: 'Talabat', deliveroo: 'Deliveroo', careem: 'Careem', qr: t('kQr'),
  };

  return (
    <div className="space-y-[var(--spacing-lg)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{t('branchInsights')}</h1>
        <nav aria-label="Date range" className="flex gap-1">
          {RANGES.map((d) => (
            <Link
              key={d}
              href={`/admin/branches/insights?days=${d}`}
              aria-current={d === days ? 'true' : undefined}
              className={`rounded-[var(--radius-md)] border px-3 py-1.5 text-sm ${
                d === days ? 'border-[var(--color-interactive)] bg-[var(--color-interactive)] text-white' : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-muted)]'
              }`}
            >
              {d} {t('days')}
            </Link>
          ))}
        </nav>
      </div>
      <p className="text-sm text-[var(--color-text-secondary)]">{t('branchInsightsHelp')}</p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['total', total] as const, ['directions', sum['directions']] as const, ['call', sum['call']] as const, ['qr', sum['qr']] as const].map(([k, n]) => (
          <Card key={k}>
            <p className="text-xs text-[var(--color-text-muted)]">{k === 'total' ? t('kTotal') : label[k]}</p>
            <p className="text-2xl font-semibold">{(n ?? 0).toLocaleString()}</p>
          </Card>
        ))}
      </div>

      <Card>
        {!configured ? (
          <p className="text-sm text-[var(--color-warning)]">{t('errConfig')}</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">{t('noClicksYet')}</p>
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={th}>{t('branch')}</th>
                {CLICK_KINDS.map((k) => <th key={k} className={`${th} text-end`}>{label[k]}</th>)}
                <th className={`${th} text-end`}>{t('kTotal')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.slug}>
                  <td className={td}>{names.get(r.slug) ?? r.slug}</td>
                  {CLICK_KINDS.map((k) => <td key={k} className={`${td} text-end tabular-nums`}>{r.counts[k] || '—'}</td>)}
                  <td className={`${td} text-end font-semibold tabular-nums`}>{r.total}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Link href="/admin/branches" className="text-sm text-[var(--color-interactive-hover)] hover:underline">← {t('branches')}</Link>
    </div>
  );
}
