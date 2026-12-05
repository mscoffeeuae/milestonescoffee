import { isAdmin } from '@/lib/admin/guard';
import { DAYS, exportHours, listBranchesForExport } from '@/lib/admin/branch-data';
import { toCsv } from '@/lib/admin/menu-import';

export const dynamic = 'force-dynamic';

/** GET /admin/branches/export — all CMS branches as CSV (hidden ones included). */
export async function GET(): Promise<Response> {
  if (!(await isAdmin())) return new Response('Unauthorized', { status: 401 });
  const rows: string[][] = [[
    'id', 'name_en', 'name_ar', 'slug', 'visible', 'emirate', 'address_en', 'phone', 'whatsapp', 'google_maps_url', 'lat', 'lng', 'services', ...DAYS,
  ]];
  for (const b of await listBranchesForExport()) {
    const h = exportHours(b.openingHours);
    rows.push([
      b._id, b.nameEn, b.nameAr ?? '', b.slug ?? '', b.isActive ? 'yes' : 'no', b.emirate ?? '', b.addressEn ?? '', b.phone ?? '',
      b.whatsapp ?? '', b.googleMapsUrl ?? '', b.lat?.toString() ?? '', b.lng?.toString() ?? '', (b.services ?? []).join(' | '),
      ...DAYS.map((d) => h[d]),
    ]);
  }
  const name = `branches-${new Date().toISOString().slice(0, 10)}`;
  return new Response(toCsv(rows), {
    headers: {
      'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.csv"`,
    },
  });
}
