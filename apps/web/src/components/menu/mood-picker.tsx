'use client';

import { useMemo, useState } from 'react';
import { MOOD_LABELS, TEMP_LABELS, type Mood, type ServingTemp } from '@/lib/menu-meta';
import type { EnrichedProduct } from './menu-browser';
import { priceText } from './menu-labels';

/** "What are you in the mood for?" — pick moods (and hot/iced), get up to 3 suggestions. */
export function MoodPicker({ items, isAr, onOpen }: { items: EnrichedProduct[]; isAr: boolean; onOpen: (p: EnrichedProduct) => void }) {
  const [moods, setMoods] = useState<Mood[]>([]);
  const [temp, setTemp] = useState<ServingTemp | null>(null);

  const available = useMemo(() => {
    const s = new Set<Mood>();
    items.forEach((p) => p.moodList.forEach((m) => s.add(m)));
    return (Object.keys(MOOD_LABELS) as Mood[]).filter((m) => s.has(m));
  }, [items]);
  const temps = useMemo(() => (['hot', 'iced'] as ServingTemp[]).filter((t) => items.some((p) => p.temp === t)), [items]);

  const picks = useMemo(() => {
    if (!moods.length && !temp) return [];
    return items
      .filter((p) => !temp || p.temp === temp)
      .map((p) => ({ p, score: moods.filter((m) => p.moodList.includes(m)).length * 10 + (p.isFeatured ? 2 : 0) + (p.isNew ? 1 : 0) }))
      .filter((x) => !moods.length || x.score >= 10)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.p);
  }, [items, moods, temp]);

  if (available.length < 2) return null;

  const chip = (on: boolean) =>
    `rounded-full border px-3.5 py-2 text-sm font-medium transition ${
      on
        ? 'border-[var(--color-brand-gold,#C9A86C)] bg-[var(--color-brand-gold,#C9A86C)] text-[var(--color-brand-espresso,#10213B)]'
        : 'border-white/25 bg-white/5 text-white hover:border-[var(--color-brand-gold,#C9A86C)]'
    }`;

  return (
    <section aria-labelledby="mood-h" className="rounded-3xl bg-[var(--color-brand-espresso,#10213B)] p-6 text-white md:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-brand-gold,#C9A86C)]">{isAr ? 'لا تعرف ماذا تطلب؟' : 'Not sure what to order?'}</p>
      <h2 id="mood-h" className="mt-1 text-2xl font-bold" style={{ color: '#fff' }}>
        {isAr ? 'ما الذي يناسب مزاجك؟' : 'What are you in the mood for?'}
      </h2>
      <div className="mt-5 flex flex-wrap gap-2">
        {available.map((m) => (
          <button key={m} type="button" aria-pressed={moods.includes(m)} className={chip(moods.includes(m))}
            onClick={() => setMoods((v) => (v.includes(m) ? v.filter((x) => x !== m) : [...v, m]))}>
            <span aria-hidden>{MOOD_LABELS[m][2]}</span> {MOOD_LABELS[m][isAr ? 1 : 0]}
          </button>
        ))}
        {temps.length > 1 && <span aria-hidden className="mx-1 self-center text-white/30">|</span>}
        {temps.length > 1 && temps.map((t) => (
          <button key={t} type="button" aria-pressed={temp === t} className={chip(temp === t)} onClick={() => setTemp((v) => (v === t ? null : t))}>
            <span aria-hidden>{TEMP_LABELS[t][2]}</span> {TEMP_LABELS[t][isAr ? 1 : 0]}
          </button>
        ))}
      </div>

      <div aria-live="polite">
        {(moods.length > 0 || temp) && (
          picks.length > 0 ? (
            <ul className="mt-6 grid gap-3 sm:grid-cols-3" role="list">
              {picks.map((p, i) => (
                <li key={p._id}>
                  <button type="button" onClick={() => onOpen(p)}
                    className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-start text-[var(--color-brand-espresso,#10213B)] transition hover:-translate-y-0.5 hover:shadow-lg">
                    <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-ivory,#FAF8F5)] font-bold text-[var(--color-brand-bronze,#9F633A)]">{i + 1}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{isAr ? p.nameAr : p.nameEn}</span>
                      <span className="block text-xs text-black/55">
                        {[p.displayPriceAed != null ? priceText(p.displayPriceAed, isAr) : null, p.kcal != null ? `${p.kcal} ${isAr ? 'سعرة' : 'kcal'}` : null].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-sm text-white/70">{isAr ? 'لا توجد اقتراحات لهذا المزيج — جرّب خياراً آخر.' : 'Nothing matches that mix yet — try another combination.'}</p>
          )
        )}
      </div>
    </section>
  );
}
