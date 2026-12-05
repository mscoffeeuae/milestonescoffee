import { recordClick } from '@/lib/branch-clicks';

export const dynamic = 'force-dynamic';

// Simple per-IP limit (per server instance): 60 clicks / 10 minutes.
const WINDOW_MS = 600_000;
const MAX_PER_WINDOW = 60;
const hits = new Map<string, { n: number; reset: number }>();

function limited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + WINDOW_MS });
    return false;
  }
  h.n += 1;
  return h.n > MAX_PER_WINDOW;
}

/** POST {slug, kind}: count a directions / call / WhatsApp / delivery click. Always 204. */
export async function POST(req: Request): Promise<Response> {
  const done = new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (limited(ip)) return done;
  try {
    const body = (await req.json()) as { slug?: unknown; kind?: unknown };
    if (typeof body.slug === 'string' && typeof body.kind === 'string') await recordClick(body.slug, body.kind);
  } catch (err) {
    console.error('[branch-click] not recorded', err instanceof Error ? err.message : err);
  }
  return done;
}
