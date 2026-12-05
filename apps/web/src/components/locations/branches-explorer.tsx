'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CmsImage, type CmsImageSource } from '@/components/media/cms-image';
import { trackBranchClick } from '@/lib/track-click';
import { ORDER_APPS, SERVICE_LABELS } from '@/lib/branch-meta';
import { BranchStatus, WeeklyHours, isClosingSoon, isOpenLateToday, isOpenNow, type OpeningHours } from './branch-status';

export interface ExplorerBranch {
  _id: string;
  nameEn: string;
  nameAr: string;
  slug: string;
  emirate: string;
  addressEn: string | null;
  addressAr: string | null;
  googleMapsUrl: string | null;
  coordinates: { lat: number; lng: number } | null;
  openingHours: OpeningHours | null;
  openingHoursNoteEn: string | null;
  openingHoursNoteAr: string | null;
  services: string[] | null;
  phone: string | null;
  whatsapp?: string | null;
  talabatUrl?: string | null;
  deliverooUrl?: string | null;
  careemUrl?: string | null;
  heroImage?: CmsImageSource | null;
  /** Google rating, when the Places API is configured. */
  google?: { rating: number; count: number } | null;
}

export const EMIRATE_LABELS: Record<string, [string, string]> = {
  'abu-dhabi': ['Abu Dhabi', 'أبوظبي'],
  dubai: ['Dubai', 'دبي'],
  sharjah: ['Sharjah', 'الشارقة'],
  ajman: ['Ajman', 'عجمان'],
  'umm-al-quwain': ['Umm Al Quwain', 'أم القيوين'],
  'ras-al-khaimah': ['Ras Al Khaimah', 'رأس الخيمة'],
  fujairah: ['Fujairah', 'الفجيرة'],
};

const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4';
const CLUSTER = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3';
const LOC_KEY = 'ms-last-location';
const LOC_MAX_AGE = 7 * 86_400_000;

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Rough city drive time: straight-line km × 1.3 road factor at ~40 km/h, plus 2 minutes. */
const driveMinutes = (km: number) => Math.max(2, Math.round((km * 1.3 * 60) / 40 + 2));

function addCss(href: string) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}
function addScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`failed: ${src}`));
    document.head.appendChild(s);
  });
}

let leafletPromise: Promise<any> | null = null;
function loadLeaflet(): Promise<any> {
  const w = window as unknown as { L?: any };
  if (w.L?.markerClusterGroup) return Promise.resolve(w.L);
  if (leafletPromise) return leafletPromise;
  addCss(`${LEAFLET}/leaflet.min.css`);
  addCss(`${CLUSTER}/MarkerCluster.min.css`);
  addCss(`${CLUSTER}/MarkerCluster.Default.min.css`);
  leafletPromise = addScript(`${LEAFLET}/leaflet.min.js`)
    // Clustering is optional: if it fails, plain markers still work.
    .then(() => addScript(`${CLUSTER}/leaflet.markercluster.js`).catch(() => undefined))
    .then(() => w.L);
  return leafletPromise;
}

type Bounds = { s: number; w: number; n: number; e: number };

function BranchMap({
  branches,
  user,
  isAr,
  onPick,
  onArea,
}: {
  branches: ExplorerBranch[];
  user: { lat: number; lng: number } | null;
  isAr: boolean;
  onPick: (slug: string) => void;
  onArea: (b: Bounds) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const layer = useRef<any>(null);
  const me = useRef<any>(null);
  const fitting = useRef(false);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !el.current || !L) return;
        if (!map.current) {
          map.current = L.map(el.current, { scrollWheelZoom: false }).setView([24.45, 54.5], 9);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map.current);
          map.current.on('moveend', () => {
            if (!fitting.current) setMoved(true);
          });
        }
        if (layer.current) map.current.removeLayer(layer.current);
        layer.current = L.markerClusterGroup
          ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45 })
          : L.layerGroup();
        const pts: [number, number][] = [];
        for (const b of branches) {
          if (!b.coordinates) continue;
          const icon = L.divIcon({
            className: '',
            html: '<div style="width:26px;height:26px;border-radius:9999px;background:#10213B;border:3px solid #C9A86C;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>',
            iconSize: [26, 26],
            iconAnchor: [13, 13],
          });
          L.marker([b.coordinates.lat, b.coordinates.lng], { icon, title: isAr ? b.nameAr : b.nameEn })
            .bindTooltip(isAr ? b.nameAr : b.nameEn)
            .on('click', () => onPick(b.slug))
            .addTo(layer.current);
          pts.push([b.coordinates.lat, b.coordinates.lng]);
        }
        layer.current.addTo(map.current);
        if (me.current) map.current.removeLayer(me.current);
        if (user) {
          me.current = L.circleMarker([user.lat, user.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 })
            .bindTooltip(isAr ? 'موقعك' : 'You are here')
            .addTo(map.current);
        }
        if (pts.length) {
          fitting.current = true;
          map.current.fitBounds(pts, { padding: [30, 30], maxZoom: 13 });
          setTimeout(() => { fitting.current = false; }, 400);
          setMoved(false);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [branches, user, isAr, onPick]);

  const searchArea = () => {
    const b = map.current?.getBounds();
    if (!b) return;
    onArea({ s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() });
    setMoved(false);
  };

  return (
    <div className="relative">
      <div ref={el} role="region" aria-label={isAr ? 'خريطة الفروع' : 'Branch map'} className="h-80 w-full overflow-hidden rounded-2xl ring-1 ring-black/5 md:h-[28rem]" />
      {moved && (
        <button
          type="button"
          onClick={searchArea}
          className="absolute left-1/2 top-3 z-[500] -translate-x-1/2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[var(--color-brand-espresso,#10213B)] shadow-lg ring-1 ring-black/10"
        >
          ⌕ {isAr ? 'ابحث في هذه المنطقة' : 'Search this area'}
        </button>
      )}
    </div>
  );
}

const chipCls = (on: boolean, tone: 'dark' | 'green' | 'amber' = 'dark') =>
  `rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
    on
      ? tone === 'green'
        ? 'border-emerald-700 bg-emerald-700 text-white'
        : tone === 'amber'
          ? 'border-amber-600 bg-amber-600 text-white'
          : 'border-[var(--color-brand-espresso,#10213B)] bg-[var(--color-brand-espresso,#10213B)] text-white'
      : 'border-black/10 bg-white text-[var(--color-brand-espresso,#10213B)] hover:border-[var(--color-brand-gold,#C9A86C)]'
  }`;

export function BranchesExplorer({ branches, locale }: { branches: ExplorerBranch[]; locale: 'en' | 'ar' }) {
  const isAr = locale === 'ar';
  const [query, setQuery] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [lateOnly, setLateOnly] = useState(false);
  const [soonOnly, setSoonOnly] = useState(false);
  const [services, setServices] = useState<string[]>([]);
  const [emirate, setEmirate] = useState('');
  const [area, setArea] = useState<Bounds | null>(null);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [user, setUser] = useState<{ lat: number; lng: number } | null>(null);
  const [remembered, setRemembered] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  // Re-evaluate open/closed every minute
  useEffect(() => {
    const id = setInterval(() => setNow((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  // Last location this visitor shared (kept only in their browser for 7 days)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOC_KEY);
      const v = raw ? (JSON.parse(raw) as { lat?: unknown; lng?: unknown; at?: unknown }) : null;
      if (v && typeof v.lat === 'number' && typeof v.lng === 'number' && typeof v.at === 'number' && Date.now() - v.at < LOC_MAX_AGE) {
        setUser({ lat: v.lat, lng: v.lng });
        setRemembered(true);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  const findNearest = () => {
    if (!('geolocation' in navigator)) {
      setGeoError(isAr ? 'المتصفح لا يدعم تحديد الموقع' : 'Your browser cannot share location');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUser(loc);
        setRemembered(false);
        setLocating(false);
        try {
          localStorage.setItem(LOC_KEY, JSON.stringify({ ...loc, at: Date.now() }));
        } catch {
          /* ignore */
        }
      },
      () => {
        setGeoError(isAr ? 'تعذّر تحديد موقعك' : 'Could not get your location');
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const forgetLocation = () => {
    setUser(null);
    setRemembered(false);
    try {
      localStorage.removeItem(LOC_KEY);
    } catch {
      /* ignore */
    }
  };

  const copyAddress = async (b: ExplorerBranch) => {
    const text = (isAr ? b.addressAr : b.addressEn) ?? '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(b.slug);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* clipboard blocked — ignore */
    }
  };

  // Only offer filters the data can match
  const availServices = useMemo(() => {
    const s = new Set(branches.flatMap((b) => b.services ?? []));
    return Object.keys(SERVICE_LABELS).filter((k) => s.has(k));
  }, [branches]);
  const emirates = useMemo(() => [...new Set(branches.map((b) => b.emirate))], [branches]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return branches
      .map((b) => ({ ...b, km: user && b.coordinates ? distanceKm(user, b.coordinates) : null }))
      .filter((b) => {
        if (q) {
          const hay = `${b.nameEn} ${b.nameAr} ${b.addressEn ?? ''} ${b.addressAr ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (emirate && b.emirate !== emirate) return false;
        if (openOnly && !isOpenNow(b.openingHours)) return false;
        if (lateOnly && !isOpenLateToday(b.openingHours)) return false;
        if (soonOnly && !isClosingSoon(b.openingHours)) return false;
        if (services.length && !services.every((s) => b.services?.includes(s))) return false;
        if (area) {
          const c = b.coordinates;
          if (!c || c.lat < area.s || c.lat > area.n || c.lng < area.w || c.lng > area.e) return false;
        }
        return true;
      })
      .sort((a, b) => (a.km != null && b.km != null ? a.km - b.km : 0));
    // `now` makes the time-based filters refresh each minute
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branches, query, emirate, openOnly, lateOnly, soonOnly, services, area, user, now]);

  const nearest = user ? visible.filter((b) => b.km != null).slice(0, 3) : [];
  const mapBranches = useMemo(() => (area ? branches : visible), [area, branches, visible]);

  const groups = useMemo(() => {
    const m = new Map<string, typeof visible>();
    for (const b of visible) m.set(b.emirate, [...(m.get(b.emirate) ?? []), b]);
    return [...m.entries()];
  }, [visible]);

  const onPick = useCallback((slug: string) => {
    setView('list');
    setTimeout(() => document.getElementById(`b-${slug}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  }, []);
  const onArea = useCallback((b: Bounds) => setArea(b), []);

  const activeCount = (openOnly ? 1 : 0) + (lateOnly ? 1 : 0) + (soonOnly ? 1 : 0) + services.length + (emirate ? 1 : 0) + (area ? 1 : 0) + (query ? 1 : 0);
  const clearAll = () => {
    setQuery('');
    setOpenOnly(false);
    setLateOnly(false);
    setSoonOnly(false);
    setServices([]);
    setEmirate('');
    setArea(null);
  };

  const fmtKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} ${isAr ? 'م' : 'm'}` : `${km.toFixed(1)} ${isAr ? 'كم' : 'km'}`);
  const fmtDrive = (km: number) => (isAr ? `≈ ${driveMinutes(km)} د بالسيارة` : `≈ ${driveMinutes(km)} min drive`);

  return (
    <div className="space-y-8">
      {/* Toolbar */}
      <div className="sticky top-16 z-20 -mx-4 border-b border-black/5 bg-[var(--color-brand-ivory,#FAF8F5)]/95 px-4 py-3 shadow-sm backdrop-blur">
        <div className="container mx-auto space-y-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <label className="relative flex-1">
              <span className="sr-only">{isAr ? 'ابحث عن فرع' : 'Search branches'}</span>
              <span aria-hidden className="absolute inset-y-0 start-3 flex items-center text-[var(--color-brand-bronze,#9F633A)]">⌕</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isAr ? 'ابحث باسم الفرع أو العنوان…' : 'Search by name or address…'}
                className="w-full rounded-full border border-black/10 bg-white ps-9 pe-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-gold,#C9A86C)]"
              />
            </label>
            <button
              type="button"
              onClick={findNearest}
              disabled={locating}
              className="rounded-full bg-[var(--color-brand-espresso,#10213B)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-brand-bronze,#9F633A)] disabled:opacity-60"
            >
              📍 {locating ? (isAr ? 'جارٍ التحديد…' : 'Locating…') : user ? (isAr ? 'تحديث موقعي' : 'Update my location') : (isAr ? 'أقرب فرع إليّ' : 'Find nearest')}
            </button>
          </div>

          {/* Quick filters */}
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={isAr ? 'تصفية سريعة' : 'Quick filters'}>
            <button type="button" aria-pressed={openOnly} onClick={() => setOpenOnly((v) => !v)} className={`${chipCls(openOnly, 'green')} shrink-0`}>
              ● {isAr ? 'مفتوح الآن' : 'Open now'}
            </button>
            <button type="button" aria-pressed={lateOnly} onClick={() => setLateOnly((v) => !v)} className={`${chipCls(lateOnly)} shrink-0`}>
              🌙 {isAr ? 'مفتوح لوقت متأخر' : 'Open late'}
            </button>
            <button type="button" aria-pressed={soonOnly} onClick={() => setSoonOnly((v) => !v)} className={`${chipCls(soonOnly, 'amber')} shrink-0`}>
              ⏳ {isAr ? 'يغلق قريباً' : 'Closing soon'}
            </button>
            {availServices.length > 0 && <span aria-hidden className="shrink-0 self-center text-black/20">|</span>}
            {availServices.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={services.includes(s)}
                onClick={() => setServices((v) => (v.includes(s) ? v.filter((x) => x !== s) : [...v, s]))}
                className={`${chipCls(services.includes(s))} shrink-0`}
              >
                <span aria-hidden>{SERVICE_LABELS[s]![2]}</span> {SERVICE_LABELS[s]![isAr ? 1 : 0]}
              </button>
            ))}
          </div>

          {emirates.length > 1 && (
            <nav aria-label={isAr ? 'الإمارات' : 'Emirates'} className="-mx-4 flex gap-1 overflow-x-auto px-4">
              {['', ...emirates].map((e) => (
                <button
                  key={e || 'all'}
                  type="button"
                  aria-pressed={emirate === e}
                  onClick={() => setEmirate(e)}
                  className={`shrink-0 cursor-pointer border-x-0 border-t-0 border-b-2 bg-transparent px-3 py-1.5 text-sm font-semibold transition ${
                    emirate === e ? 'border-[var(--color-brand-bronze,#9F633A)] text-[var(--color-brand-espresso,#10213B)]' : 'border-transparent text-black/50 hover:text-[var(--color-brand-espresso,#10213B)]'
                  }`}
                >
                  {e ? EMIRATE_LABELS[e]?.[isAr ? 1 : 0] ?? e : isAr ? 'الكل' : 'All'}{' '}
                  <span className="text-xs font-normal opacity-60">{e ? branches.filter((b) => b.emirate === e).length : branches.length}</span>
                </button>
              ))}
            </nav>
          )}
        </div>
        {geoError && <p role="alert" className="container mx-auto mt-2 text-xs text-red-700">{geoError}</p>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-black/50" aria-live="polite">
          {isAr ? `عرض ${visible.length} من ${branches.length} فرع` : `Showing ${visible.length} of ${branches.length} branches`}
          {area && (
            <span className="ms-2 rounded-full bg-white px-2 py-0.5 text-xs text-[var(--color-brand-espresso,#10213B)] ring-1 ring-black/10">
              {isAr ? 'داخل منطقة الخريطة' : 'In map area'}
            </span>
          )}
          {activeCount > 0 && (
            <button type="button" onClick={clearAll} className="ms-3 cursor-pointer border-0 bg-transparent p-0 text-xs text-[var(--color-brand-bronze,#9F633A)] underline">
              {isAr ? 'مسح التصفية' : 'Clear filters'}
            </button>
          )}
        </p>
        {/* Phones: switch between list and map */}
        <div className="flex rounded-full bg-white p-1 ring-1 ring-black/10 md:hidden" role="group" aria-label={isAr ? 'طريقة العرض' : 'View'}>
          {(['list', 'map'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${view === v ? 'bg-[var(--color-brand-espresso,#10213B)] text-white' : 'text-[var(--color-brand-espresso,#10213B)]'}`}
            >
              {v === 'list' ? (isAr ? 'قائمة' : 'List') : isAr ? 'خريطة' : 'Map'}
            </button>
          ))}
        </div>
      </div>

      {remembered && user && (
        <p className="text-xs text-black/50">
          {isAr ? 'نرتب الفروع حسب آخر موقع شاركته.' : 'Sorted by the location you last shared.'}{' '}
          <button type="button" onClick={forgetLocation} className="cursor-pointer border-0 bg-transparent p-0 text-[var(--color-brand-bronze,#9F633A)] underline">
            {isAr ? 'انسَ موقعي' : 'Forget my location'}
          </button>
        </p>
      )}

      {/* Nearest strip */}
      {nearest.length > 0 && view === 'list' && (
        <section aria-labelledby="near-h" className="ms-surface ms-pad">
          <h2 id="near-h" className="mb-4 text-xl font-bold text-[var(--color-brand-espresso,#10213B)]">
            {isAr ? 'أقرب ٣ فروع إليك' : 'Your 3 nearest branches'}
          </h2>
          <ol className="grid gap-3 md:grid-cols-3" role="list">
            {nearest.map((b, i) => (
              <li key={b._id}>
                <button
                  type="button"
                  onClick={() => onPick(b.slug)}
                  className="flex w-full items-center gap-3 rounded-xl bg-[var(--color-brand-ivory,#FAF8F5)] p-3 text-start transition hover:ring-2 hover:ring-[var(--color-brand-gold,#C9A86C)]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-espresso,#10213B)] text-sm font-bold text-white">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-[var(--color-brand-espresso,#10213B)]">{isAr ? b.nameAr : b.nameEn}</span>
                    <span className="text-xs text-black/60">{fmtKm(b.km!)} · {fmtDrive(b.km!)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Map: always on desktop; on phones only in Map view */}
      {mapBranches.some((b) => b.coordinates) && (
        <div className={view === 'map' ? 'block' : 'hidden md:block'}>
          <BranchMap branches={mapBranches} user={user} isAr={isAr} onPick={onPick} onArea={onArea} />
        </div>
      )}

      {/* Listing */}
      <div className={view === 'list' ? 'block space-y-10' : 'hidden space-y-10 md:block'}>
        {groups.length > 0 ? (
          groups.map(([em, list]) => (
            <section key={em} id={`emirate-${em}`} className="scroll-mt-48" aria-labelledby={`h-${em}`}>
              <div className="mb-6 flex items-end justify-between border-b border-[var(--color-brand-gold,#C9A86C)]/40 pb-3">
                <h2 id={`h-${em}`} className="text-2xl font-bold text-[var(--color-brand-espresso,#10213B)] md:text-3xl">
                  {EMIRATE_LABELS[em]?.[isAr ? 1 : 0] ?? em}
                </h2>
                <span className="text-sm text-black/40">
                  {list.length} {isAr ? 'فرع' : list.length === 1 ? 'branch' : 'branches'}
                </span>
              </div>

              <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" role="list">
                {list.map((b) => {
                  const name = isAr ? b.nameAr : b.nameEn;
                  const address = isAr ? b.addressAr : b.addressEn;
                  const note = isAr ? b.openingHoursNoteAr : b.openingHoursNoteEn;
                  const wa = b.whatsapp?.replace(/\D/g, '') ?? '';
                  const orders = ORDER_APPS.filter((o) => b[o.field]);
                  return (
                    <li key={b._id} id={`b-${b.slug}`} className="group flex scroll-mt-48 flex-col overflow-hidden ms-surface transition hover:-translate-y-0.5 hover:shadow-lg">
                      <div className="relative h-40 overflow-hidden bg-gradient-to-br from-[var(--color-brand-espresso,#10213B)] to-[var(--color-brand-bronze,#9F633A)]">
                        {b.heroImage?.asset?.url ? (
                          <CmsImage image={b.heroImage} alt="" sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        ) : (
                          <span aria-hidden className="absolute inset-0 flex items-center justify-center text-5xl text-[var(--color-brand-gold,#C9A86C)]/60">☕</span>
                        )}
                        <div className="absolute start-3 top-3">
                          <BranchStatus hours={b.openingHours} isAr={isAr} />
                        </div>
                        {b.km != null && (
                          <span className="absolute end-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-espresso,#10213B)] shadow">
                            {fmtKm(b.km)} · {fmtDrive(b.km)}
                          </span>
                        )}
                      </div>

                      <div className="ms-pad flex flex-1 flex-col">
                        <h3 className="text-lg font-semibold text-[var(--color-brand-espresso,#10213B)]">
                          <Link href={`/${locale}/locations/${b.slug}`} className="no-underline hover:underline">{name}</Link>
                        </h3>
                        {!isAr && b.nameAr && <p className="text-sm text-black/40" dir="rtl" lang="ar">{b.nameAr}</p>}
                        {b.google && (
                          <p className="mt-1 text-sm text-black/60">
                            <span className="text-amber-500" aria-hidden>★</span>{' '}
                            <span className="font-semibold text-[var(--color-brand-espresso,#10213B)]">{b.google.rating.toFixed(1)}</span>{' '}
                            <span className="text-xs">({b.google.count.toLocaleString(isAr ? 'ar-AE' : 'en-AE')} {isAr ? 'تقييم على Google' : 'Google reviews'})</span>
                          </p>
                        )}
                        {address && (
                          <address className="mt-2 flex gap-2 text-sm not-italic text-black/60">
                            <span aria-hidden>📍</span>
                            <span>{address}</span>
                          </address>
                        )}

                        {b.services && b.services.length > 0 && (
                          <ul className="mt-4 flex flex-wrap gap-1.5" role="list" aria-label={isAr ? 'الخدمات' : 'Services'}>
                            {b.services.map((s) => (
                              <li key={s} className="rounded-full bg-[var(--color-brand-ivory,#FAF8F5)] px-2.5 py-0.5 text-xs text-[var(--color-brand-espresso,#10213B)] ring-1 ring-[var(--color-brand-gold,#C9A86C)]/40">
                                {SERVICE_LABELS[s] ? `${SERVICE_LABELS[s][2]} ${SERVICE_LABELS[s][isAr ? 1 : 0]}` : s}
                              </li>
                            ))}
                          </ul>
                        )}

                        {b.openingHours && (
                          <details className="mt-4 rounded-lg bg-black/[0.02] px-3 py-2 ring-1 ring-black/5">
                            <summary className="cursor-pointer text-sm font-medium text-[var(--color-brand-espresso,#10213B)]">{isAr ? 'ساعات العمل' : 'Opening hours'}</summary>
                            <div className="mt-2">
                              <WeeklyHours hours={b.openingHours} isAr={isAr} />
                              {note && <p className="mt-2 text-xs text-amber-800">{note}</p>}
                            </div>
                          </details>
                        )}

                        <div className="mt-auto flex flex-wrap gap-2 pt-5">
                          {b.googleMapsUrl && (
                            <a href={b.googleMapsUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackBranchClick(b.slug, 'directions')} className="ms-btn ms-btn-primary ms-btn-sm min-w-[7rem] flex-1">
                              {isAr ? 'الاتجاهات' : 'Directions'}
                            </a>
                          )}
                          {b.phone && (
                            <a href={`tel:${b.phone.replace(/\s+/g, '')}`} onClick={() => trackBranchClick(b.slug, 'call')} className="ms-btn ms-btn-secondary ms-btn-sm min-w-[5rem] flex-1">
                              {isAr ? 'اتصل' : 'Call'}
                            </a>
                          )}
                          {wa && (
                            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" onClick={() => trackBranchClick(b.slug, 'whatsapp')} className="ms-btn ms-btn-secondary ms-btn-sm min-w-[5rem] flex-1">
                              WhatsApp
                            </a>
                          )}
                        </div>
                        {orders.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {orders.map((o) => (
                              <a
                                key={o.key}
                                href={b[o.field] ?? '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => trackBranchClick(b.slug, o.key)}
                                className="flex-1 rounded-full border border-[var(--color-brand-bronze,#9F633A)]/40 px-3 py-1.5 text-center text-xs font-semibold text-[var(--color-brand-bronze,#9F633A)] no-underline transition hover:bg-[var(--color-brand-bronze,#9F633A)] hover:text-white"
                              >
                                {isAr ? `اطلب عبر ${o.label}` : `Order on ${o.label}`}
                              </a>
                            ))}
                          </div>
                        )}
                        {address && (
                          <button
                            type="button"
                            onClick={() => copyAddress(b)}
                            className="mt-2 cursor-pointer self-start border-0 bg-transparent p-0 text-xs font-medium text-black/50 underline-offset-2 hover:underline"
                          >
                            {copied === b.slug ? (isAr ? 'تم النسخ ✓' : 'Copied ✓') : isAr ? 'نسخ العنوان' : 'Copy address'}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        ) : (
          <div className="py-20 text-center" role="status">
            <p className="mb-3 text-4xl" aria-hidden>☕</p>
            <p className="text-black/60">{isAr ? 'لا توجد فروع مطابقة' : 'No branches match your filters'}</p>
            {activeCount > 0 && (
              <button type="button" onClick={clearAll} className="mt-3 cursor-pointer border-0 bg-transparent p-0 text-sm text-[var(--color-brand-bronze,#9F633A)] underline">
                {isAr ? 'مسح التصفية' : 'Clear filters'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
