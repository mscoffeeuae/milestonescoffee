'use client';

import { useEffect, useRef } from 'react';
import { TEMP_LABELS } from '@/lib/menu-meta';
import type { EnrichedProduct } from './menu-browser';
import { ALLERGEN_LABELS, DIET_LABELS, label, priceText } from './menu-labels';

/** Side-by-side table of up to 3 items. */
export function CompareDialog({
  items, isAr, onRemove, onClose,
}: { items: EnrichedProduct[]; isAr: boolean; onRemove: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  useEffect(() => {
    if (items.length === 0) ref.current?.close();
  }, [items.length]);

  const dash = '—';
  const rows: [string, (p: EnrichedProduct) => string][] = [
    [isAr ? 'السعر' : 'Price', (p) => (p.displayPriceAed != null ? priceText(p.displayPriceAed, isAr) : dash)],
    [isAr ? 'السعرات' : 'Calories', (p) => (p.kcal != null ? `${p.kcal} ${isAr ? 'سعرة' : 'kcal'}` : dash)],
    [isAr ? 'الكافيين' : 'Caffeine', (p) => (p.caffeineMg != null ? `${p.caffeineMg} ${isAr ? 'ملغ' : 'mg'}` : dash)],
    [isAr ? 'يُقدَّم' : 'Served', (p) => (p.temp ? `${TEMP_LABELS[p.temp][2]} ${TEMP_LABELS[p.temp][isAr ? 1 : 0]}` : dash)],
    [isAr ? 'النظام الغذائي' : 'Dietary', (p) => (p.dietaryFlags?.length ? p.dietaryFlags.map((f) => label(DIET_LABELS, f, isAr)).join(isAr ? '، ' : ', ') : dash)],
    [isAr ? 'مسببات الحساسية' : 'Allergens', (p) => (p.allergens?.length ? p.allergens.map((a) => label(ALLERGEN_LABELS, a, isAr)).join(isAr ? '، ' : ', ') : dash)],
  ];

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}
      aria-labelledby="ms-compare-title"
      className="m-auto border-0 w-[min(56rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-2rem)] overflow-auto rounded-3xl bg-white p-6 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="ms-compare-title" className="text-xl font-bold text-[var(--color-brand-espresso,#10213B)]">
          {isAr ? 'مقارنة الأصناف' : 'Compare items'}
        </h2>
        <button type="button" onClick={() => ref.current?.close()} aria-label={isAr ? 'إغلاق' : 'Close'} className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-brand-ivory,#FAF8F5)] text-xl">
          <span aria-hidden>×</span>
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-32 p-2 text-start text-black/50 font-medium"><span className="sr-only">{isAr ? 'الخاصية' : 'Detail'}</span></th>
              {items.map((p) => (
                <th key={p._id} scope="col" className="p-2 text-start align-top">
                  <span className="block font-bold text-[var(--color-brand-espresso,#10213B)]">{isAr ? p.nameAr : p.nameEn}</span>
                  <button type="button" onClick={() => onRemove(p._id)} className="mt-1 text-xs font-normal text-[var(--color-brand-bronze,#9F633A)] underline">
                    {isAr ? 'إزالة' : 'Remove'}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, get]) => (
              <tr key={name} className="border-t border-[var(--color-brand-sand,#E5DBD0)]">
                <th scope="row" className="p-2 text-start font-medium text-black/60">{name}</th>
                {items.map((p) => (
                  <td key={p._id} className="p-2 text-[var(--color-text-primary)]">{get(p)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </dialog>
  );
}
