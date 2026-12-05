/** Client helper: count a branch click without delaying navigation. */
export function trackBranchClick(slug: string, kind: string): void {
  try {
    const body = JSON.stringify({ slug, kind });
    if (navigator.sendBeacon?.('/api/branch-click', new Blob([body], { type: 'application/json' }))) return;
    void fetch('/api/branch-click', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } });
  } catch {
    /* never block the click */
  }
}
