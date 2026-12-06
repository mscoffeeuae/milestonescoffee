import { logoutAction, setLangAction } from '@/app/admin/actions';
import type { AdminLang, T } from '@/lib/admin/i18n';
import { QuickSearch } from './quick-search';
import { AdminNav, type NavGroup } from './admin-nav';
import { Icon } from './dashboard-ui';

function navGroups(t: T): NavGroup[] {
  return [
    { label: t('navOverview'), items: [
      { href: '/admin', label: t('dashboard'), icon: 'grid' },
      { href: '/admin/analytics', label: t('analytics'), icon: 'chart' },
      { href: '/admin/branches/insights', label: t('branchInsights'), icon: 'tap' },
    ] },
    { label: t('navContent'), items: [
      { href: '/admin/menu', label: t('menu'), icon: 'cup' },
      { href: '/admin/offers', label: t('offers'), icon: 'tag' },
      { href: '/admin/branches', label: t('branches'), icon: 'store' },
    ] },
    { label: t('navTools'), items: [
      { href: '/admin/menu/qr', label: t('menuQr'), icon: 'qr' },
      { href: '/admin/menu/import', label: t('importMenu'), icon: 'upload' },
      { href: '/admin/branches/google', label: t('googleCheck'), icon: 'pin' },
    ] },
    { label: t('navSystem'), items: [
      { href: '/admin/activity', label: t('activity'), icon: 'clock' },
      { href: '/admin/settings', label: t('settings'), icon: 'gear' },
    ] },
  ];
}

const btn =
  'cursor-pointer rounded-[var(--radius-md)] border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]';

export function AdminShell({ children, lang, t, authed }: { children: React.ReactNode; lang: AdminLang; t: T; authed: boolean }) {
  const groups = navGroups(t);
  return (
    <div
      lang={lang}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="admin-root min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)]"
      style={{ fontFamily: 'var(--font-body)' }}
    >
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-bg-elevated)]/95 backdrop-blur">
        <div className={`mx-auto flex items-center gap-3 px-4 py-2.5 ${authed ? 'max-w-7xl' : 'max-w-6xl'}`}>
          <a href="/admin" className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]" style={{ fontFamily: 'var(--font-heading)' }}>
            <span aria-hidden className="grid size-8 place-items-center rounded-[var(--radius-md)] bg-[var(--color-interactive)] text-sm font-bold text-white">M</span>
            <span className="hidden sm:inline">Milestones <span className="font-normal text-[var(--color-text-muted)]">· {t('title')}</span></span>
          </a>
          <div className="ms-auto flex items-center gap-2">
            {authed && (
              <QuickSearch
                lang={lang}
                labels={{
                  button: t('quickSearch'), placeholder: t('searchPlaceholder'), none: t('searchNone'), hint: t('searchHint'), loading: t('searchLoading'),
                  types: { menu: t('st_menu'), branch: t('st_branch'), offer: t('st_offer'), page: t('st_page') },
                }}
              />
            )}
            {authed && (
              <a href={`/${lang}`} target="_blank" rel="noreferrer" className={`${btn} hidden items-center gap-1.5 md:inline-flex`}>
                {Icon.ext}{t('dViewSite')}
              </a>
            )}
            <form action={setLangAction}>
              <input type="hidden" name="to" value={lang === 'ar' ? 'en' : 'ar'} />
              <button type="submit" className={btn}>{t('language')}</button>
            </form>
            {authed && (
              <form action={logoutAction}>
                <button type="submit" className={btn}>{t('logout')}</button>
              </form>
            )}
          </div>
        </div>
        {authed && (
          <div className="px-4 lg:hidden">
            <AdminNav groups={groups} variant="bar" />
          </div>
        )}
      </header>
      {authed ? (
        <div className="mx-auto flex max-w-7xl gap-8 px-4">
          <aside className="sticky top-14 hidden max-h-[calc(100vh-3.5rem)] w-56 shrink-0 self-start overflow-y-auto py-[var(--spacing-xl)] lg:block">
            <AdminNav groups={groups} variant="side" />
          </aside>
          <main className="min-w-0 flex-1 py-[var(--spacing-xl)]">{children}</main>
        </div>
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-[var(--spacing-xl)]">{children}</main>
      )}
    </div>
  );
}
