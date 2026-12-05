import { readClient, writeClient } from './admin/sanity-client';
import { BRANCHES_FALLBACK } from './branches-fallback';

/**
 * Per-branch click counters (directions, call, WhatsApp, delivery apps), one Sanity
 * document per UAE day: { _type: 'branchClickDay', date, counts: { b_<slug>__<kind>: n } }.
 * Server-only.
 */
export const CLICK_KINDS = ['directions', 'call', 'whatsapp', 'talabat', 'deliveroo', 'careem', 'qr'] as const;
/** Pseudo-branch for menu QR codes printed without a branch. */
export const ALL_BRANCHES = 'all';
export type ClickKind = (typeof CLICK_KINDS)[number];

const SLUG_RE = /^[a-z0-9-]{1,80}$/;
export const counterKey = (slug: string, kind: ClickKind) => `b_${slug.replace(/-/g, '_')}__${kind}`;

/** YYYY-MM-DD in Asia/Dubai. */
export function uaeDate(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

// Known slugs (CMS + built-in list), refreshed every 10 minutes, so random slugs are ignored.
let known: { at: number; slugs: Set<string> } | null = null;
async function knownSlugs(): Promise<Set<string>> {
  if (known && Date.now() - known.at < 600_000) return known.slugs;
  const slugs = new Set<string>(BRANCHES_FALLBACK.map((b) => b.slug));
  try {
    const c = readClient();
    const cms = c ? await c.fetch<string[]>(`*[_type == "branch" && defined(slug.current)].slug.current`) : [];
    cms.forEach((s) => slugs.add(s));
  } catch {
    /* keep the built-in list */
  }
  known = { at: Date.now(), slugs };
  return slugs;
}

export async function recordClick(slug: string, kind: string): Promise<boolean> {
  if (!SLUG_RE.test(slug) || !(CLICK_KINDS as readonly string[]).includes(kind)) return false;
  const general = slug === ALL_BRANCHES && kind === 'qr';
  if (!general && !(await knownSlugs()).has(slug)) return false;
  const c = writeClient();
  if (!c) return false;
  const date = uaeDate();
  const id = `branchClicks.${date}`;
  const path = `counts.${counterKey(slug, kind as ClickKind)}`;
  await c
    .transaction()
    .createIfNotExists({ _id: id, _type: 'branchClickDay', date, counts: {} })
    .patch(id, (p) => p.setIfMissing({ [path]: 0 }).inc({ [path]: 1 }))
    .commit();
  return true;
}

export interface BranchClickTotals {
  slug: string;
  counts: Record<ClickKind, number>;
  total: number;
}

/** Totals per branch for the last `days` UAE days (today included), busiest first. */
export async function clickTotals(days: number): Promise<{ rows: BranchClickTotals[]; configured: boolean }> {
  const c = writeClient() ?? readClient(); // token read when available
  if (!c) return { rows: [], configured: false };
  const since = uaeDate(new Date(Date.now() - (days - 1) * 86_400_000));
  const docs = await c.fetch<{ counts?: Record<string, number> }[]>(
    `*[_type == "branchClickDay" && date >= $since]{counts}`,
    { since },
  );
  const bySlug = new Map<string, BranchClickTotals>();
  for (const d of docs) {
    for (const [k, n] of Object.entries(d.counts ?? {})) {
      const m = /^b_([a-z0-9_]+)__([a-z]+)$/.exec(k);
      if (!m || !(CLICK_KINDS as readonly string[]).includes(m[2]!) || typeof n !== 'number') continue;
      const slug = m[1]!.replace(/_/g, '-');
      const row = bySlug.get(slug) ?? { slug, counts: Object.fromEntries(CLICK_KINDS.map((x) => [x, 0])) as Record<ClickKind, number>, total: 0 };
      row.counts[m[2] as ClickKind] += n;
      row.total += n;
      bySlug.set(slug, row);
    }
  }
  return { rows: [...bySlug.values()].sort((a, b) => b.total - a.total), configured: true };
}
