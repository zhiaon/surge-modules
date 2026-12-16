import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { readScroll, rememberScroll, scrollKey } from '@/lib/scrollMemory';

/**
 * Remember each route's scroll offset in memory and put it back when the
 * reader returns via a bottom tab. First visits still start at the top.
 *
 * Reset uses scroll-behavior:auto for the jump (the CSS rule would otherwise
 * animate it) and restores the CSS value afterwards. A saved offset can be
 * larger than the first paint when a lazy page has not mounted yet; in that
 * case keep retrying on content resize until it is reachable or the reader
 * starts scrolling themselves.
 */
export function ScrollToTop() {
  const { pathname, search, hash } = useLocation();
  const key = scrollKey(pathname, search);
  const keyRef = useRef(key);
  const stopRestoreRef = useRef<(() => void) | null>(null);
  const restoringRef = useRef(false);

  useEffect(() => {
    const onScroll = () => {
      // A scrollTo(clamped) fires before lazy content exists; do not treat
      // that intermediate offset as where the reader left the page.
      if (!restoringRef.current) rememberScroll(keyRef.current, window.scrollY);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useLayoutEffect(() => {
    keyRef.current = key;
    stopRestoreRef.current?.();
    stopRestoreRef.current = null;

    const root = document.documentElement;

    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ block: 'start' });
        return;
      }
    }

    const target = readScroll(key) ?? 0;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    restoringRef.current = target > 0;
    window.scrollTo(0, target);

    if (target <= 0) {
      restoringRef.current = false;
      const id = window.setTimeout(() => {
        root.style.scrollBehavior = previous;
      }, 0);
      return () => {
        window.clearTimeout(id);
        root.style.scrollBehavior = previous;
      };
    }

    let stopped = false;
    let frame = 0;
    let timer = 0;
    let observer: ResizeObserver | undefined;
    let domObserver: MutationObserver | undefined;

    const stop = () => {
      if (stopped) return;
      stopped = true;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      observer?.disconnect();
      domObserver?.disconnect();
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', stop);
      window.removeEventListener('pointerdown', stop);
      restoringRef.current = false;
      root.style.scrollBehavior = previous;
      if (stopRestoreRef.current === stop) stopRestoreRef.current = null;
    };

    const attempt = () => {
      if (stopped) return;
      window.scrollTo(0, target);
      // Reaching the offset means layout tall enough; clamp to bottom if the
      // restored list is now shorter than when the reader left.
      if (Math.abs(window.scrollY - target) <= 1) stop();
    };

    stopRestoreRef.current = stop;
    frame = window.requestAnimationFrame(attempt);
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(attempt);
      observer.observe(document.body);
    }
    if (typeof MutationObserver !== 'undefined') {
      domObserver = new MutationObserver(attempt);
      domObserver.observe(document.body, { childList: true, subtree: true });
    }
    timer = window.setTimeout(stop, 1500);
    window.addEventListener('wheel', stop, { passive: true, once: true });
    window.addEventListener('touchstart', stop, { passive: true, once: true });
    window.addEventListener('keydown', stop, { once: true });
    window.addEventListener('pointerdown', stop, { passive: true, once: true });

    return stop;
  }, [key, hash]);

  return null;
}
