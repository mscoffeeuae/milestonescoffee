import Link from 'next/link';
import { requireAdmin } from '@/lib/admin/guard';
import { getT } from '@/lib/admin/lang';
import { listBranchesForExport, exportHours, DAYS, DAY_LABELS } from '@/lib/admin/branch-data';
import { BRANCHES_FALLBACK } from '@/lib/branches-fallback';
import { getPlace, placeIdFromUrl, placesConfigured, type PlaceInfo } from '@/lib/google-places';
import { Card } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

type Row = { _id: string; slug: string | null; nameEn: string; phone: string | null; googleMapsUrl: string | null; openingHours: Record<string, unknown> | null };

/** UAE number without country code or trunk 0, so "+971 2 444 2792" and "02 444 2792" compare equal. */
function phoneKey(p: string | null | undefined): string {
  const d = (p ?? '').replace(/\D/g, '');
  if (d.startsWith('00971')) return d.slice(5);
  if (d.startsWith('971')) return d.slice(3);
  return d.replace(/^0+/, '');
}

export default async function GoogleCheckPage() {
  await requireAdmin();
  const { lang, t } = await getT();
  const cms = await listBranchesForExport();
  const rows: Row[] = cms.length ? cms : (BRANCHES_FALLBACK as unknown as Row[]);

  if (!placesConfigured()) {
    return (
      <div className="space-y-[var(--spacing-lg)]">
        <h1 className="text-2xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{t('googleCheck')}</h1>
        <Card><p className="text-sm text-[var(--color-text-secondary)]">{t('googleNotConfigured')}</p></Card>
        <Link href="/admin/branches" className="text-sm text-[var(--color-interactive-hover)] hover:underline">← {t('branches')}</Link>
      </div>
    );
  }

  const results = await Promise.all(
    rows.map(async (b) => {
      const id = placeIdFromUrl(b.googleMapsUrl);
      const g: PlaceInfo | null = id ? await getPlace(id) : null;
      const issues: string[] = [];
      if (!id) issues.push(t('gNoPlaceId'));
      else if (!g) issues.push(t('gNotFound'));
      else {
        if (g.businessStatus && g.businessStatus !== 'OPERATIONAL') issues.push(`${t('gStatus')}: ${g.businessStatus}`);
        if (g.phone && phoneKey(g.phone) !== phoneKey(b.phone)) issues.push(`${t('phone')}: ${b.phone ?? '—'} ≠ Google ${g.phone}`);
      }
      return { b, g, issues };
    }),
  );
  const flagged = results.filter((r) => r.issues.length).length;

  return (
    <div className="space-y-[var(--spacing-lg)]">
      <h1 className="text-2xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{t('googleCheck')}</h1>
      <p className="text-sm text-[var(--color-text-secondary)]">{t('googleCheckHelp')}</p>
      <p className="text-sm font-medium" style={{ color: flagged ? 'var(--color-warning)' : 'var(--color-success)' }}>
        {flagged ? `${flagged} ${t('gNeedAttention')}` : t('gAllMatch')}
      </p>
      <div className="space-y-3">
        {results.map(({ b, g, issues }) => {
          const ours = exportHours(b.openingHours);
          return (
            <Card key={b._id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{b.nameEn}</p>
                  {g?.rating != null && <p className="text-xs text-[var(--color-text-muted)]">★ {g.rating.toFixed(1)} · {g.ratingCount} {t('gReviews')}</p>}
                </div>
                <span className="text-sm" style={{ color: issues.length ? 'var(--color-warning)' : 'var(--color-success)' }}>
                  {issues.length ? `⚠ ${issues.join(' · ')}` : `✓ ${t('gMatches')}`}
                </span>
              </div>
              {g && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-[var(--color-interactive-hover)]">{t('gCompareHours')}</summary>
                  <div className="mt-2 grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 text-xs font-semibold text-[var(--color-text-muted)]">{t('gOurs')}</p>
                      <ul className="space-y-0.5">
                        {DAYS.map((d) => <li key={d}>{DAY_LABELS[d][lang]}: <span dir="ltr">{ours[d] || '—'}</span></li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-semibold text-[var(--color-text-muted)]">Google</p>
                      <ul className="space-y-0.5" dir="ltr">
                        {g.weekdayText.length ? g.weekdayText.map((w) => <li key={w}>{w}</li>) : <li>—</li>}
                      </ul>
                      {g.specialDays.length > 0 && (
                        <p className="mt-2 text-xs text-[var(--color-warning)]">{t('gSpecial')}: {g.specialDays.map((s) => `${s.date} ${s.hours ?? 'closed'}`).join(', ')}</p>
                      )}
                    </div>
                  </div>
                  {b.slug && cms.length > 0 && (
                    <Link href={`/admin/branches/${encodeURIComponent(b._id)}`} className="mt-2 inline-block text-[var(--color-interactive-hover)] hover:underline">{t('editShort')} →</Link>
                  )}
                </details>
              )}
            </Card>
          );
        })}
      </div>
      <Link href="/admin/branches" className="text-sm text-[var(--color-interactive-hover)] hover:underline">← {t('branches')}</Link>
    </div>
  );
}
