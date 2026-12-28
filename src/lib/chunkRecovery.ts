/**
 * Recover from a stale lazy chunk after a site deployment.
 *
 * The site is rebuilt and redeployed on every sync, and each build gives the
 * code-split pages new hashed file names. A tab that was opened before a
 * deploy still holds the old index.html in memory; when it later imports an
 * old chunk that no longer exists, Cloudflare Pages' SPA fallback answers with
 * index.html and the browser rejects it as the wrong MIME type. Reloading
 * fetches the fresh HTML and matching chunks, so do that once automatically.
 *
 * The timestamp guard keeps a genuinely broken deploy from reload-looping.
 */
const RELOAD_KEY = 'surge-modules:chunk-reload-at';
const RELOAD_GUARD_MS = 20_000;

export function recoverFromChunkFailure(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) || '0');
    if (Number.isFinite(last) && Date.now() - last < RELOAD_GUARD_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** Error text produced by a missing/stale JS or CSS chunk. */
export function isChunkLoadFailure(message: string): boolean {
  return (
    /not a valid JavaScript MIME type/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /error loading dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message) ||
    /'text\/html' is not a valid/i.test(message)
  );
}
