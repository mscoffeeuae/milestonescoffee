import { readClient, writeClient } from './sanity-client';
import { getSnapshot, type AdminSnapshot } from './data';
import { listOffers, type AdminOffer } from './offers-data';
import { listActivity, type ActivityEntry } from './activity';
import { getHealth, type HealthGroup } from './health';
import { CLICK_KINDS, uaeDate, type ClickKind } from '../branch-clicks';

/** Everything the admin dashboard shows, fetched in parallel. Never throws. */

export const CALORIE_DEADLINE = '2027-06-01'; // Abu Dhabi menu calorie labelling

export interface MenuStats {
  total: number;
  active: number;
  categories: number;
  withPhoto: number;
  withCalories: number;
  withArabic: number;
  featured: number;
  isNew: number;
}

export interface EngagementDay { date: string; total: number }

export interface Engagement {
  configured: boolean;
  days: EngagementDay[]; // current period, oldest first, zero-filled
  total: number;
  previous: number; // the period before, same length
  byKind: Record<ClickKind, number>;
  topBranches: { slug: string; total: number }[];
}

export interface Dashboard {
  snap: AdminSnapshot;
  menu: MenuStats | null;
  offers: AdminOffer[];
  engagement: Engagement;
  activity: ActivityEntry[];
  health: HealthGroup[];
}

const EMPTY_KINDS = () => Object.fromEntries(CLICK_KINDS.map((k) => [k, 0])) as Record<ClickKind, number>;

async function menuStats(): Promise<MenuStats | null> {
  const c = readClient();
  if (!c) return null;
  try {
    return await c.fetch<MenuStats>(`{
      "total": count(*[_type == "menuProduct"]),
      "active": count(*[_type == "menuProduct" && isActive == true]),
      "categories": count(*[_type == "menuCategory" && isActive == true]),
      "withPhoto": count(*[_type == "menuProduct" && isActive == true && defined(productImage.asset)]),
      "withCalories": count(*[_type == "menuProduct" && isActive == true && defined(calories)]),
      "withArabic": count(*[_type == "menuProduct" && isActive == true && defined(nameAr) && nameAr != ""]),
      "featured": count(*[_type == "menuProduct" && isActive == true && isFeatured == true]),
      "isNew": count(*[_type == "menuProduct" && isActive == true && isNew == true])
    }`);
  } catch (err) {
    console.error('[admin/dashboard] menu stats failed', err instanceof Error ? err.message : err);
    return null;
  }
}

/** Branch taps (directions, call, WhatsApp, delivery apps, menu QR) for `days` UAE days and the period before. */
export async function engagement(days = 30): Promise<Engagement> {
  const c = writeClient() ?? readClient();
  const empty: Engagement = { configured: Boolean(c), days: [], total: 0, previous: 0, byKind: EMPTY_KINDS(), topBranches: [] };
  const dates = Array.from({ length: days }, (_, i) => uaeDate(new Date(Date.now() - (days - 1 - i) * 86_400_000)));
  empty.days = dates.map((date) => ({ date, total: 0 }));
  if (!c) return empty;
  const prevStart = uaeDate(new Date(Date.now() - (2 * days - 1) * 86_400_000));
  try {
    const docs = await c.fetch<{ date: string; counts?: Record<string, number> }[]>(
      `*[_type == "branchClickDay" && date >= $from]{date, counts}`,
      { from: prevStart },
    );
    const byDate = new Map(empty.days.map((d) => [d.date, d]));
    const byKind = EMPTY_KINDS();
    const byBranch = new Map<string, number>();
    let total = 0;
    let previous = 0;
    for (const d of docs) {
      for (const [k, n] of Object.entries(d.counts ?? {})) {
        const m = /^b_([a-z0-9_]+)__([a-z]+)$/.exec(k);
        if (!m || typeof n !== 'number' || !(CLICK_KINDS as readonly string[]).includes(m[2]!)) continue;
        const day = byDate.get(d.date);
        if (!day) {
          if (d.date < dates[0]!) previous += n;
          continue;
        }
        day.total += n;
        total += n;
        byKind[m[2] as ClickKind] += n;
        const slug = m[1]!.replace(/_/g, '-');
        byBranch.set(slug, (byBranch.get(slug) ?? 0) + n);
      }
    }
    return {
      configured: true,
      days: empty.days,
      total,
      previous,
      byKind,
      topBranches: [...byBranch.entries()].map(([slug, t]) => ({ slug, total: t })).sort((a, b) => b.total - a.total).slice(0, 6),
    };
  } catch (err) {
    console.error('[admin/dashboard] engagement failed', err instanceof Error ? err.message : err);
    return empty;
  }
}

export async function getDashboard(): Promise<Dashboard> {
  const snapP = getSnapshot();
  const [snap, health, menu, offers, eng, act] = await Promise.all([
    snapP,
    getHealth(snapP),
    menuStats(),
    listOffers(),
    engagement(30),
    listActivity({ limit: 8 }).catch(() => ({ entries: [] as ActivityEntry[], total: 0 })),
  ]);
  return { snap, menu, offers, engagement: eng, activity: act.entries, health: health.groups };
}

/** Whole days from today (UAE) until an ISO date; negative when past. */
export function daysUntil(isoDate: string, from = new Date()): number {
  const today = new Date(`${uaeDate(from)}T00:00:00Z`).getTime();
  return Math.round((new Date(`${isoDate}T00:00:00Z`).getTime() - today) / 86_400_000);
}

/** Percentage change vs the previous period; null when there is nothing to compare with. */
export function pctChange(now: number, before: number): number | null {
  if (before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}
