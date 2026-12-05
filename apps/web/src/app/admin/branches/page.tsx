import Link from 'next/link';
import { requireAdmin } from '@/lib/admin/guard';
import { getT } from '@/lib/admin/lang';
import { EMIRATE_LABELS, getSnapshot, studioEditUrl } from '@/lib/admin/data';
import { writeConfigured } from '@/lib/admin/menu-data';
import { Card, StatusBadge, Table, td, th } from '@/components/admin/ui';
import { BulkSelectAll } from '@/components/admin/bulk-select-all';
import { bulkBranchAction, importBranchesAction, toggleBranchAction } from './actions';

export const dynamic = 'force-dynamic';

const field =
  'rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-bg-base)] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]';
const smallBtn =
  'rounded-[var(--radius-md)] border border-[var(--color-border)] px-2.5 py-1 text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-muted)]';
const panel =
  'absolute start-0 z-10 mt-1 w-80 max-w-[85vw] space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] p-3 text-xs shadow-[var(--shadow-md)]';

const MSG = {
  saved: 'msgSaved', updated: 'msgUpdated', deleted: 'msgDeleted', error: 'msgError', bulknone: 'msgBulkNone',
  bulkmany: 'msgBulkTooMany', bulkconfirm: 'msgBulkConfirm', bulkhours: 'errHours',
} as const;
const ERROR_MSGS = ['error', 'bulknone', 'bulkmany', 'bulkconfirm', 'bulkhours'];

export default async function BranchesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; emirate?: string; status?: string; missing?: string; vis?: string; msg?: string; n?: string }>;
}) {
  await requireAdmin();
  const { q = '', emirate = '', status = '', missing = '', vis = '', msg, n } = await searchParams;
  const { lang, t } = await getT();
  const snap = await getSnapshot({ includeHidden: true });
  const canWrite = writeConfigured();
  const cmsMode = snap.branches.length > 0 && !snap.branches[0]!.isFallback;

  const needle = q.trim().toLowerCase();
  const list = snap.branches.filter((b) => {
    if (emirate && b.emirate !== emirate) return false;
    if (missing && !b.missing.includes(missing as never)) return false;
    if (status === 'open' && b.state !== 'open') return false;
    if (status === 'closed' && b.state !== 'closed') return false;
    if (vis === 'visible' && !b.active) return false;
    if (vis === 'hidden' && b.active) return false;
    if (needle && !`${b.nameEn} ${b.nameAr ?? ''} ${b.slug}`.toLowerCase().includes(needle)) return false;
    return true;
  });
  const emirates = [...new Set(snap.branches.map((b) => b.emirate).filter(Boolean))];
  const hiddenCount = snap.branches.filter((b) => !b.active).length;
  const msgKey = msg && msg in MSG ? MSG[msg as keyof typeof MSG] : null;

  return (
    <div className="space-y-[var(--spacing-lg)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
          {t('branches')}{' '}
          <span className="text-base font-normal text-[var(--color-text-muted)]">
            ({snap.branches.length}{hiddenCount ? ` · ${hiddenCount} ${t('hiddenLower')}` : ''})
          </span>
        </h1>
        {cmsMode && (
          <Link href="/admin/branches/new" className="rounded-[var(--radius-md)] bg-[var(--color-interactive)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-interactive-hover)]">
            + {t('addBranch')}
          </Link>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/branches/insights" className={smallBtn}>📊 {t('branchInsights')}</Link>
        <Link href="/admin/branches/google" className={smallBtn}>G {t('googleCheck')}</Link>
        {cmsMode && <a href="/admin/branches/export" className={smallBtn}>{t('exportCsv')}</a>}
      </div>

      {!canWrite && <p role="alert" className="text-sm text-[var(--color-warning)]">{t('errConfig')}</p>}
      {msgKey && (
        <p role={ERROR_MSGS.includes(msg ?? '') ? 'alert' : 'status'} className="text-sm" style={{ color: ERROR_MSGS.includes(msg ?? '') ? 'var(--color-error)' : 'var(--color-success)' }}>
          {t(msgKey)}
        </p>
      )}
      {msg === 'bulk' && <p role="status" className="text-sm text-[var(--color-success)]">{t('msgBulkDone')} {Number(n) || 0}</p>}
      {msg === 'imported' && <p role="status" className="text-sm text-[var(--color-success)]">{t('msgBranchesImported')} ({Number(n) || 0})</p>}

      {/* Built-in list only: offer the one-time import so branches become editable. */}
      {!cmsMode && (
        <Card title={t('importBranchesTitle')}>
          <p className="text-sm text-[var(--color-text-secondary)]">{t('importBranchesBody')}</p>
          <form action={importBranchesAction} className="mt-3">
            <button type="submit" disabled={!canWrite} className="rounded-[var(--radius-md)] bg-[var(--color-interactive)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-interactive-hover)] disabled:opacity-50">
              {t('importBranchesBtn')} ({snap.branches.length})
            </button>
          </form>
        </Card>
      )}
      {cmsMode && snap.usingFallback && <p className="text-sm text-[var(--color-warning)]">{t('allHiddenNote')}</p>}

      <form method="get" className="flex flex-wrap gap-2">
        {missing && <input type="hidden" name="missing" value={missing} />}
        <input type="search" name="q" defaultValue={q} placeholder={t('search')} aria-label={t('search')} className={`${field} min-w-0 flex-1`} />
        <select name="emirate" defaultValue={emirate} aria-label={t('emirate')} className={field}>
          <option value="">{t('allEmirates')}</option>
          {emirates.map((e) => (
            <option key={e} value={e}>{EMIRATE_LABELS[e]?.[lang] ?? e}</option>
          ))}
        </select>
        <select name="status" defaultValue={status} aria-label={t('status')} className={field}>
          <option value="">{t('allStatus')}</option>
          <option value="open">{t('open')}</option>
          <option value="closed">{t('closed')}</option>
        </select>
        {cmsMode && (
          <select name="vis" defaultValue={vis} aria-label={t('visibility')} className={field}>
            <option value="">{t('allVisibility')}</option>
            <option value="visible">{t('visibleOnly')}</option>
            <option value="hidden">{t('hiddenOnly')}</option>
          </select>
        )}
        <button type="submit" className="rounded-[var(--radius-md)] bg-[var(--color-interactive)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-interactive-hover)]">
          {t('filter')}
        </button>
      </form>

      {cmsMode && (
        /* Row checkboxes join this form via form="bulk", so the per-row forms in the table are not nested. */
        <form id="bulk" action={bulkBranchAction} aria-label={t('bulkActions')} className="flex flex-wrap items-start gap-2">
          <button type="submit" name="op" value="none" tabIndex={-1} aria-hidden className="hidden" />
          <button type="submit" name="op" value="show" className={smallBtn}>{t('bulkShow')}</button>
          <button type="submit" name="op" value="hide" className={smallBtn}>{t('bulkHide')}</button>
          <details className="relative">
            <summary className={`${smallBtn} cursor-pointer list-none`}>{t('bulkHours')}</summary>
            <div className={panel}>
              <p className="text-[var(--color-text-secondary)]">{t('bulkHoursHelp')}</p>
              <div className="flex gap-2">
                <label className="flex-1">
                  <span className="mb-1 block text-[var(--color-text-secondary)]">{t('opens')}</span>
                  <input type="time" name="bulkOpen" className={`${field} w-full`} />
                </label>
                <label className="flex-1">
                  <span className="mb-1 block text-[var(--color-text-secondary)]">{t('closes')}</span>
                  <input type="time" name="bulkClose" className={`${field} w-full`} />
                </label>
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" name="bulkClosed" /> {t('closedAllDay')}</label>
              <label className="block">
                <span className="mb-1 block text-[var(--color-text-secondary)]">{t('hoursNoteEn')}</span>
                <input name="bulkNoteEn" maxLength={100} placeholder="Ramadan hours" className={`${field} w-full`} />
              </label>
              <label className="block">
                <span className="mb-1 block text-[var(--color-text-secondary)]">{t('hoursNoteAr')}</span>
                <input name="bulkNoteAr" maxLength={100} dir="rtl" lang="ar" placeholder="ساعات رمضان" className={`${field} w-full`} />
              </label>
              <button type="submit" name="op" value="hours" className="rounded-[var(--radius-md)] bg-[var(--color-interactive)] px-3 py-1.5 text-white">{t('applyHours')}</button>
            </div>
          </details>
          {/* Delete only submits from inside the opened panel, and only with the box ticked. */}
          <details className="relative">
            <summary className={`${smallBtn} cursor-pointer list-none text-[var(--color-error)]`}>{t('bulkDelete')}</summary>
            <div className={panel}>
              <p className="text-[var(--color-text-primary)]">{t('deleteBranchWarn')}</p>
              <label className="flex items-start gap-2"><input type="checkbox" name="confirmDelete" className="mt-0.5" /> {t('bulkUnderstand')}</label>
              <button type="submit" name="op" value="delete" className="rounded-[var(--radius-md)] bg-[var(--color-error)] px-3 py-1.5 text-white">{t('delYes')}</button>
            </div>
          </details>
        </form>
      )}

      <Card>
        {list.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">{t('noResults')}</p>
        ) : (
          <Table>
            <thead>
              <tr>
                {cmsMode && <th className={th}><BulkSelectAll label={t('selectAll')} /></th>}
                <th className={th}>{t('branch')}</th>
                <th className={th}>{t('emirate')}</th>
                <th className={th}>{t('status')}</th>
                {cmsMode && <th className={th}>{t('visibility')}</th>}
                <th className={th}>{t('missing')}</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {list.map((b) => {
                const name = lang === 'ar' && b.nameAr ? b.nameAr : b.nameEn;
                return (
                  <tr key={b.id} className={b.active ? '' : 'opacity-60'}>
                    {cmsMode && (
                      <td className={td}>
                        <input type="checkbox" name="ids" value={b.id} form="bulk" aria-label={`${t('selectItem')}: ${b.nameEn}`} />
                      </td>
                    )}
                    <td className={td}>
                      {cmsMode ? (
                        <Link href={`/admin/branches/${encodeURIComponent(b.id)}`} className="font-medium hover:underline">{name}</Link>
                      ) : name}
                    </td>
                    <td className={td}>{EMIRATE_LABELS[b.emirate]?.[lang] ?? b.emirate}</td>
                    <td className={td}><StatusBadge state={b.state} t={t} /></td>
                    {cmsMode && (
                      <td className={td}>
                        <form action={toggleBranchAction}>
                          <input type="hidden" name="id" value={b.id} />
                          <input type="hidden" name="to" value={b.active ? '0' : '1'} />
                          <button type="submit" className={`${smallBtn} whitespace-nowrap`} title={b.active ? t('bulkHide') : t('bulkShow')}>
                            {b.active ? `● ${t('visibleShort')}` : `○ ${t('hiddenLabel')}`}
                          </button>
                        </form>
                      </td>
                    )}
                    <td className={td}>{b.missing.length ? b.missing.map((m) => t(m)).join(' · ') : '—'}</td>
                    <td className={td}>
                      {cmsMode ? (
                        <>
                          <Link href={`/admin/branches/${encodeURIComponent(b.id)}`} className="me-3 whitespace-nowrap text-[var(--color-interactive-hover)] hover:underline">{t('editShort')}</Link>
                          <Link href={`/admin/branches/${encodeURIComponent(b.id)}/gallery`} className="me-3 whitespace-nowrap text-[var(--color-interactive-hover)] hover:underline">{t('gallery')}</Link>
                          {b.slug && (
                            <a href={`/${lang}/locations/${b.slug}`} target="_blank" rel="noreferrer" className="whitespace-nowrap text-[var(--color-text-muted)] hover:underline">↗</a>
                          )}
                        </>
                      ) : (
                        <a href={studioEditUrl(b)} target="_blank" rel="noreferrer" className="whitespace-nowrap text-[var(--color-interactive-hover)] hover:underline">{t('edit')}</a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
