'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { CmsImage, type CmsImageSource } from '@/components/media/cms-image';
import {
  DAYPART_LABELS, TEMP_LABELS, currentDaypart, daypartsOf, kcal, moodsOf, servingTemp,
  type Daypart, type Mood, type ServingTemp,
} from '@/lib/menu-meta';
import { ALLERGEN_LABELS, DIET_LABELS, label, priceText } from './menu-labels';
import { ItemSheet } from './item-sheet';
import { CompareDialog } from './compare-dialog';
import { MoodPicker } from './mood-picker';

export interface MenuProduct {
  _id: string;
  nameEn: string;
  nameAr: string;
  slug: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  displayPriceAed: number | null;
  allergens: string[] | null;
  dietaryFlags: string[] | null;
  isNew: boolean;
  isFeatured: boolean;
  calories?: number | null;
  caffeineMg?: number | null;
  servingTemp?: string | null;
  moods?: string[] | null;
  dayparts?: string[] | null;
  productImage: CmsImageSource | null;
  productImageThumb?: CmsImageSource | null;
}

export interface MenuCategory {
  _id: string;
  nameEn: string;
  nameAr: string;
  slug: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  products: MenuProduct[];
}

/** Product plus values derived once for filtering, the mood picker and the detail sheet. */
export interface EnrichedProduct extends MenuProduct {
  catName: string;
  kcal: number | null;
  temp: ServingTemp | null;
  moodList: Mood[];
  daypartList: Daypart[];
}

const FAV_KEY = 'ms-menu-favourites';
const LOW_KCAL = 200;
const COMPARE_MAX = 3;
const HASH = '#item-';

type Sort = 'default' | 'asc' | 'desc' | 'kcal';

/** Animate between two UI states with the View Transitions API where supported. */
function withTransition(update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduce) return update();
  doc.startViewTransition(() => flushSync(update));
}

export function MenuBrowser({ categories, locale }: { categories: MenuCategory[]; locale: 'en' | 'ar' }) {
  const isAr = locale === 'ar';
  const [query, setQuery] = useState('');
  const [diets, setDiets] = useState<string[]>([]);
  const [avoid, setAvoid] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<Sort>('default');
  const [favs, setFavs] = useState<string[]>([]);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [lowCal, setLowCal] = useState(false);
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [daypart, setDaypart] = useState<Daypart | null>(null);

  const enriched = useMemo(
    () =>
      categories.map((c) => {
        const catName = isAr ? c.nameAr || c.nameEn : c.nameEn;
        return {
          ...c,
          products: c.products.map<EnrichedProduct>((p) => ({
            ...p,
            catName,
            kcal: kcal(p.calories),
            temp: servingTemp(p, c.nameEn),
            moodList: moodsOf(p, c.nameEn),
            daypartList: daypartsOf(p, c.nameEn),
          })),
        };
      }),
    [categories, isAr],
  );
  const allItems = useMemo(() => enriched.flatMap((c) => c.products), [enriched]);
  const byId = useMemo(() => new Map(allItems.map((p) => [p._id, p])), [allItems]);
  const hasKcal = useMemo(() => allItems.some((p) => p.kcal != null), [allItems]);

  // Client-only state: favourites (localStorage), UAE daypart, deep link (#item-<slug>).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setFavs(parsed.filter((x): x is string => typeof x === 'string'));
    } catch {
      /* storage unavailable or corrupt: start empty */
    }
    setDaypart(currentDaypart());
    const fromHash = () => {
      const h = decodeURIComponent(window.location.hash);
      if (!h.startsWith(HASH)) return;
      const hit = allItems.find((p) => p.slug === h.slice(HASH.length));
      if (hit) setOpenId(hit._id);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [allItems]);

  const toggleFav = useCallback((id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const toggleCompare = useCallback((id: string) => {
    setCompare((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= COMPARE_MAX ? prev : [...prev, id]));
  }, []);

  const openItem = useCallback((p: EnrichedProduct) => {
    const media = document.querySelector<HTMLElement>(`[data-item-media="${CSS.escape(p._id)}"]`);
    if (media) media.style.viewTransitionName = 'ms-item-media';
    withTransition(() => {
      if (media) media.style.viewTransitionName = '';
      setOpenId(p._id);
    });
    history.replaceState(null, '', `${HASH}${encodeURIComponent(p.slug)}`);
  }, []);

  const closeItem = useCallback(() => {
    setOpenId(null);
    if (window.location.hash.startsWith(HASH)) history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  // Only offer filters that exist in the data
  const { availDiets, availAllergens } = useMemo(() => {
    const d = new Set<string>();
    const a = new Set<string>();
    for (const p of allItems) {
      p.dietaryFlags?.forEach((x) => d.add(x));
      p.allergens?.forEach((x) => a.add(x));
    }
    return { availDiets: [...d], availAllergens: [...a] };
  }, [allItems]);
  const total = allItems.length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cmp = (a: EnrichedProduct, b: EnrichedProduct) => {
      if (sort === 'asc') return (a.displayPriceAed ?? 0) - (b.displayPriceAed ?? 0);
      if (sort === 'desc') return (b.displayPriceAed ?? 0) - (a.displayPriceAed ?? 0);
      return (a.kcal ?? Infinity) - (b.kcal ?? Infinity); // unknown calories last
    };
    return enriched
      .map((c) => ({
        ...c,
        products: c.products.filter((p) => {
          if (q) {
            const hay = `${p.nameEn} ${p.nameAr} ${p.descriptionEn ?? ''} ${p.descriptionAr ?? ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          if (onlyFavs && !favs.includes(p._id)) return false;
          if (lowCal && (p.kcal == null || p.kcal >= LOW_KCAL)) return false;
          if (diets.length && !diets.every((d) => p.dietaryFlags?.includes(d))) return false;
          if (avoid.length && avoid.some((a) => p.allergens?.includes(a))) return false;
          return true;
        }),
      }))
      .filter((c) => c.products.length > 0)
      .map((c) => (sort === 'default' ? c : { ...c, products: [...c.products].sort(cmp) }));
  }, [enriched, query, diets, avoid, sort, onlyFavs, favs, lowCal]);

  // Scroll-spy: highlight the tab for the section nearest the top of the viewport.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const ids = filtered.map((c) => c.slug);
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        const first = ids.find((id) => visible.has(id));
        if (first) setActiveCat(first);
      },
      { rootMargin: '-160px 0px -55% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [filtered]);

  // Keep the active tab visible inside the horizontally scrolling bar (never scrolls the page).
  useEffect(() => {
    if (!activeCat) return;
    const tab = document.querySelector<HTMLElement>(`[data-cat-tab="${activeCat}"]`);
    const nav = tab?.closest('nav');
    if (tab && nav) nav.scrollTo({ left: tab.offsetLeft - nav.clientWidth / 2 + tab.clientWidth / 2, behavior: 'smooth' });
  }, [activeCat]);

  const featured = useMemo(
    () => filtered.flatMap((c) => c.products.filter((p) => p.isFeatured)).slice(0, 4),
    [filtered],
  );
  // "Right now": items suited to the current UAE time of day, featured first.
  const rightNow = useMemo(() => {
    if (!daypart) return [];
    const featuredIds = new Set(featured.map((p) => p._id));
    return allItems
      .filter((p) => p.daypartList.includes(daypart) && !featuredIds.has(p._id))
      .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || Number(b.isNew) - Number(a.isNew))
      .slice(0, 4);
  }, [allItems, daypart, featured]);

  const shown = filtered.reduce((n, c) => n + c.products.length, 0);
  const activeCount = diets.length + avoid.length + (query ? 1 : 0) + (onlyFavs ? 1 : 0) + (lowCal ? 1 : 0);
  const openItemData = openId ? byId.get(openId) ?? null : null;
  const compareItems = compare.map((id) => byId.get(id)).filter((p): p is EnrichedProduct => !!p);
  const greeting: Record<Daypart, [string, string]> = {
    morning: ['Good morning — start your day with', 'صباح الخير — ابدأ يومك مع'],
    afternoon: ['Beat the afternoon heat', 'انتعش في فترة الظهيرة'],
    evening: ['This evening, try', 'هذا المساء، جرّب'],
  };

  const cardProps = (p: EnrichedProduct) => ({
    product: p,
    isAr,
    fav: favs.includes(p._id),
    onFav: toggleFav,
    comparing: compare.includes(p._id),
    compareFull: compare.length >= COMPARE_MAX,
    onCompare: toggleCompare,
    onOpen: openItem,
  });

  return (
    <>
      {/* Sticky toolbar: search + category pills */}
      <div className="sticky top-0 z-20 bg-[var(--color-brand-ivory,#FAF8F5)]/95 backdrop-blur border-b border-black/5 shadow-sm">
        <div className="container mx-auto px-4 py-3 space-y-3">
          <div className="flex gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">{isAr ? 'ابحث في القائمة' : 'Search the menu'}</span>
              <span aria-hidden className="absolute inset-y-0 start-3 flex items-center text-[var(--color-brand-bronze,#9F633A)]">⌕</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isAr ? 'ابحث عن مشروب أو طبق…' : 'Search drinks & dishes…'}
                className="w-full rounded-full border border-black/10 bg-white ps-9 pe-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-gold,#C9A86C)]"
              />
            </label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              aria-label={isAr ? 'ترتيب' : 'Sort'}
              className="min-w-0 max-w-[9rem] shrink-0 rounded-full border border-black/10 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-gold,#C9A86C)]"
            >
              <option value="default">{isAr ? 'الترتيب الافتراضي' : 'Default order'}</option>
              <option value="asc">{isAr ? 'السعر: من الأقل' : 'Price: low to high'}</option>
              <option value="desc">{isAr ? 'السعر: من الأعلى' : 'Price: high to low'}</option>
              {hasKcal && <option value="kcal">{isAr ? 'السعرات: من الأقل' : 'Calories: low to high'}</option>}
            </select>
            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              aria-expanded={showFilters}
              className="shrink-0 rounded-full border border-black/10 bg-white px-4 text-sm font-medium hover:border-[var(--color-brand-gold,#C9A86C)]"
            >
              {isAr ? 'تصفية' : 'Filters'}
              {activeCount > 0 && (
                <span className="ms-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-brand-espresso,#10213B)] px-1.5 text-xs text-white">
                  {activeCount}
                </span>
              )}
            </button>
          </div>

          {showFilters && (availDiets.length > 0 || availAllergens.length > 0 || favs.length > 0 || hasKcal) && (
            <div className="space-y-2 pb-1">
              {(favs.length > 0 || hasKcal) && (
                <div className="flex flex-wrap items-center gap-2">
                  {favs.length > 0 && (
                    <button
                      type="button"
                      aria-pressed={onlyFavs}
                      onClick={() => setOnlyFavs((v) => !v)}
                      className={`rounded-full px-3 py-1 text-xs border transition ${
                        onlyFavs
                          ? 'bg-[var(--color-brand-espresso,#10213B)] text-white border-[var(--color-brand-espresso,#10213B)]'
                          : 'bg-white border-black/10 hover:border-[var(--color-brand-bronze,#9F633A)]'
                      }`}
                    >
                      ♥ {isAr ? 'المفضلة' : 'Favourites'} ({favs.length})
                    </button>
                  )}
                  {hasKcal && (
                    <button
                      type="button"
                      aria-pressed={lowCal}
                      onClick={() => setLowCal((v) => !v)}
                      className={`rounded-full px-3 py-1 text-xs border transition ${
                        lowCal
                          ? 'bg-[var(--color-brand-espresso,#10213B)] text-white border-[var(--color-brand-espresso,#10213B)]'
                          : 'bg-white border-black/10 hover:border-[var(--color-brand-bronze,#9F633A)]'
                      }`}
                    >
                      🌿 {isAr ? `أقل من ${LOW_KCAL} سعرة` : `Under ${LOW_KCAL} kcal`}
                    </button>
                  )}
                </div>
              )}
              {availDiets.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-black/50">{isAr ? 'النظام الغذائي' : 'Dietary'}</span>
                  {availDiets.map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={diets.includes(d)}
                      onClick={() => toggle(diets, setDiets, d)}
                      className={`rounded-full px-3 py-1 text-xs border transition ${
                        diets.includes(d)
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white border-black/10 hover:border-emerald-600'
                      }`}
                    >
                      {DIET_LABELS[d]?.[2]} {label(DIET_LABELS, d, isAr)}
                    </button>
                  ))}
                </div>
              )}
              {availAllergens.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-black/50">{isAr ? 'استبعاد' : 'Exclude'}</span>
                  {availAllergens.map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={avoid.includes(a)}
                      onClick={() => toggle(avoid, setAvoid, a)}
                      className={`rounded-full px-3 py-1 text-xs border transition ${
                        avoid.includes(a)
                          ? 'bg-red-700 text-white border-red-700 line-through'
                          : 'bg-white border-black/10 hover:border-red-600'
                      }`}
                    >
                      {label(ALLERGEN_LABELS, a, isAr)}
                    </button>
                  ))}
                </div>
              )}
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => { setQuery(''); setDiets([]); setAvoid([]); setOnlyFavs(false); setLowCal(false); }}
                  className="text-xs underline text-[var(--color-brand-bronze,#9F633A)]"
                >
                  {isAr ? 'مسح الكل' : 'Clear all'}
                </button>
              )}
            </div>
          )}

          <nav aria-label={isAr ? 'تصفح القائمة' : 'Browse menu'} className="-mx-4 overflow-x-auto px-4">
            <ul className="flex gap-2 whitespace-nowrap" role="list">
              {filtered.map((cat) => (
                <li key={cat._id}>
                  <a
                    href={`#${cat.slug}`}
                    data-cat-tab={cat.slug}
                    aria-current={activeCat === cat.slug ? 'true' : undefined}
                    className={`no-underline inline-flex items-center gap-1.5 rounded-full border border-black/10 px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-[var(--color-brand-espresso,#10213B)] hover:text-white ${
                      activeCat === cat.slug ? 'bg-[var(--color-brand-espresso,#10213B)] text-white' : 'bg-white text-[var(--color-brand-espresso,#10213B)]'
                    }`}
                  >
                    {isAr ? cat.nameAr : cat.nameEn}
                    <span className="text-xs opacity-60">{cat.products.length}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10 space-y-16">
        <p className="text-sm text-black/50" aria-live="polite">
          {isAr ? `عرض ${shown} من ${total} صنف` : `Showing ${shown} of ${total} items`}
        </p>

        {/* Mood picker */}
        {activeCount === 0 && <MoodPicker items={allItems} isAr={isAr} onOpen={openItem} />}

        {/* Featured strip */}
        {featured.length > 0 && activeCount === 0 && (
          <section aria-labelledby="featured-h">
            <h2 id="featured-h" className="mb-5 flex items-center gap-2 text-2xl font-bold text-[var(--color-brand-espresso,#10213B)]">
              <span aria-hidden className="text-[var(--color-brand-gold,#C9A86C)]">★</span>
              {isAr ? 'مختارات مميزة' : 'Featured picks'}
            </h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" role="list">
              {featured.map((p) => (
                <ProductCard key={`f-${p._id}`} {...cardProps(p)} compact />
              ))}
            </ul>
          </section>
        )}

        {/* Right now (UAE time of day) */}
        {daypart && rightNow.length > 0 && activeCount === 0 && (
          <section aria-labelledby="now-h">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-brand-bronze,#9F633A)]">
              {DAYPART_LABELS[daypart][isAr ? 1 : 0]}
            </p>
            <h2 id="now-h" className="mb-5 mt-1 text-2xl font-bold text-[var(--color-brand-espresso,#10213B)]">
              {greeting[daypart][isAr ? 1 : 0]}
            </h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" role="list">
              {rightNow.map((p) => (
                <ProductCard key={`n-${p._id}`} {...cardProps(p)} compact />
              ))}
            </ul>
          </section>
        )}

        {filtered.length > 0 ? (
          filtered.map((category) => (
            <section key={category._id} id={category.slug} className="scroll-mt-40" aria-labelledby={`cat-${category._id}`}>
              <div className="mb-6 flex items-end justify-between gap-4 border-b border-[var(--color-brand-gold,#C9A86C)]/40 pb-3">
                <div>
                  <h2 id={`cat-${category._id}`} className="text-2xl md:text-3xl font-bold text-[var(--color-brand-espresso,#10213B)]">
                    {isAr ? category.nameAr : category.nameEn}
                  </h2>
                  {(isAr ? category.descriptionAr : category.descriptionEn) && (
                    <p className="mt-1 text-black/60">{isAr ? category.descriptionAr : category.descriptionEn}</p>
                  )}
                </div>
                <span className="shrink-0 text-sm text-black/40">
                  {category.products.length} {isAr ? 'صنف' : category.products.length === 1 ? 'item' : 'items'}
                </span>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" role="list">
                {category.products.map((p) => (
                  <ProductCard key={p._id} {...cardProps(p)} />
                ))}
              </ul>
            </section>
          ))
        ) : (
          <div className="py-20 text-center" role="status">
            <p className="text-4xl mb-3" aria-hidden>☕</p>
            <p className="text-black/60">{isAr ? 'لا توجد أصناف مطابقة' : 'No items match your filters'}</p>
          </div>
        )}
      </div>

      {/* Compare tray */}
      {compareItems.length > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-full bg-[var(--color-brand-espresso,#10213B)] py-2 ps-5 pe-2 text-sm text-white shadow-2xl">
            <span>
              ⇄ {isAr ? `${compareItems.length} للمقارنة` : `${compareItems.length} to compare`}
              <span className="ms-1 text-white/50">({isAr ? `حتى ${COMPARE_MAX}` : `max ${COMPARE_MAX}`})</span>
            </span>
            <button type="button" onClick={() => setCompare([])} className="text-white/70 underline">
              {isAr ? 'مسح' : 'Clear'}
            </button>
            <button
              type="button"
              onClick={() => setShowCompare(true)}
              disabled={compareItems.length < 2}
              className="rounded-full bg-[var(--color-brand-gold,#C9A86C)] px-4 py-2 font-semibold text-[var(--color-brand-espresso,#10213B)] disabled:opacity-50"
            >
              {isAr ? 'قارن الآن' : 'Compare now'}
            </button>
          </div>
        </div>
      )}

      {openItemData && (
        <ItemSheet
          key={openItemData._id}
          item={openItemData}
          isAr={isAr}
          locale={locale}
          fav={favs.includes(openItemData._id)}
          onFav={toggleFav}
          comparing={compare.includes(openItemData._id)}
          compareFull={compare.length >= COMPARE_MAX}
          onCompare={toggleCompare}
          onClose={closeItem}
        />
      )}
      {showCompare && compareItems.length > 0 && (
        <CompareDialog items={compareItems} isAr={isAr} onRemove={toggleCompare} onClose={() => setShowCompare(false)} />
      )}
    </>
  );
}

function ProductCard({
  product: p, isAr, compact, fav, onFav, comparing, compareFull, onCompare, onOpen,
}: {
  product: EnrichedProduct;
  isAr: boolean;
  compact?: boolean;
  fav: boolean;
  onFav: (id: string) => void;
  comparing: boolean;
  compareFull: boolean;
  onCompare: (id: string) => void;
  onOpen: (p: EnrichedProduct) => void;
}) {
  const name = isAr ? p.nameAr : p.nameEn;
  const desc = isAr ? p.descriptionAr : p.descriptionEn;
  const temp = p.temp ? TEMP_LABELS[p.temp] : null;
  return (
    <li
      className={`group relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 transition hover:-translate-y-0.5 hover:shadow-lg ${
        p.isFeatured ? 'ring-2 ring-[var(--color-brand-gold,#C9A86C)]' : 'ring-black/5'
      }`}
    >
      <div
        data-item-media={p._id}
        className={`relative overflow-hidden ${compact ? 'h-44' : 'h-56 sm:h-60'} bg-gradient-to-br from-[var(--color-brand-espresso,#10213B)] to-[var(--color-brand-bronze,#9F633A)]`}
      >
        {p.productImage?.asset?.url ? (
          <CmsImage
            image={p.productImage}
            alt=""
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
<span aria-hidden className="absolute inset-0 flex items-center justify-center p-6 text-center">
            <span className="line-clamp-3 font-[family-name:var(--font-heading)] text-2xl font-bold uppercase leading-tight tracking-[0.08em] text-[var(--color-brand-gold,#C9A86C)]">
              {name}
            </span>
          </span>
        )}
        <div className="absolute top-3 start-3 flex gap-1.5">
          {p.isFeatured && (
            <span className="rounded-full bg-[var(--color-brand-gold,#C9A86C)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-espresso,#10213B)] shadow">
              ★ {isAr ? 'مميز' : 'Featured'}
            </span>
          )}
          {p.isNew && (
            <span className="rounded-full bg-[var(--color-brand-espresso,#10213B)] px-2.5 py-0.5 text-xs font-semibold text-white shadow">
              {isAr ? 'جديد' : 'New'}
            </span>
          )}
        </div>
        {p.displayPriceAed != null && (
          <span className="absolute bottom-3 end-3 rounded-full bg-white/95 px-3 py-1 text-sm font-bold text-[var(--color-brand-espresso,#10213B)] shadow">
            {priceText(p.displayPriceAed, isAr)}
          </span>
        )}
        {p.kcal != null && (
          <span className="absolute bottom-3 start-3 rounded-full bg-[var(--color-brand-espresso,#10213B)]/90 px-2.5 py-1 text-xs font-semibold text-white shadow">
            {p.kcal} {isAr ? 'سعرة' : 'kcal'}
          </span>
        )}
      </div>

      {/* The name button opens the details sheet; its ::after covers the card so the whole card is clickable. */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold text-lg text-[var(--color-brand-espresso,#10213B)]">
          <button
            type="button"
            onClick={() => onOpen(p)}
            className="m-0 cursor-pointer border-0 bg-transparent p-0 text-start [color:inherit] [font:inherit] after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-[var(--color-focus-ring)]"
          >
            {name}
          </button>
        </h3>
        {!isAr && p.nameAr && <p className="text-sm text-black/40" dir="rtl" lang="ar">{p.nameAr}</p>}
        {desc && !compact && <p className="mt-2 text-sm text-black/60 line-clamp-2">{desc}</p>}

        {(temp || (p.dietaryFlags && p.dietaryFlags.length > 0)) && (
          <ul className="mt-3 flex flex-wrap gap-1.5" role="list" aria-label={isAr ? 'النظام الغذائي' : 'Dietary'}>
            {temp && (
              <li className="rounded-full bg-[var(--color-brand-ivory,#FAF8F5)] px-2 py-0.5 text-xs text-[var(--color-brand-espresso,#10213B)] ring-1 ring-[var(--color-brand-sand,#E5DBD0)]">
                {temp[2]} {temp[isAr ? 1 : 0]}
              </li>
            )}
            {p.dietaryFlags?.map((f) => (
              <li key={f} className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800 ring-1 ring-emerald-200">
                {DIET_LABELS[f]?.[2]} {label(DIET_LABELS, f, isAr)}
              </li>
            ))}
          </ul>
        )}

        {p.allergens && p.allergens.length > 0 && !compact && (
          <p className="mt-3 text-xs text-amber-800">
            <span className="font-semibold">{isAr ? 'يحتوي على: ' : 'Contains: '}</span>
            {p.allergens.map((a) => label(ALLERGEN_LABELS, a, isAr)).join(isAr ? '، ' : ', ')}
          </p>
        )}

        {!compact && (
          <div className="relative z-10 mt-auto flex justify-end pt-3">
            <button
              type="button"
              onClick={() => onCompare(p._id)}
              aria-pressed={comparing}
              disabled={!comparing && compareFull}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition disabled:opacity-40 ${
                comparing
                  ? 'border-[var(--color-brand-espresso,#10213B)] bg-[var(--color-brand-espresso,#10213B)] text-white'
                  : 'border-black/10 text-[var(--color-brand-espresso,#10213B)] hover:border-[var(--color-brand-bronze,#9F633A)]'
              }`}
            >
              ⇄ {comparing ? (isAr ? 'في المقارنة' : 'Comparing') : isAr ? 'قارن' : 'Compare'}
            </button>
          </div>
        )}
      </div>

      {/* Above the card-wide click area */}
      <button
        type="button"
        onClick={() => onFav(p._id)}
        aria-pressed={fav}
        aria-label={`${isAr ? 'إضافة إلى المفضلة: ' : 'Favourite: '}${name}`}
        className="absolute top-3 end-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-lg shadow focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
        style={{ color: fav ? 'var(--color-error)' : 'var(--color-text-muted)' }}
      >
        <span aria-hidden>{fav ? '♥' : '♡'}</span>
      </button>
    </li>
  );
}
