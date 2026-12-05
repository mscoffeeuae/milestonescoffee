/**
 * Menu metadata shared by the public menu UI and the admin form.
 * Option values mirror apps/studio/src/schemas/documents/menu-product.ts.
 * When editors have not tagged an item, mood/daypart/temperature are inferred from its
 * name and category so the mood picker and "right now" row still work.
 */

export type Mood = 'energy' | 'sweet' | 'refreshing' | 'light' | 'comfort' | 'indulgent';
export type Daypart = 'morning' | 'afternoon' | 'evening';
export type ServingTemp = 'hot' | 'iced';

export const MOODS: readonly Mood[] = ['energy', 'sweet', 'refreshing', 'light', 'comfort', 'indulgent'];
export const DAYPARTS: readonly Daypart[] = ['morning', 'afternoon', 'evening'];
export const TEMPS: readonly ServingTemp[] = ['hot', 'iced'];

/** [English, Arabic, icon] */
export const MOOD_LABELS: Record<Mood, [string, string, string]> = {
  energy: ['Energy boost', 'دفعة طاقة', '⚡'],
  sweet: ['Something sweet', 'شيء حلو', '🍯'],
  refreshing: ['Refreshing', 'منعش', '🧊'],
  light: ['Light', 'خفيف', '🌿'],
  comfort: ['Comforting', 'دافئ ومريح', '☕'],
  indulgent: ['Treat myself', 'دلّل نفسك', '🍫'],
};
export const DAYPART_LABELS: Record<Daypart, [string, string]> = {
  morning: ['Morning', 'الصباح'],
  afternoon: ['Afternoon', 'بعد الظهر'],
  evening: ['Evening', 'المساء'],
};
export const TEMP_LABELS: Record<ServingTemp, [string, string, string]> = {
  hot: ['Hot', 'ساخن', '♨'],
  iced: ['Iced', 'مثلج', '❄'],
};

export interface MetaSource {
  nameEn: string;
  nameAr?: string | null;
  calories?: number | null;
  caffeineMg?: number | null;
  servingTemp?: string | null;
  moods?: string[] | null;
  dayparts?: string[] | null;
}

const has = (re: RegExp, s: string) => re.test(s);
const ICED = /(iced|ice |cold|frapp|shake|smoothie|slush|lemonade|mojito|frozen|مثلج|بارد)/i;
const HOT = /(espresso|latte|cappuccino|macchiato|americano|flat white|cortado|mocha|tea|hot|karak|turkish|arabic coffee|chocolate|ساخن|قهوة)/i;
const STRONG = /(espresso|americano|cold brew|double|ristretto|cortado|doppio|lungo)/i;
const SWEET = /(caramel|mocha|spanish|vanilla|honey|chocolate|date|cake|cookie|brownie|toffee|hazelnut|pistachio|saffron|syrup|dessert|سبانش|تمر)/i;
const COMFORT = /(latte|chocolate|tea|cappuccino|karak|flat white|soup)/i;
const INDULGENT = /(burger|cake|brownie|cheesecake|cookie|waffle|pancake|croissant|sandwich|fries|beef)/i;
const BREAKFAST = /(croissant|breakfast|egg|muffin|toast|bagel|oat|granola|manakish)/i;
const FOOD = /(burger|sandwich|salad|wrap|pasta|beef|chicken|panini|toast|cake|dessert)/i;

function list<T extends string>(raw: string[] | null | undefined, allowed: readonly T[]): T[] {
  return (raw ?? []).filter((x): x is T => (allowed as readonly string[]).includes(x));
}

export function servingTemp(p: MetaSource, categoryName = ''): ServingTemp | null {
  if (p.servingTemp === 'hot' || p.servingTemp === 'iced') return p.servingTemp;
  const s = `${p.nameEn} ${p.nameAr ?? ''} ${categoryName}`;
  if (has(ICED, s)) return 'iced';
  if (has(HOT, s)) return 'hot';
  return null;
}

export function moodsOf(p: MetaSource, categoryName = ''): Mood[] {
  const tagged = list(p.moods, MOODS);
  if (tagged.length) return tagged;
  const s = `${p.nameEn} ${p.nameAr ?? ''} ${categoryName}`;
  const t = servingTemp(p, categoryName);
  const out = new Set<Mood>();
  if ((p.caffeineMg ?? 0) >= 60 || has(STRONG, s)) out.add('energy');
  if (has(SWEET, s)) out.add('sweet');
  if (t === 'iced') out.add('refreshing');
  if (p.calories != null && p.calories < 150) out.add('light');
  if (t === 'hot' && has(COMFORT, s)) out.add('comfort');
  if ((p.calories ?? 0) > 400 || has(INDULGENT, s)) out.add('indulgent');
  return [...out];
}

export function daypartsOf(p: MetaSource, categoryName = ''): Daypart[] {
  const tagged = list(p.dayparts, DAYPARTS);
  if (tagged.length) return tagged;
  const s = `${p.nameEn} ${p.nameAr ?? ''} ${categoryName}`;
  const t = servingTemp(p, categoryName);
  const out = new Set<Daypart>();
  if (t === 'hot' || has(BREAKFAST, s)) out.add('morning');
  if (t === 'iced') out.add('afternoon');
  if (has(FOOD, s) || (t === 'hot' && !has(STRONG, s))) out.add('evening');
  return [...out];
}

/** Current daypart in UAE time. Call on the client only (avoids hydration mismatch). */
export function currentDaypart(now = new Date()): Daypart {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Dubai' }).format(now));
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 18) return 'afternoon';
  return 'evening';
}

/** Whole kcal, or null when missing/invalid. */
export function kcal(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
}
