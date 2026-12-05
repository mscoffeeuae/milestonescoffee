'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin/guard';
import { logActivity } from '@/lib/admin/activity';
import { ImageError, MAX_INPUT_BYTES, validateImage } from '@/lib/admin/image-optimise';
import { writeConfigured, type ImageFile } from '@/lib/admin/menu-data';
import {
  DAYS, EMIRATES, ID_RE, SERVICE_OPTIONS, TIME_RE, branchNames, bulkSetHours, deleteBranches, getBranch,
  importFallbackBranches, saveBranch, setBranchesActive, type BranchInput, type DayHours, type WeekHours,
} from '@/lib/admin/branch-data';

const BULK_MAX = 100;

/** Public pages that show branch data. */
function refreshPublic() {
  for (const p of ['/en/locations', '/ar/locations', '/en', '/ar']) revalidatePath(p);
  revalidatePath('/[locale]/locations/[slug]', 'page');
}

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const back = (qs: string): never => redirect(`/admin/branches?${qs}`);
function fail(id: string | null, code: string): never {
  redirect(`${id ? `/admin/branches/${encodeURIComponent(id)}` : '/admin/branches/new'}?err=${code}`);
}
const imageCode = (err: unknown) =>
  err instanceof ImageError ? (err.code === 'size' ? 'imagesize' : err.code === 'decode' ? 'imagedecode' : 'imagetype') : 'save';

const PHONE_RE = /^\+?[\d\s()-]{6,20}$/;

function readHours(f: FormData, id: string | null): WeekHours {
  const sameAll = f.get('sameAllDays') === 'on';
  const read = (d: string): DayHours => {
    const open = str(f, `${d}Open`);
    const close = str(f, `${d}Close`);
    const closed = f.get(`${d}Closed`) === 'on';
    if (!closed && ((open && !TIME_RE.test(open)) || (close && !TIME_RE.test(close)) || Boolean(open) !== Boolean(close))) fail(id, 'hours');
    return { open, close, closed };
  };
  const monday = read('monday');
  return Object.fromEntries(DAYS.map((d) => [d, sameAll ? monday : read(d)])) as WeekHours;
}

export async function saveBranchAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const rawId = str(formData, 'id');
  const id = rawId && ID_RE.test(rawId) ? rawId : null;
  if (!writeConfigured()) fail(id, 'config');

  const nameEn = str(formData, 'nameEn');
  const nameAr = str(formData, 'nameAr');
  const emirate = str(formData, 'emirate');
  const phone = str(formData, 'phone');
  const whatsapp = str(formData, 'whatsapp');
  const googleMapsUrl = str(formData, 'googleMapsUrl');
  const latRaw = str(formData, 'lat');
  const lngRaw = str(formData, 'lng');

  if (nameEn.length < 2 || nameEn.length > 80 || nameAr.length < 2 || nameAr.length > 80) fail(id, 'name');
  if (!(EMIRATES as readonly string[]).includes(emirate)) fail(id, 'emirate');
  if ((phone && !PHONE_RE.test(phone)) || (whatsapp && !PHONE_RE.test(whatsapp))) fail(id, 'phone');
  if (googleMapsUrl && !/^https:\/\/\S+$/.test(googleMapsUrl)) fail(id, 'url');
  const orderUrl = (k: string) => {
    const v = str(formData, k);
    if (v && (!/^https:\/\/\S+$/.test(v) || v.length > 500)) fail(id, 'url');
    return v;
  };
  const talabatUrl = orderUrl('talabatUrl');
  const deliverooUrl = orderUrl('deliverooUrl');
  const careemUrl = orderUrl('careemUrl');
  let lat: number | null = null;
  let lng: number | null = null;
  if (latRaw || lngRaw) {
    lat = Number(latRaw);
    lng = Number(lngRaw);
    if (!latRaw || !lngRaw || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) fail(id, 'coords');
  }
  const notes = ['addressEn', 'addressAr', 'openingHoursNoteEn', 'openingHoursNoteAr'].map((k) => str(formData, k));
  if (notes[0]!.length > 300 || notes[1]!.length > 300 || notes[2]!.length > 100 || notes[3]!.length > 100) fail(id, 'long');

  let hero: ImageFile | null = null;
  const file = formData.get('image');
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_INPUT_BYTES) fail(id, 'imagesize');
    hero = { bytes: Buffer.from(await file.arrayBuffer()), filename: file.name, contentType: file.type };
    try {
      await validateImage(hero.bytes);
    } catch (err) {
      fail(id, imageCode(err));
    }
  }

  const input: BranchInput = {
    nameEn,
    nameAr,
    isActive: formData.get('isActive') === 'on',
    emirate,
    addressEn: notes[0]!,
    addressAr: notes[1]!,
    googleMapsUrl,
    lat,
    lng,
    phone,
    whatsapp,
    talabatUrl,
    deliverooUrl,
    careemUrl,
    services: formData.getAll('services').map(String).filter((v) => SERVICE_OPTIONS.some((o) => o.value === v)),
    hours: readHours(formData, id),
    openingHoursNoteEn: notes[2]!,
    openingHoursNoteAr: notes[3]!,
  };

  let savedId = id ?? '';
  try {
    savedId = await saveBranch(id, input, hero, formData.get('removeImage') === 'on');
  } catch (err) {
    console.error('[admin/branches] save failed', err instanceof Error ? err.message : err);
    fail(id, imageCode(err));
  }
  await logActivity({
    action: id ? 'edit' : 'create',
    entityType: 'branch',
    entityId: savedId,
    label: nameEn,
    detail: [hero ? 'photo uploaded' : '', formData.get('removeImage') === 'on' ? 'photo removed' : '', input.isActive ? 'visible' : 'hidden'].filter(Boolean).join(', '),
  });
  refreshPublic();
  back('msg=saved');
}

export async function toggleBranchAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = str(formData, 'id');
  if (!ID_RE.test(id) || !writeConfigured()) back('msg=error');
  const show = formData.get('to') === '1';
  const before = await getBranch(id);
  try {
    await setBranchesActive([id], show);
  } catch (err) {
    console.error('[admin/branches] toggle failed', err instanceof Error ? err.message : err);
    back('msg=error');
  }
  await logActivity({ action: show ? 'show' : 'hide', entityType: 'branch', entityId: id, label: before?.nameEn ?? id });
  refreshPublic();
  back('msg=updated');
}

export async function deleteBranchAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = str(formData, 'id');
  if (!ID_RE.test(id) || !writeConfigured()) back('msg=error');
  if (formData.get('confirmDelete') !== 'on') redirect(`/admin/branches/${encodeURIComponent(id)}?err=confirm`);
  const doomed = await getBranch(id);
  try {
    await deleteBranches([id]);
  } catch (err) {
    console.error('[admin/branches] delete failed', err instanceof Error ? err.message : err);
    back('msg=error');
  }
  await logActivity({ action: 'delete', entityType: 'branch', entityId: id, label: doomed?.nameEn ?? id });
  refreshPublic();
  back('msg=deleted');
}

const list = (names: string[], max = 8) => names.slice(0, max).join(', ') + (names.length > max ? ` (+${names.length - max} more)` : '');

/** Bulk show / hide / same hours / delete on the branches ticked in the table. */
export async function bulkBranchAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const op = str(formData, 'op');
  if (!['show', 'hide', 'hours', 'delete'].includes(op)) redirect('/admin/branches'); // e.g. Enter pressed inside an input
  const ids = [...new Set(formData.getAll('ids').map(String))].filter((v) => ID_RE.test(v));
  if (!writeConfigured()) back('msg=error');
  if (ids.length === 0) back('msg=bulknone');
  if (ids.length > BULK_MAX) back('msg=bulkmany');
  const names = await branchNames(ids);
  const nameList = ids.map((i) => names[i] ?? i);
  const label = `${ids.length} ${ids.length === 1 ? 'branch' : 'branches'}`;

  try {
    if (op === 'show' || op === 'hide') {
      await setBranchesActive(ids, op === 'show');
      await logActivity({ action: op, entityType: 'branch', label, detail: list(nameList) });
    } else if (op === 'hours') {
      const closed = formData.get('bulkClosed') === 'on';
      const open = str(formData, 'bulkOpen');
      const close = str(formData, 'bulkClose');
      if (!closed && (!TIME_RE.test(open) || !TIME_RE.test(close))) back('msg=bulkhours');
      const noteEn = str(formData, 'bulkNoteEn').slice(0, 100);
      const noteAr = str(formData, 'bulkNoteAr').slice(0, 100);
      await bulkSetHours(ids, { open: closed ? '' : open, close: closed ? '' : close, closed }, noteEn, noteAr);
      await logActivity({ action: 'edit', entityType: 'branch', label, detail: `hours ${closed ? 'closed' : `${open}–${close}`} · ${list(nameList)}` });
    } else {
      if (formData.get('confirmDelete') !== 'on') back('msg=bulkconfirm');
      await deleteBranches(ids);
      await logActivity({ action: 'delete', entityType: 'branch', label, detail: list(nameList) });
    }
  } catch (err) {
    console.error('[admin/branches] bulk failed', err instanceof Error ? err.message : err);
    back('msg=error');
  }
  refreshPublic();
  back(`msg=bulk&n=${ids.length}`);
}

/** One-time copy of the built-in Google Maps branch list into the CMS. */
export async function importBranchesAction(): Promise<void> {
  await requireAdmin();
  if (!writeConfigured()) back('msg=error');
  let n = 0;
  try {
    n = await importFallbackBranches();
  } catch (err) {
    console.error('[admin/branches] import failed', err instanceof Error ? err.message : err);
    back('msg=error');
  }
  await logActivity({ action: 'import', entityType: 'branch', label: `${n} branches`, detail: 'Imported built-in branch list into the CMS' });
  refreshPublic();
  back(`msg=imported&n=${n}`);
}
