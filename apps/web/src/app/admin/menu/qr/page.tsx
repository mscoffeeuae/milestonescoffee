import { headers } from 'next/headers';
import QRCode from 'qrcode';
import { requireAdmin } from '@/lib/admin/guard';
import { getT } from '@/lib/admin/lang';
import { getSnapshot } from '@/lib/admin/data';
import { ORIGIN_RE, SLUG_RE, menuQrUrl, parseTables } from '@/lib/menu-qr';
import { Card } from '@/components/admin/ui';
import { PrintButton } from '@/components/admin/print-button';

export const dynamic = 'force-dynamic';

const field =
  'w-full rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-bg-base)] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]';

// Print only the sheet of cards, 2 per row on A4.
const PRINT_CSS = `@media print{
  @page{size:A4;margin:10mm}
  body *{visibility:hidden!important}
  #qr-sheet,#qr-sheet *{visibility:visible!important}
  #qr-sheet{position:absolute;inset:0 auto auto 0;width:100%;display:grid!important;grid-template-columns:1fr 1fr;gap:6mm}
  .qr-card{break-inside:avoid;box-shadow:none!important;padding:6mm!important;height:128mm;justify-content:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .qr-card [role=img]{width:50mm!important;margin:4mm 0!important}
}`;

type Lang = 'en' | 'ar' | 'both';

export default async function MenuQrPage({
  searchParams,
}: {
  searchParams: Promise<{ b?: string; t?: string; lang?: string; origin?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const { lang: uiLang, t } = await getT();
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'milestones.click';
  const here = `${h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
  const origin = sp.origin && ORIGIN_RE.test(sp.origin.trim()) ? sp.origin.trim().replace(/\/+$/, '') : here;
  const lang: Lang = sp.lang === 'ar' || sp.lang === 'both' ? sp.lang : 'en';
  const snap = await getSnapshot();
  const branches = snap.branches.filter((b) => b.slug);
  const branch = sp.b && SLUG_RE.test(sp.b) ? branches.find((b) => b.slug === sp.b) ?? null : null;
  const tables = parseTables(sp.t ?? '');
  const linkLocale = lang === 'ar' ? 'ar' : 'en';

  const cards = await Promise.all(
    tables.map(async (table) => {
      const url = menuQrUrl(origin, { locale: linkLocale, branch: branch?.slug ?? null, table });
      const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#10213B', light: '#FFFFFF' } });
      return { table, url, svg };
    }),
  );
  const dl = (format: 'png' | 'svg', table: string | null) => {
    const q = new URLSearchParams({ format, lang: linkLocale, origin });
    if (branch) q.set('b', branch.slug);
    if (table) q.set('t', table);
    return `/admin/menu/qr/download?${q.toString()}`;
  };
  const showEn = lang !== 'ar';
  const showAr = lang !== 'en';

  return (
    <div className="space-y-[var(--spacing-lg)]">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />
      <h1 className="text-2xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{t('menuQr')}</h1>
      <p className="text-sm text-[var(--color-text-secondary)]">{t('menuQrHelp')}</p>

      <Card>
        <form method="get" className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--color-text-secondary)]">{t('branch')}</span>
            <select name="b" defaultValue={branch?.slug ?? ''} className={field}>
              <option value="">{t('qrAnyBranch')}</option>
              {branches.map((b) => (
                <option key={b.slug} value={b.slug}>{uiLang === 'ar' && b.nameAr ? b.nameAr : b.nameEn}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--color-text-secondary)]">{t('qrTables')}</span>
            <input name="t" defaultValue={sp.t ?? ''} placeholder="1-12" dir="ltr" className={field} />
            <span className="mt-1 block text-xs text-[var(--color-text-muted)]">{t('qrTablesHint')}</span>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--color-text-secondary)]">{t('qrLanguage')}</span>
            <select name="lang" defaultValue={lang} className={field}>
              <option value="en">English</option>
              <option value="ar">العربية</option>
              <option value="both">English + العربية</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--color-text-secondary)]">{t('qrSiteAddress')}</span>
            <input name="origin" defaultValue={origin} dir="ltr" className={field} />
            <span className="mt-1 block text-xs text-[var(--color-warning)]">{t('qrSiteAddressHint')}</span>
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" className="rounded-[var(--radius-md)] border border-[var(--color-border-strong)] px-4 py-2 text-sm">{t('qrGenerate')}</button>
            <PrintButton label={`${t('qrPrint')} (${cards.length})`} />
            {cards.length === 1 && (
              <>
                <a href={dl('png', cards[0]!.table)} className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-4 py-2 text-sm">⬇ PNG</a>
                <a href={dl('svg', cards[0]!.table)} className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-4 py-2 text-sm">⬇ SVG</a>
              </>
            )}
          </div>
        </form>
      </Card>

      <p className="text-xs text-[var(--color-text-muted)]" dir="ltr">{cards[0]?.url}</p>

      <div id="qr-sheet" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <article
            key={c.table ?? 'single'}
            className="qr-card flex flex-col items-center rounded-2xl border-2 border-[#10213B] bg-white p-6 text-center text-[#10213B] shadow-[var(--shadow-md)]"
          >
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#9F633A]">Milestones Coffee</p>
            {showEn && <p className="mt-2 text-xl font-bold">Scan for our menu</p>}
            {showAr && <p className="mt-1 text-xl font-bold" dir="rtl" lang="ar">امسح الرمز لعرض القائمة</p>}
            <div className="my-4 w-48" role="img" aria-label={`QR ${c.url}`} dangerouslySetInnerHTML={{ __html: c.svg }} />
            {branch && (
              <p className="text-sm font-semibold">
                {showEn && branch.nameEn.replace(/^Milestones Coffee\s*/i, '')}
                {showEn && showAr && ' · '}
                {showAr && <span dir="rtl" lang="ar">{(branch.nameAr ?? '').replace(/^مايلستونز كوفي\s*/, '') || branch.nameEn}</span>}
              </p>
            )}
            {c.table && (
              <p className="mt-2 rounded-full bg-[#10213B] px-4 py-1 text-sm font-bold text-white">
                {showEn && `Table ${c.table}`}
                {showEn && showAr && ' · '}
                {showAr && <span dir="rtl" lang="ar">طاولة {c.table}</span>}
              </p>
            )}
            {cards.length > 1 && (
              <p className="mt-3 flex gap-3 text-xs print:hidden">
                <a href={dl('png', c.table)} className="text-[var(--color-interactive-hover)]">PNG</a>
                <a href={dl('svg', c.table)} className="text-[var(--color-interactive-hover)]">SVG</a>
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
