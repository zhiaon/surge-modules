import { useEffect } from 'react';
import { prefetchRoute, prefetchTabs } from '@/lib/routePrefetch';
import { prefetchRouteData, prefetchTabData } from '@/lib/tabPrefetch';

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

function onIdle(win: IdleWindow, run: () => void): () => void {
  if (typeof win.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(run, { timeout: 2500 });
    return () => win.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(run, 2000);
  return () => window.clearTimeout(id);
}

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
      if (link) {
        const href = link.getAttribute('href') || '';
        prefetchRoute(href);
        void prefetchRouteData(href);
      }
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });

    // The three bottom tabs are one tap away from every page, so warm their
    // chunks while the reader is doing nothing.
    const w = window as IdleWindow;
    const cancelChunks = onIdle(w, prefetchTabs);

    // Their data waits for the page load event as well, so home first paints
    // and fetches its own JSON without competing with the prefetch.
    let cancelData: (() => void) | null = null;
    const onLoad = () => {
      cancelData = onIdle(w, () => {
        void prefetchTabData();
      });
    };
    if (document.readyState === 'complete') onLoad();
    else window.addEventListener('load', onLoad, { once: true });

    return () => {
      document.removeEventListener('pointerdown', onPointerDown, { capture: true } as EventListenerOptions);
      window.removeEventListener('load', onLoad);
      cancelChunks();
      cancelData?.();
    };
  }, []);
}
