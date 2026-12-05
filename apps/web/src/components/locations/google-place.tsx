import type { PlaceInfo } from '@/lib/google-places';

const AMENITY: Record<string, [string, string, string]> = {
  'outdoor-seating': ['Outdoor seating', 'جلسات خارجية', '🌴'],
  'good-for-children': ['Good for kids', 'مناسب للأطفال', '🧒'],
  desserts: ['Desserts', 'حلويات', '🍰'],
  breakfast: ['Breakfast', 'فطور', '🥐'],
  'wheelchair-entrance': ['Wheelchair-accessible entrance', 'مدخل لذوي الهمم', '♿'],
  'wheelchair-parking': ['Wheelchair-accessible parking', 'مواقف لذوي الهمم', '♿'],
  'free-parking': ['Free parking', 'مواقف مجانية', '🅿'],
};

function Stars({ value, label }: { value: number; label: string }) {
  const full = Math.round(value);
  return (
    <span role="img" aria-label={label} className="tracking-tight text-amber-500">
      {'★'.repeat(full)}
      <span className="text-black/15">{'★'.repeat(5 - full)}</span>
    </span>
  );
}

function fmtDate(iso: string, isAr: boolean) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(isAr ? 'ar-AE' : 'en-AE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y!, (m ?? 1) - 1, d)),
  );
}

/** Holiday / special hours from Google (next 7 days). Sidebar. */
export function GoogleSpecialHours({ place, isAr }: { place: PlaceInfo; isAr: boolean }) {
  if (!place.specialDays.length) return null;
  return (
    <section className="ms-surface ms-pad ring-2 ring-amber-300" aria-labelledby="special-h">
      <h2 id="special-h" className="mb-2 text-lg font-bold text-[var(--color-brand-espresso,#10213B)]">
        {isAr ? 'ساعات خاصة هذا الأسبوع' : 'Special hours this week'}
      </h2>
      <ul role="list" className="space-y-1 text-sm">
        {place.specialDays.map((d) => (
          <li key={d.date} className="flex justify-between gap-3">
            <span>{fmtDate(d.date, isAr)}</span>
            <span dir="ltr" className="font-semibold tabular-nums">{d.hours ?? (isAr ? 'مغلق' : 'Closed')}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-black/50">{isAr ? 'المصدر: Google' : 'Source: Google'}</p>
    </section>
  );
}

/** Rating, recent reviews and amenities from Google, with required attribution. Main column. */
export function GooglePlace({ place, isAr }: { place: PlaceInfo; isAr: boolean }) {
  const hasRating = place.rating != null && place.ratingCount > 0;
  if (!hasRating && !place.reviews.length && !place.amenities.length) return null;
  return (
    <section aria-labelledby="google-h" className="ms-surface ms-pad">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 id="google-h" className="text-xl font-bold text-[var(--color-brand-espresso,#10213B)]">
          {isAr ? 'آراء الزوار' : 'What visitors say'}
        </h2>
        {hasRating && (
          <p className="flex items-center gap-2 text-sm">
            <span className="text-2xl font-bold text-[var(--color-brand-espresso,#10213B)]">{place.rating!.toFixed(1)}</span>
            <Stars value={place.rating!} label={isAr ? `${place.rating!.toFixed(1)} من 5` : `${place.rating!.toFixed(1)} out of 5`} />
            <span className="text-black/50">({place.ratingCount.toLocaleString(isAr ? 'ar-AE' : 'en-AE')})</span>
          </p>
        )}
      </div>

      {place.reviews.length > 0 && (
        <ul role="list" className="grid gap-4 md:grid-cols-2">
          {place.reviews.map((r, i) => (
            <li key={i} className="rounded-xl bg-[var(--color-brand-ivory,#FAF8F5)] p-4 ring-1 ring-black/5">
              <div className="flex items-center gap-2">
                {r.authorPhoto && (
                  // Google author photo: plain <img> (hosted by Google, not optimised by Next)
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.authorPhoto} alt="" width={28} height={28} loading="lazy" referrerPolicy="no-referrer" className="h-7 w-7 rounded-full" />
                )}
                <span className="min-w-0 text-sm">
                  {r.authorUri ? (
                    <a href={r.authorUri} target="_blank" rel="noopener noreferrer" className="block truncate font-semibold text-[var(--color-brand-espresso,#10213B)] no-underline hover:underline">{r.author}</a>
                  ) : (
                    <span className="block truncate font-semibold text-[var(--color-brand-espresso,#10213B)]">{r.author}</span>
                  )}
                  <span className="text-xs text-black/50">
                    <Stars value={r.rating} label={`${r.rating}/5`} /> · {r.relativeTime}
                  </span>
                </span>
              </div>
              <p className="mt-2 line-clamp-5 text-sm text-black/70" dir="auto">{r.text}</p>
            </li>
          ))}
        </ul>
      )}

      {place.amenities.length > 0 && (
        <ul role="list" className="mt-4 flex flex-wrap gap-2" aria-label={isAr ? 'المرافق' : 'Amenities'}>
          {place.amenities.map((a) => (
            <li key={a} className="rounded-full bg-[var(--color-brand-ivory,#FAF8F5)] px-3 py-1 text-sm text-[var(--color-brand-espresso,#10213B)] ring-1 ring-black/10">
              <span aria-hidden>{AMENITY[a]?.[2]}</span> {AMENITY[a]?.[isAr ? 1 : 0] ?? a}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-black/50">
        <span>{isAr ? 'التقييمات والمراجعات من Google' : 'Ratings and reviews from Google'}</span>
        {place.mapsUri && (
          <a href={place.mapsUri} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--color-brand-bronze,#9F633A)] no-underline hover:underline">
            {isAr ? 'اقرأ كل المراجعات على Google ↗' : 'Read all reviews on Google ↗'}
          </a>
        )}
      </p>
    </section>
  );
}
