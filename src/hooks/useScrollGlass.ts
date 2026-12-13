import { useEffect } from 'react';

/**
 * Turn off the frosted-glass blur while the page is scrolling.
 *
 * A `backdrop-filter` has to re-sample everything behind it on every frame, and
 * the header plus the mobile tab bar both sit over the content. On iOS that is
 * the single biggest reason a long list stutters — the blur cost dominates the
 * frame budget while the compositor is also moving 24 cards.
 *
 * The eye cannot see the difference mid-scroll, so we drop the blur on the first
 * scroll event and put it back 160 ms after the last one. Capture phase is
 * required: the list has its own scroll containers and a bubbling listener on
 * window would miss them.
 */
export function useScrollGlass(): void {
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;

    const onScroll = () => {
      if (root.dataset.scrolling !== 'true') root.dataset.scrolling = 'true';
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        delete root.dataset.scrolling;
      }, 160);
    };

    const options: AddEventListenerOptions = { passive: true, capture: true };
    window.addEventListener('scroll', onScroll, options);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll, options);
      delete root.dataset.scrolling;
    };
  }, []);
}
