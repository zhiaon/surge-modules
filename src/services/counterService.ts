/**
 * Visit / install counters.
 *
 * The site is a static bundle, so there is no server to log a request; the
 * Worker that already serves module downloads owns the database and answers
 * /stats. Nothing identifying is sent or stored — the payload is one string,
 * and the server stores a number per day.
 *
 * Both calls are fire-and-forget: a blocked or slow counter must never delay a
 * page or an install tap.
 */

const ENDPOINT = 'https://sgmd.zhiaon.top/stats';

/**
 * One visit per tab per day.
 *
 * `navigator.sendBeacon` (and keepalive fetch) can be replayed on restore, and
 * a single person reloading five times is not five visitors. The key is local
 * and contains nothing but the date.
 */
const VISIT_KEY = 'surge-modules:visit:v1';

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}

function post(body: Record<string, unknown>): void {
  try {
    void fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      // keepalive so a tap that navigates away still reports
      keepalive: true,
      credentials: 'omit',
      mode: 'cors',
    }).catch(() => undefined);
  } catch {
    /* counters are best-effort */
  }
}

/** Counts this browser once per day. Safe to call on every route change. */
export function trackVisit(): void {
  try {
    if (window.localStorage.getItem(VISIT_KEY) === today()) return;
    window.localStorage.setItem(VISIT_KEY, today());
  } catch {
    // private mode: count it anyway, we simply cannot dedupe
  }
  post({ kind: 'visit' });
}

/** Counts one tap on the install entry point; never claims the install worked. */
export function trackInstall(slug: string): void {
  if (!slug) return;
  post({ kind: 'install', slug });
}

export interface UsageStats {
  totals: { visit: number; install: number };
  series: Array<{ day: string; visit: number; install: number }>;
  top: Array<{ slug: string; hits: number; last: string }>;
  topInstalls: Array<{ slug: string; hits: number }>;
}

/** Reads the aggregate counters. Returns null when the Worker is unreachable. */
export async function fetchUsageStats(): Promise<UsageStats | null> {
  try {
    const res = await fetch(ENDPOINT, { credentials: 'omit', mode: 'cors' });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<UsageStats> & { ok?: boolean };
    if (!data || data.ok !== true) return null;
    return {
      totals: {
        visit: Number(data.totals?.visit) || 0,
        install: Number(data.totals?.install) || 0,
      },
      series: Array.isArray(data.series) ? data.series : [],
      top: Array.isArray(data.top) ? data.top : [],
      topInstalls: Array.isArray(data.topInstalls) ? data.topInstalls : [],
    };
  } catch {
    return null;
  }
}
