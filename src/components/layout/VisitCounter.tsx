import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { useI18n } from '@/i18n';

/**
 * Site-wide unique-visitor counter (UV) in the footer.
 *
 * The old implementation injected busuanzi's loader script and waited for its
 * single JSONP request; a timeout or blocked request left the line hidden until
 * the next full reload. This version talks to the same JSONP endpoint directly,
 * retries, and remembers the last successful value in localStorage so a
 * transient network failure never makes the counter disappear.
 */

const API = 'https://busuanzi.ibruce.info/busuanzi?jsonpCallback=';
const CACHE_KEY = 'surge-modules:uv:v1';
const ATTEMPTS = 3;
const TIMEOUT_MS = 6000;

interface BusuanziPayload {
  site_uv?: number | string;
  site_pv?: number | string;
  page_pv?: number | string;
}

let shared: Promise<BusuanziPayload> | null = null;
let sequence = 0;

function readCache(): string | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? String(Math.trunc(value)) : null;
  } catch {
    return null;
  }
}

function writeCache(value: string): void {
  try {
    window.localStorage.setItem(CACHE_KEY, value);
  } catch {
    /* private mode / storage disabled */
  }
}

function loadBusuanzi(): Promise<BusuanziPayload> {
  if (shared) return shared;
  shared = new Promise<BusuanziPayload>((resolve, reject) => {
    let attempt = 0;

    const run = () => {
      attempt += 1;
      const cb = `__busuanzi_uv_${Date.now()}_${sequence++}`;
      let done = false;
      let timer = 0;
      const script = document.createElement('script');

      const cleanup = () => {
        window.clearTimeout(timer);
        script.remove();
        try {
          delete (window as unknown as Record<string, unknown>)[cb];
        } catch {
          /* ignore */
        }
      };
      const retry = () => {
        if (attempt < ATTEMPTS) {
          window.setTimeout(run, 600 * attempt);
        } else {
          shared = null;
          reject(new Error('busuanzi failed'));
        }
      };
      const fail = () => {
        if (done) return;
        done = true;
        cleanup();
        retry();
      };

      (window as unknown as Record<string, (data: BusuanziPayload) => void>)[cb] = (data) => {
        if (done) return;
        const uv = data && data.site_uv;
        const valid = uv !== undefined && uv !== null && Number.isFinite(Number(uv));
        done = true;
        cleanup();
        if (valid) {
          resolve(data);
        } else {
          retry();
        }
      };

      timer = window.setTimeout(fail, TIMEOUT_MS);
      script.src = `${API}${encodeURIComponent(cb)}`;
      script.async = true;
      script.referrerPolicy = 'no-referrer-when-downgrade';
      script.setAttribute('data-busuanzi', cb);
      script.onerror = fail;
      document.head.append(script);
    };

    run();
  });
  return shared;
}

export function VisitCounter() {
  const { t } = useI18n();
  const [before, after] = t('本站独立访客 {n} 人').split('{n}');
  const [uv, setUv] = useState<string | null>(() => readCache());

  useEffect(() => {
    let alive = true;
    void loadBusuanzi()
      .then((data) => {
        const value = String(Math.trunc(Number(data.site_uv)));
        if (!/^\d+$/.test(value)) return;
        writeCache(value);
        if (alive) setUv(value);
      })
      .catch(() => {
        /* script blocked or offline: keep the cached value (if any) */
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <p className="tabular-nums">
      <span id="busuanzi_container_site_uv" style={{ display: uv ? 'inline' : 'none' }}>
        <Eye
          className="mr-1 inline size-3 align-[-2px]"
          strokeWidth={1.8}
          aria-hidden="true"
        />
        {before}
        <span id="busuanzi_value_site_uv" className="tabular-nums">{uv ?? ''}</span>
        {after}
      </span>
    </p>
  );
}
