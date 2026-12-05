import type { SanityClient } from '@sanity/client';
import { BRANCHES_FALLBACK } from '@/lib/branches-fallback';
import { readClient, writeClient } from './sanity-client';
import { uploadOptimised, type ImageFile } from './menu-data';

/**
 * Branch create/edit for the web admin. Server-only. Writes plain published `branch`
 * documents matching apps/studio/src/schemas/documents/branch.ts.
 */

export const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
export type Day = (typeof DAYS)[number];

export const DAY_LABELS: Record<Day, { en: string; ar: string }> = {
  monday: { en: 'Monday', ar: 'الاثنين' },
  tuesday: { en: 'Tuesday', ar: 'الثلاثاء' },
  wednesday: { en: 'Wednesday', ar: 'الأربعاء' },
  thursday: { en: 'Thursday', ar: 'الخميس' },
  friday: { en: 'Friday', ar: 'الجمعة' },
  saturday: { en: 'Saturday', ar: 'السبت' },
  sunday: { en: 'Sunday', ar: 'الأحد' },
};

// Mirrors the Studio schema option list.
export const SERVICE_OPTIONS = [
  { value: 'dine-in', en: 'Dine in', ar: 'تناول في المكان' },
  { value: 'takeaway', en: 'Takeaway', ar: 'سفري' },
  { value: 'drive-through', en: 'Drive-through', ar: 'خدمة السيارات' },
  { value: 'delivery', en: 'Delivery', ar: 'توصيل' },
  { value: 'wifi', en: 'WiFi', ar: 'واي فاي' },
  { value: 'prayer-room', en: 'Prayer room', ar: 'مصلى' },
  { value: 'parking', en: 'Parking', ar: 'مواقف' },
  { value: 'accessible', en: 'Accessible', ar: 'مناسب لذوي الإعاقة' },
] as const;

export const EMIRATES = ['abu-dhabi', 'dubai', 'sharjah', 'ajman', 'umm-al-quwain', 'ras-al-khaimah', 'fujairah'] as const;

export type DayHours = { open: string; close: string; closed: boolean };
export type WeekHours = Record<Day, DayHours>;

export interface BranchDetail {
  _id: string;
  nameEn: string;
  nameAr: string | null;
  slug: string | null;
  isActive: boolean;
  emirate: string | null;
  addressEn: string | null;
  addressAr: string | null;
  googleMapsUrl: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  whatsapp: string | null;
  talabatUrl: string | null;
  deliverooUrl: string | null;
  careemUrl: string | null;
  services: string[];
  hours: WeekHours;
  openingHoursNoteEn: string | null;
  openingHoursNoteAr: string | null;
  heroUrl: string | null;
  galleryCount: number;
}

export interface BranchInput {
  nameEn: string;
  nameAr: string;
  isActive: boolean;
  emirate: string;
  addressEn: string;
  addressAr: string;
  googleMapsUrl: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  whatsapp: string;
  talabatUrl: string;
  deliverooUrl: string;
  careemUrl: string;
  services: string[];
  hours: WeekHours;
  openingHoursNoteEn: string;
  openingHoursNoteAr: string;
}

export const ID_RE = /^[\w.-]{1,128}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const emptyWeek = (): WeekHours =>
  Object.fromEntries(DAYS.map((d) => [d, { open: '', close: '', closed: false }])) as WeekHours;

function hoursFrom(raw: Record<string, unknown> | null | undefined): WeekHours {
  const w = emptyWeek();
  if (!raw) return w;
  for (const d of DAYS) {
    const o = raw[`${d}Open`];
    const c = raw[`${d}Close`];
    w[d] = { open: typeof o === 'string' ? o : '', close: typeof c === 'string' ? c : '', closed: raw[`${d}Closed`] === true };
  }
  return w;
}

/** Stored shape of the `openingHours` object; days with no times and not closed are left out. */
export function hoursDoc(w: WeekHours): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = { _type: 'openingHours' };
  for (const d of DAYS) {
    const h = w[d];
    out[`${d}Closed`] = h.closed;
    if (!h.closed && h.open && h.close) {
      out[`${d}Open`] = h.open;
      out[`${d}Close`] = h.close;
    }
  }
  return out;
}

function need(): SanityClient {
  const c = writeClient();
  if (!c) throw new Error('write-not-configured');
  return c;
}

const DETAIL = `{
  _id, nameEn, nameAr, "slug": slug.current, isActive, emirate, addressEn, addressAr, googleMapsUrl,
  "lat": coordinates.lat, "lng": coordinates.lng, phone, whatsapp, talabatUrl, deliverooUrl, careemUrl, services, openingHours,
  openingHoursNoteEn, openingHoursNoteAr, "heroUrl": heroImage.asset->url, "galleryCount": count(galleryImages)
}`;

export async function getBranch(id: string): Promise<BranchDetail | null> {
  if (!ID_RE.test(id)) return null;
  const c = readClient();
  if (!c) return null;
  try {
    const r = await c.fetch<(Omit<BranchDetail, 'hours' | 'services' | 'isActive' | 'galleryCount'> & {
      openingHours?: Record<string, unknown> | null; services?: string[] | null; isActive?: boolean | null; galleryCount?: number | null;
    }) | null>(`*[_type == "branch" && _id == $id][0]${DETAIL}`, { id });
    if (!r) return null;
    const { openingHours, ...rest } = r;
    return { ...rest, isActive: r.isActive === true, services: r.services ?? [], galleryCount: r.galleryCount ?? 0, hours: hoursFrom(openingHours) };
  } catch (err) {
    console.error('[admin/branches] read failed', err instanceof Error ? err.message : err);
    return null;
  }
}

function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/milestones?\s*coffee/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'branch';
}

function fieldsOf(i: BranchInput) {
  const set: Record<string, unknown> = {
    nameEn: i.nameEn,
    nameAr: i.nameAr,
    isActive: i.isActive,
    emirate: i.emirate,
    services: i.services,
    openingHours: hoursDoc(i.hours),
  };
  const unset: string[] = [];
  const opt = (k: string, v: string) => (v ? (set[k] = v) : unset.push(k));
  opt('addressEn', i.addressEn);
  opt('addressAr', i.addressAr);
  opt('googleMapsUrl', i.googleMapsUrl);
  opt('phone', i.phone);
  opt('whatsapp', i.whatsapp);
  opt('talabatUrl', i.talabatUrl);
  opt('deliverooUrl', i.deliverooUrl);
  opt('careemUrl', i.careemUrl);
  opt('openingHoursNoteEn', i.openingHoursNoteEn);
  opt('openingHoursNoteAr', i.openingHoursNoteAr);
  if (i.lat != null && i.lng != null) set['coordinates'] = { lat: i.lat, lng: i.lng };
  else unset.push('coordinates');
  return { set, unset };
}

/** Create (no id) or update. `hero`: new main photo; `removeHero`: clear it. Returns the document id. */
export async function saveBranch(id: string | null, input: BranchInput, hero: ImageFile | null, removeHero: boolean): Promise<string> {
  const c = need();
  const { set, unset } = fieldsOf(input);
  const uploaded = hero ? await uploadOptimised(c, hero) : null;
  if (uploaded) set['heroImage'] = uploaded.image;

  if (!id) {
    const base = slugify(input.nameEn);
    const taken = await c.fetch<number>(`count(*[_type == "branch" && slug.current == $s])`, { s: base });
    const slug = taken > 0 ? `${base}-${Math.random().toString(36).slice(2, 6)}` : base;
    const doc = await c.create({ _id: `branch-${slug}`, _type: 'branch', ...set, slug: { _type: 'slug', current: slug } });
    return doc._id;
  }
  let patch = c.patch(id).set(set);
  if (!uploaded && removeHero) unset.push('heroImage');
  if (unset.length) patch = patch.unset(unset);
  await patch.commit();
  return id;
}

export async function setBranchesActive(ids: string[], active: boolean): Promise<void> {
  const c = need();
  const tx = c.transaction();
  for (const id of ids) tx.patch(id, (p) => p.set({ isActive: active }));
  await tx.commit();
}

/** Same hours (and optional note) on every day for each branch, e.g. Ramadan timings. */
export async function bulkSetHours(ids: string[], day: DayHours, noteEn: string, noteAr: string): Promise<void> {
  const c = need();
  const week = Object.fromEntries(DAYS.map((d) => [d, day])) as WeekHours;
  const tx = c.transaction();
  for (const id of ids) {
    tx.patch(id, (p) => {
      let q = p.set({ openingHours: hoursDoc(week) });
      const set: Record<string, string> = {};
      const unset: string[] = [];
      noteEn ? (set['openingHoursNoteEn'] = noteEn) : unset.push('openingHoursNoteEn');
      noteAr ? (set['openingHoursNoteAr'] = noteAr) : unset.push('openingHoursNoteAr');
      q = q.set(set);
      return unset.length ? q.unset(unset) : q;
    });
  }
  await tx.commit();
}

export async function deleteBranches(ids: string[]): Promise<void> {
  const c = need();
  const tx = c.transaction();
  for (const id of ids) tx.delete(id);
  await tx.commit();
}

export async function branchNames(ids: string[]): Promise<Record<string, string>> {
  const c = readClient();
  if (!c || ids.length === 0) return {};
  const rows = await c.fetch<{ _id: string; nameEn: string }[]>(`*[_type == "branch" && _id in $ids]{_id, nameEn}`, { ids });
  return Object.fromEntries(rows.map((r) => [r._id, r.nameEn]));
}

/**
 * Copies the built-in (Google Maps) branch list into the CMS, all visible.
 * Idempotent: ids are `branch-<slug>` and existing documents are never overwritten.
 * Returns how many fallback branches there are (all exist afterwards).
 */
export async function importFallbackBranches(): Promise<number> {
  const c = need();
  const tx = c.transaction();
  for (const raw of BRANCHES_FALLBACK as unknown as Record<string, unknown>[]) {
    const { _id: _ignored, slug, heroImage: _hero, ...rest } = raw;
    const doc: Record<string, unknown> = { _type: 'branch', isActive: true, slug: { _type: 'slug', current: String(slug) } };
    for (const [k, v] of Object.entries(rest)) {
      if (v == null || (Array.isArray(v) && v.length === 0) || v === '') continue;
      doc[k] = k === 'openingHours' && typeof v === 'object' ? { _type: 'openingHours', ...(v as object) } : v;
    }
    tx.createIfNotExists({ _id: `branch-${String(slug)}`, ...doc } as { _id: string; _type: string });
  }
  await tx.commit();
  return BRANCHES_FALLBACK.length;
}

export interface ExportBranch {
  _id: string; nameEn: string; nameAr: string | null; slug: string | null; isActive: boolean | null; emirate: string | null;
  addressEn: string | null; phone: string | null; whatsapp: string | null; googleMapsUrl: string | null;
  lat: number | null; lng: number | null; services: string[] | null; openingHours: Record<string, unknown> | null;
}

export async function listBranchesForExport(): Promise<ExportBranch[]> {
  const c = readClient();
  if (!c) return [];
  return c.fetch<ExportBranch[]>(`*[_type == "branch"] | order(emirate asc, nameEn asc){
    _id, nameEn, nameAr, "slug": slug.current, isActive, emirate, addressEn, phone, whatsapp, googleMapsUrl,
    "lat": coordinates.lat, "lng": coordinates.lng, services, openingHours
  }`);
}

export const exportHours = (raw: Record<string, unknown> | null) =>
  Object.fromEntries(DAYS.map((d) => {
    const h = hoursFrom(raw)[d];
    return [d, h.closed ? 'closed' : h.open && h.close ? `${h.open}-${h.close}` : ''];
  })) as Record<Day, string>;
