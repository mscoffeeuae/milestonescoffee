/** Menu QR links: /{locale}/menu?src=qr&b=<branch slug>&t=<table>. Shared by admin + public page. */
export const TABLE_RE = /^[A-Za-z0-9-]{1,6}$/;
export const SLUG_RE = /^[a-z0-9-]{1,80}$/;
export const ORIGIN_RE = /^https?:\/\/[a-z0-9.-]+(:\d{2,5})?$/i;

export function menuQrUrl(origin: string, o: { locale: 'en' | 'ar'; branch?: string | null; table?: string | null }): string {
  const q = new URLSearchParams({ src: 'qr' });
  if (o.branch && SLUG_RE.test(o.branch)) q.set('b', o.branch);
  if (o.table && TABLE_RE.test(o.table)) q.set('t', o.table);
  return `${origin.replace(/\/+$/, '')}/${o.locale}/menu?${q.toString()}`;
}

/** "1-12", "1,3,7", "A1-A4" is not supported; max 100 labels. Empty → [null] (one card, no table). */
export function parseTables(raw: string): (string | null)[] {
  const s = raw.trim();
  if (!s) return [null];
  const out: string[] = [];
  for (const part of s.split(',').map((p) => p.trim()).filter(Boolean)) {
    const m = /^(\d{1,4})\s*-\s*(\d{1,4})$/.exec(part);
    if (m) {
      const a = Number(m[1]);
      const b = Number(m[2]);
      for (let i = Math.min(a, b); i <= Math.max(a, b) && out.length < 100; i++) out.push(String(i));
    } else if (TABLE_RE.test(part)) out.push(part);
    if (out.length >= 100) break;
  }
  return out.length ? out : [null];
}
