import { useEffect } from 'react';
import { prefetchRoute, prefetchTabs } from '@/lib/routePrefetch';

/**
 * Fetch a route chunk the moment a link is pressed, and warm the bottom tabs
 * once the page is idle.
 *
 * `pointerdown` fires before `click`, so the chunk is usually already parsed by
 * the time React Router swaps the page — no Suspense placeholder in between.
 */
export function useRoutePrefetch(): void {
  useEffect(() => {
    const onPointerDown = (event: Event) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest?.('a[href^="/"]') as HTMLAnchorElement | null;
      if (link) prefetchRoute(link.getAttribute('href') || '');
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });

    // The three bottom tabs are one tap away from every page, so warm them while
    // the reader is doing nothing. ~40 KB raw in total, and only after idle.
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId = 0;
    let usedIdle = false;
    if (typeof w.requestIdleCallback === 'function') {
      usedIdle = true;
      idleId = w.requestIdleCallback(() => prefetchTabs(), { timeout: 3000 });
    } else {
      idleId = window.setTimeout(prefetchTabs, 2000);
    }

    return () => {
      document.removeEventListener('pointerdown', onPointerDown, { capture: true } as EventListenerOptions);
      if (usedIdle && typeof w.cancelIdleCallback === 'function') w.cancelIdleCallback(idleId);
      else window.clearTimeout(idleId);
    };
  }, []);
}
