'use client';

import { useEffect, useRef } from 'react';
import { CmsImage } from '@/components/media/cms-image';
import { MOOD_LABELS, TEMP_LABELS } from '@/lib/menu-meta';
import type { EnrichedProduct } from './menu-browser';
import { ALLERGEN_LABELS, DIET_LABELS, label, priceText } from './menu-labels';

/** Full item details in a native modal dialog (focus trap, Esc and backdrop close built in). */
export function ItemSheet({
  item, isAr, locale, fav, onFav, comparing, onCompare, compareFull, onClose,
}: {
  item: EnrichedProduct;
  isAr: boolean;
  locale: 'en' | 'ar';
  fav: boolean;
  onFav: (id: string) => void;
  comparing: boolean;
  onCompare: (id: string) => void;
  compareFull: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const name = isAr ? item.nameAr : item.nameEn;
  const desc = isAr ? item.descriptionAr || item.descriptionEn : item.descriptionEn;
  const temp = item.temp ? TEMP_LABELS[item.temp] : null;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}
      aria-labelledby="ms-item-title"
      className="ms-item-sheet m-auto border-0 w-[min(40rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-2rem)] overflow-hidden rounded-3xl bg-white p-0 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <div
          className="relative h-56 shrink-0 bg-gradient-to-br from-[var(--color-brand-espresso,#10213B)] to-[var(--color-brand-bronze,#9F633A)] sm:h-72"
          style={{ viewTransitionName: 'ms-item-media' }}
        >
          {item.productImage?.asset?.url ? (
            <CmsImage image={item.productImage} alt={name} sizes="640px" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden className="absolute inset-0 flex items-center justify-center p-8 text-center">
              <span className="line-clamp-3 font-[family-name:var(--font-heading)] text-3xl font-bold uppercase leading-tight tracking-[0.08em] text-[var(--color-brand-gold,#C9A86C)] sm:text-4xl">
                {name}
              </span>
            </span>
          )}
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="absolute top-3 end-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-xl text-[var(--color-brand-espresso,#10213B)] shadow"
          >
            <span aria-hidden>×</span>
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--color-brand-bronze,#9F633A)]">
                {item.catName}
              </p>
              <h2 id="ms-item-title" className="mt-1 text-2xl font-bold text-[var(--color-brand-espresso,#10213B)]">{name}</h2>
              {!isAr && item.nameAr && <p className="w-fit text-sm text-black/45" dir="rtl" lang="ar">{item.nameAr}</p>}
            </div>
            {item.displayPriceAed != null && (
              <p className="shrink-0 text-xl font-bold text-[var(--color-brand-espresso,#10213B)]">{priceText(item.displayPriceAed, isAr)}</p>
            )}
          </div>

          {desc && <p className="mt-3 text-black/70">{desc}</p>}

          <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-[var(--color-brand-ivory,#FAF8F5)] p-3 ring-1 ring-[var(--color-brand-sand,#E5DBD0)]">
              <dt className="text-xs text-black/50">{isAr ? 'السعرات' : 'Calories'}</dt>
              <dd className="mt-1 font-bold text-[var(--color-brand-espresso,#10213B)]">
                {item.kcal != null ? `${item.kcal} ${isAr ? 'سعرة' : 'kcal'}` : '—'}
              </dd>
            </div>
            <div className="rounded-2xl bg-[var(--color-brand-ivory,#FAF8F5)] p-3 ring-1 ring-[var(--color-brand-sand,#E5DBD0)]">
              <dt className="text-xs text-black/50">{isAr ? 'الكافيين' : 'Caffeine'}</dt>
              <dd className="mt-1 font-bold text-[var(--color-brand-espresso,#10213B)]">
                {item.caffeineMg != null ? `${item.caffeineMg} ${isAr ? 'ملغ' : 'mg'}` : '—'}
              </dd>
            </div>
            <div className="rounded-2xl bg-[var(--color-brand-ivory,#FAF8F5)] p-3 ring-1 ring-[var(--color-brand-sand,#E5DBD0)]">
              <dt className="text-xs text-black/50">{isAr ? 'يُقدَّم' : 'Served'}</dt>
              <dd className="mt-1 font-bold text-[var(--color-brand-espresso,#10213B)]">
                {temp ? `${temp[2]} ${temp[isAr ? 1 : 0]}` : '—'}
              </dd>
            </div>
          </dl>

          {item.moodList.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-1.5" role="list" aria-label={isAr ? 'المزاج' : 'Good for'}>
              {item.moodList.map((m) => (
                <li key={m} className="rounded-full bg-[var(--color-brand-ivory,#FAF8F5)] px-2.5 py-1 text-xs text-[var(--color-brand-espresso,#10213B)] ring-1 ring-[var(--color-brand-sand,#E5DBD0)]">
                  {MOOD_LABELS[m][2]} {MOOD_LABELS[m][isAr ? 1 : 0]}
                </li>
              ))}
            </ul>
          )}

          {item.dietaryFlags && item.dietaryFlags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5" role="list" aria-label={isAr ? 'النظام الغذائي' : 'Dietary'}>
              {item.dietaryFlags.map((f) => (
                <li key={f} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800 ring-1 ring-emerald-200">
                  {DIET_LABELS[f]?.[2]} {label(DIET_LABELS, f, isAr)}
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-sm text-amber-900">
            <span className="font-semibold">{isAr ? 'مسببات الحساسية: ' : 'Allergens: '}</span>
            {item.allergens && item.allergens.length > 0
              ? item.allergens.map((a) => label(ALLERGEN_LABELS, a, isAr)).join(isAr ? '، ' : ', ')
              : isAr ? 'لم تُذكر — اسأل فريق الفرع' : 'None listed — please ask our team'}
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onFav(item._id)}
              aria-pressed={fav}
              className="rounded-full border border-[var(--color-brand-espresso,#10213B)] px-4 py-2 text-sm font-semibold text-[var(--color-brand-espresso,#10213B)] hover:bg-[var(--color-brand-espresso,#10213B)] hover:text-white"
            >
              {fav ? '♥' : '♡'} {fav ? (isAr ? 'في المفضلة' : 'Saved') : isAr ? 'أضف للمفضلة' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => onCompare(item._id)}
              aria-pressed={comparing}
              disabled={!comparing && compareFull}
              className="rounded-full border border-[var(--color-brand-espresso,#10213B)] px-4 py-2 text-sm font-semibold text-[var(--color-brand-espresso,#10213B)] hover:bg-[var(--color-brand-espresso,#10213B)] hover:text-white disabled:opacity-40"
            >
              ⇄ {comparing ? (isAr ? 'إزالة من المقارنة' : 'Remove from compare') : isAr ? 'قارن' : 'Compare'}
            </button>
            <a
              href={`/${locale}/locations`}
              className="no-underline rounded-full bg-[var(--color-brand-espresso,#10213B)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--color-brand-bronze,#9F633A)]"
            >
              📍 {isAr ? 'أقرب فرع' : 'Find nearest branch'}
            </a>
          </div>
        </div>
      </div>
    </dialog>
  );
}
