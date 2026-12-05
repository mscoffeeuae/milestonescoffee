/**
 * Google Places API (New) — Place Details for branch pages. Server-only.
 * Off unless GOOGLE_MAPS_API_KEY is set. Each place is cached for 24 hours and fetched in
 * one language, so 25 branches cost ~750 requests/month.
 * Display rules: show Google attribution and each review's author attribution.
 */

const FIELDS = [
  'id', 'rating', 'userRatingCount', 'reviews', 'googleMapsUri', 'businessStatus',
  'currentOpeningHours', 'regularOpeningHours', 'nationalPhoneNumber', 'formattedAddress',
  'outdoorSeating', 'goodForChildren', 'servesDessert', 'servesBreakfast', 'accessibilityOptions', 'parkingOptions',
].join(',');

export interface PlaceReview {
  rating: number;
  text: string;
  relativeTime: string;
  author: string;
  authorUri: string | null;
  authorPhoto: string | null;
}

export interface SpecialDay {
  date: string; // YYYY-MM-DD
  hours: string | null; // "10:00–22:00", null = closed
}

export interface PlaceInfo {
  rating: number | null;
  ratingCount: number;
  reviews: PlaceReview[];
  mapsUri: string | null;
  businessStatus: string | null;
  phone: string | null;
  address: string | null;
  specialDays: SpecialDay[];
  /** Google weekday text, Monday first, e.g. "Monday: 6:30 AM – 11:30 PM". */
  weekdayText: string[];
  amenities: string[]; // keys: outdoor-seating, good-for-children, desserts, breakfast, wheelchair-entrance, wheelchair-parking, free-parking
}

export const placesConfigured = () => Boolean(process.env['GOOGLE_MAPS_API_KEY']);

/** Place ID from a Google Maps link (`place_id:ChIJ…` or `query_place_id=ChIJ…`). */
export function placeIdFromUrl(url: string | null | undefined): string | null {
  const m = url ? /place_id[:=]([A-Za-z0-9_-]{10,})/.exec(url) : null;
  return m ? m[1]! : null;
}

type Pt = { date?: { year: number; month: number; day: number }; hour?: number; minute?: number };
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: NonNullable<Pt['date']>) => `${d.year}-${pad(d.month)}-${pad(d.day)}`;
const hm = (p: Pt) => `${pad(p.hour ?? 0)}:${pad(p.minute ?? 0)}`;

interface RawPlace {
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  businessStatus?: string;
  nationalPhoneNumber?: string;
  formattedAddress?: string;
  reviews?: {
    rating?: number;
    text?: { text?: string };
    originalText?: { text?: string };
    relativePublishTimeDescription?: string;
    authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
  }[];
  currentOpeningHours?: { periods?: { open?: Pt; close?: Pt }[]; specialDays?: { date?: NonNullable<Pt['date']> }[] };
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  outdoorSeating?: boolean;
  goodForChildren?: boolean;
  servesDessert?: boolean;
  servesBreakfast?: boolean;
  accessibilityOptions?: { wheelchairAccessibleEntrance?: boolean; wheelchairAccessibleParking?: boolean };
  parkingOptions?: { freeParkingLot?: boolean; freeStreetParking?: boolean };
}

export function toPlaceInfo(r: RawPlace): PlaceInfo {
  const periods = r.currentOpeningHours?.periods ?? [];
  const specialDays = (r.currentOpeningHours?.specialDays ?? []).flatMap((s) => {
    if (!s.date) return [];
    const date = ymd(s.date);
    const p = periods.find((x) => x.open?.date && ymd(x.open.date) === date);
    return [{ date, hours: p?.open && p.close ? `${hm(p.open)}–${hm(p.close)}` : null }];
  });
  const amenities = [
    r.outdoorSeating && 'outdoor-seating',
    r.goodForChildren && 'good-for-children',
    r.servesDessert && 'desserts',
    r.servesBreakfast && 'breakfast',
    r.accessibilityOptions?.wheelchairAccessibleEntrance && 'wheelchair-entrance',
    r.accessibilityOptions?.wheelchairAccessibleParking && 'wheelchair-parking',
    (r.parkingOptions?.freeParkingLot || r.parkingOptions?.freeStreetParking) && 'free-parking',
  ].filter((x): x is string => typeof x === 'string');
  return {
    rating: typeof r.rating === 'number' ? r.rating : null,
    ratingCount: r.userRatingCount ?? 0,
    reviews: (r.reviews ?? []).slice(0, 5).map((v) => ({
      rating: v.rating ?? 0,
      text: (v.originalText?.text ?? v.text?.text ?? '').slice(0, 600),
      relativeTime: v.relativePublishTimeDescription ?? '',
      author: v.authorAttribution?.displayName ?? 'Google user',
      authorUri: v.authorAttribution?.uri ?? null,
      authorPhoto: v.authorAttribution?.photoUri ?? null,
    })).filter((v) => v.text),
    mapsUri: r.googleMapsUri ?? null,
    businessStatus: r.businessStatus ?? null,
    phone: r.nationalPhoneNumber ?? null,
    address: r.formattedAddress ?? null,
    specialDays,
    weekdayText: r.regularOpeningHours?.weekdayDescriptions ?? [],
    amenities,
  };
}

/** Never throws; null when not configured, unknown or failing. */
export async function getPlace(placeId: string | null): Promise<PlaceInfo | null> {
  const key = process.env['GOOGLE_MAPS_API_KEY'];
  if (!key || !placeId || !/^[A-Za-z0-9_-]{10,}$/.test(placeId)) return null;
  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}?languageCode=en&regionCode=AE`, {
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS },
      next: { revalidate: 86_400, tags: ['google-places'] },
    });
    if (!res.ok) {
      console.error('[google-places] request failed', res.status, placeId);
      return null;
    }
    return toPlaceInfo((await res.json()) as RawPlace);
  } catch (err) {
    console.error('[google-places] error', err instanceof Error ? err.message : err);
    return null;
  }
}
