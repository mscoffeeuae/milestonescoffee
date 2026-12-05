import QRCode from 'qrcode';
import { isAdmin } from '@/lib/admin/guard';
import { ORIGIN_RE, SLUG_RE, TABLE_RE, menuQrUrl } from '@/lib/menu-qr';

export const dynamic = 'force-dynamic';

/** GET /admin/menu/qr/download?format=png|svg&lang&b&t&origin — print-ready menu QR. */
export async function GET(req: Request): Promise<Response> {
  if (!(await isAdmin())) return new Response('Unauthorized', { status: 401 });
  const p = new URL(req.url).searchParams;
  const origin = p.get('origin') ?? '';
  if (!ORIGIN_RE.test(origin)) return new Response('Bad origin', { status: 400 });
  const b = p.get('b');
  const t = p.get('t');
  const url = menuQrUrl(origin, {
    locale: p.get('lang') === 'ar' ? 'ar' : 'en',
    branch: b && SLUG_RE.test(b) ? b : null,
    table: t && TABLE_RE.test(t) ? t : null,
  });
  const name = ['menu-qr', b, t && `table-${t}`].filter(Boolean).join('-');
  const opts = { margin: 2, errorCorrectionLevel: 'M' as const, color: { dark: '#10213B', light: '#FFFFFF' } };
  const common = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (p.get('format') === 'svg') {
    const svg = await QRCode.toString(url, { ...opts, type: 'svg' });
    return new Response(svg, { headers: { ...common, 'Content-Type': 'image/svg+xml', 'Content-Disposition': `attachment; filename="${name}.svg"` } });
  }
  const png = await QRCode.toBuffer(url, { ...opts, type: 'png', width: 1200 });
  return new Response(new Uint8Array(png), { headers: { ...common, 'Content-Type': 'image/png', 'Content-Disposition': `attachment; filename="${name}.png"` } });
}
