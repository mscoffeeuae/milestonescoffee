import { requireAdmin } from '@/lib/admin/guard';
import { formatDubai, getT } from '@/lib/admin/lang';
import type { MissingField } from '@/lib/admin/data';
import { getGaReport } from '@/lib/admin/ga4';
import { CALORIE_DEADLINE, daysUntil, getDashboard, pctChange } from '@/lib/admin/dashboard-data';
import { CLICK_KINDS } from '@/lib/branch-clicks';
import { HealthSummary } from '@/components/admin/health-alerts';
import { BarList, Card, ConnectGa } from '@/components/admin/ui';
import { GaOverview } from '@/components/admin/ga-panels';
import { TrendChart } from '@/components/admin/trend-chart';
import { Delta, Icon, KpiTile, Meter, ScoreRing } from '@/components/admin/dashboard-ui';

const ACT_TONE: Record<string, string> = {
  create: 'var(--color-success)', delete: 'var(--color-error)', hide: 'var(--color-warning)', price: 'var(--color-interactive)',
};

export default async function DashboardPage() {
  await requireAdmin();
  const { lang, t } = await getT();
  const locale = lang === 'ar' ? 'ar-AE' : 'en-GB';
  const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

  const [{ snap, menu, offers, engagement: eng, activity, health }, ga] = await Promise.all([getDashboard(), getGaReport(30, false)]);

  // Header
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Dubai' }).format(new Date()));
  const greet = t(hour < 12 ? 'hiMorning' : hour < 17 ? 'hiAfternoon' : 'hiEvening');
  const today = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dubai' }).format(new Date());

  // KPIs
  const branches = snap.branches;
  const open = branches.filter((b) => b.state === 'open').length;
  const activeOffers = offers.filter((o) => o.status === 'active');
  const upcoming = offers.filter((o) => o.status === 'upcoming').length;
  const series = eng.days.map((d) => d.total);

  // Content completeness
  const has = (f: MissingField) => branches.filter((b) => !b.missing.includes(f)).length;
  const branchMeters: { key: 'dcHours' | 'dcPhone' | 'dcPhotos' | 'dcServices'; f: MissingField }[] = [
    { key: 'dcHours', f: 'hours' }, { key: 'dcPhone', f: 'phone' }, { key: 'dcPhotos', f: 'photos' }, { key: 'dcServices', f: 'services' },
  ];
  const menuMeters = menu
    ? [
        { key: 'dmPhotos' as const, done: menu.withPhoto },
        { key: 'dmArabic' as const, done: menu.withArabic },
        { key: 'dmCalories' as const, done: menu.withCalories },
      ]
    : [];
  const parts = [
    ...branchMeters.map((m) => [has(m.f), branches.length] as const),
    ...menuMeters.map((m) => [m.done, menu!.active] as const),
  ].filter(([, tot]) => tot > 0);
  const score = parts.length ? Math.round((parts.reduce((n, [d, tot]) => n + d / tot, 0) / parts.length) * 100) : 0;

  // Engagement breakdowns
  const kindLabel: Record<string, string> = {
    directions: t('kDirections'), call: t('kCall'), whatsapp: 'WhatsApp', talabat: 'Talabat', deliveroo: 'Deliveroo', careem: 'Careem', qr: t('kQr'),
  };
  const byKind = CLICK_KINDS.map((k) => ({ label: kindLabel[k]!, value: eng.byKind[k] })).filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  const names = new Map(branches.map((b) => [b.slug, lang === 'ar' && b.nameAr ? b.nameAr : b.nameEn]));
  names.set('all', t('qrAnyBranch'));
  const topBranches = eng.topBranches.slice(0, 5).map((r) => ({ label: names.get(r.slug) ?? r.slug, value: r.total }));

  // Calories + offers
  const calDays = daysUntil(CALORIE_DEADLINE);
  const calMissing = menu ? menu.active - menu.withCalories : 0;
  const nextEnding = activeOffers
    .filter((o) => o.validUntil)
    .sort((a, b) => a.validUntil!.localeCompare(b.validUntil!))[0];
  const endsIn = nextEnding?.validUntil ? daysUntil(nextEnding.validUntil.slice(0, 10)) : null;

  const btn = 'inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-primary)] no-underline hover:border-[var(--color-interactive)] hover:text-[var(--color-interactive-hover)]';

  const h2 = 'm-0 text-base font-semibold text-[var(--color-text-primary)]';
  const more = 'text-sm text-[var(--color-interactive-hover)] hover:underline';

  const trend = (
    <Card className="lg:col-span-2">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className={h2}>{t('dTrend')}</h2>
          <p className="m-0 mt-0.5 text-xs text-[var(--color-text-muted)]">{t('dTrendHelp')}</p>
        </div>
        <a href="/admin/branches/insights" className={more}>{t('viewAll')}</a>
      </div>
      {eng.total === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--color-text-muted)]">{t('dNoClicks')}</p>
      ) : (
        <TrendChart points={eng.days} label={t('dTrend')} valueLabel={t('dActionsUnit')} showData={t('dShowData')} hideData={t('dHideData')} dateLabel={t('dDate')} locale={locale} />
      )}
    </Card>
  );

  const calories = menu && (
    <Card title={t('dCalTitle')}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="m-0 text-2xl font-semibold tabular-nums text-[var(--color-text-primary)]" dir="ltr">
          {menu.active ? Math.round((menu.withCalories / menu.active) * 100) : 0}%
        </p>
        <p className="m-0 text-xs text-[var(--color-text-muted)]">{calDays >= 0 ? fill(t('dCalDays'), { n: calDays }) : t('dCalPast')}</p>
      </div>
      <div className="mt-2 h-2 rounded-full bg-[var(--color-bg-muted)]">
        <div className="h-2 rounded-full bg-[var(--color-interactive)]" style={{ width: `${menu.active ? (menu.withCalories / menu.active) * 100 : 0}%` }} />
      </div>
      {calMissing > 0 && (
        <p className="m-0 mt-3 text-sm text-[var(--color-text-secondary)]">
          {t('dCalHelp')} <strong className="text-[var(--color-text-primary)]">{calMissing}</strong> · <a href="/admin/menu" className={more}>{t('dCalAdd')}</a>
        </p>
      )}
    </Card>
  );

  const offersCard = (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className={h2}>{t('dOffersTitle')}</h2>
        <a href="/admin/offers" className={more}>{t('viewAll')}</a>
      </div>
      <dl className="m-0 grid grid-cols-3 gap-2 text-center">
        {(['active', 'upcoming', 'expired'] as const).map((st) => (
          <div key={st} className="rounded-[var(--radius-md)] bg-[var(--color-bg-muted)] px-2 py-2">
            <dd className="m-0 text-xl font-semibold tabular-nums text-[var(--color-text-primary)]">{offers.filter((o) => o.status === st).length}</dd>
            <dt className="text-[11px] text-[var(--color-text-muted)]">{t(st === 'active' ? 'offerActive' : st === 'upcoming' ? 'offerUpcoming' : 'offerExpired')}</dt>
          </div>
        ))}
      </dl>
      <p className="m-0 mt-3 text-sm text-[var(--color-text-secondary)]">
        {nextEnding ? (
          <>
            <span className="text-[var(--color-text-muted)]">{t('dNextEnding')}: </span>
            <span className="font-medium text-[var(--color-text-primary)]">{lang === 'ar' && nextEnding.titleAr ? nextEnding.titleAr : nextEnding.titleEn}</span>
            {' · '}{endsIn !== null && endsIn <= 0 ? t('dEndsToday') : fill(t('dEndsIn'), { n: endsIn ?? 0 })}
          </>
        ) : activeOffers.length === 0 ? t('dNoActiveOffers') : null}
      </p>
    </Card>
  );

  return (
    <div className="space-y-[var(--spacing-lg)]">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 text-sm text-[var(--color-text-muted)]">{today}</p>
          <h1 className="m-0 mt-1 text-2xl font-semibold md:text-3xl" style={{ fontFamily: 'var(--font-heading)' }}>{greet}</h1>
          <p className="m-0 mt-1 text-sm text-[var(--color-text-secondary)]">{t('dashSub')}</p>
        </div>
        <nav aria-label={t('dQuick')} className="flex flex-wrap gap-2">
          <a href="/admin/menu/new" className={`${btn} border-transparent bg-[var(--color-interactive)] text-white hover:bg-[var(--color-interactive-hover)] hover:text-white`}>{Icon.plus}{t('addItem')}</a>
          <a href="/admin/branches/new" className={btn}>{Icon.plus}{t('addBranch')}</a>
          <a href="/admin/menu/qr" className={btn}>{Icon.qr}{t('menuQr')}</a>
        </nav>
      </header>
      {snap.usingFallback && <p className="text-sm text-[var(--color-warning)]">{t('fallbackNote')}</p>}

      {/* 1. Headline numbers */}
      <div className="grid grid-cols-2 gap-[var(--spacing-sm,0.75rem)] sm:gap-[var(--spacing-md)] xl:grid-cols-4">
        <KpiTile
          label={t('dActions30')}
          icon={Icon.tap}
          value={eng.total.toLocaleString(locale)}
          spark={eng.total ? series.slice(-12) : undefined}
          sub={<Delta pct={pctChange(eng.total, eng.previous)} vs={eng.previous ? t('dVsPrev') : t('dNoPrev')} />}
          href="/admin/branches/insights"
        />
        <KpiTile
          label={t('dOpenNow')}
          icon={Icon.store}
          value={<span>{open}<span className="text-lg font-normal text-[var(--color-text-muted)]"> / {branches.length}</span></span>}
          sub={<span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]"><span aria-hidden className="size-2 rounded-full bg-[var(--color-success)]" />{fill(t('dOfBranches'), { n: branches.length })}</span>}
          href="/admin/branches"
        />
        <KpiTile
          label={t('dActiveItems')}
          icon={Icon.cup}
          value={(menu?.active ?? snap.menuItems ?? 0).toLocaleString(locale)}
          sub={<span className="text-xs text-[var(--color-text-secondary)]">{menu ? `${fill(t('dInCategories'), { n: menu.categories })} · ${fill(t('dNewOnMenu'), { n: menu.isNew, f: menu.featured })}` : '—'}</span>}
          href="/admin/menu"
        />
        <KpiTile
          label={t('dActiveOffers')}
          icon={Icon.tag}
          value={activeOffers.length}
          sub={<span className="text-xs text-[var(--color-text-secondary)]">{fill(t('dUpcoming'), { n: upcoming })}</span>}
          href="/admin/offers"
        />
      </div>

      {/* 2. Engagement + what needs fixing */}
      <div className="grid gap-[var(--spacing-md)] lg:grid-cols-3">
        {trend}
        <HealthSummary groups={health} branches={branches} t={t} />
      </div>

      {/* 3. Breakdown */}
      <div className="grid gap-[var(--spacing-md)] md:grid-cols-2 lg:grid-cols-3">
        <Card title={t('dByType')}><BarList rows={byKind} t={t} /></Card>
        <Card title={t('dTopBranches')}><BarList rows={topBranches} t={t} /></Card>
        {offersCard}
      </div>

      {/* 4. Content quality */}
      <div className="grid gap-[var(--spacing-md)] lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-col gap-[var(--spacing-lg)] sm:flex-row sm:items-start">
            <div className="flex items-center gap-4 sm:w-52 sm:flex-col sm:items-start">
              <ScoreRing score={score} label={t('dContent')} />
              <div>
                <h2 className={h2}>{t('dContent')}</h2>
                <p className="m-0 mt-1 text-xs text-[var(--color-text-muted)]">{t('dContentHelp')}</p>
              </div>
            </div>
            <div className="grid min-w-0 flex-1 gap-3">
              {branchMeters.map((m) => <Meter key={m.key} label={t(m.key)} done={has(m.f)} total={branches.length} href="/admin/branches" />)}
              {menuMeters.map((m) => <Meter key={m.key} label={t(m.key)} done={m.done} total={menu!.active} href="/admin/menu" />)}
            </div>
          </div>
        </Card>
        {calories}
      </div>

      {/* 5. Recent activity */}
      <Card>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className={h2}>{t('dRecent')}</h2>
          <a href="/admin/activity" className={more}>{t('viewAll')}</a>
        </div>
        {activity.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">{t('activityEmpty')}</p>
        ) : (
          <ol className="m-0 list-none divide-y divide-[var(--color-border)] p-0">
            {activity.map((e) => (
              <li key={e._id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-sm">
                <span className="w-24 shrink-0 text-xs font-semibold" style={{ color: ACT_TONE[e.action] ?? 'var(--color-text-secondary)' }}>
                  {t(`act_${e.action}` as const)}
                </span>
                <span className="min-w-0 flex-1 truncate text-[var(--color-text-primary)]">
                  {e.label}
                  {e.detail && <span className="text-[var(--color-text-muted)]"> · {e.detail}</span>}
                </span>
                <time dateTime={e.at} className="shrink-0 text-xs text-[var(--color-text-muted)]">{formatDubai(e.at, lang)}</time>
              </li>
            ))}
          </ol>
        )}
        <p className="m-0 mt-3 text-xs text-[var(--color-text-muted)]">{t('dLastEdit')}: {formatDubai(snap.lastEdit, lang)}</p>
      </Card>

      {/* 6. Website analytics */}
      <section className="space-y-[var(--spacing-md)]">
        <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{t('analytics')}</h2>
        {ga.status === 'ok' ? <GaOverview r={ga.data} t={t} days={30} /> : <ConnectGa t={t} error={ga.status === 'error'} />}
      </section>
    </div>
  );
}
