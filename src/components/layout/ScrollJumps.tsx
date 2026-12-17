import { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpToLine } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useI18n } from '@/i18n';
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen';

/**
 * Jump-to-top / jump-to-bottom controls.
 *
 * Pinned to the right edge, a quarter of the viewport above the bottom — the
 * one strip of a phone screen that is never covered by the header or the footer
 * and that stays put while the page scrolls. Being a percentage of the
 * viewport, it needs no knowledge of the tab bar's height or of iOS Safari's
 * address pill, and it keeps clear of the bar on short screens too.
 *
 * Both buttons are hidden until there is something to scroll: a page that fits
 * the viewport shows nothing. The top button also disappears at the very top
 * and the bottom button at the very bottom, so a click always does something.
 * The top button's outline is a progress ring: a blue arc fills clockwise with
 * the scroll position and closes a full circle at the bottom of the page.
 * Scrolls are smooth, and fall back to an instant jump for readers who asked
 * for reduced motion.
 */

/** How far from the top the page must be before "back to top" appears. */
const SHOW_AFTER = 240;
/** Tolerance for sub-pixel scroll heights (zoom, fractional layout). */
const EDGE_SLACK = 4;

/**
 * Which buttons a given scroll position justifies. Pure so it can be tested
 * without a browser: `scrollHeight`/`innerHeight`/`scrollY` are the three
 * numbers the decision actually needs.
 */
export function jumpAvailability(
  scrollY: number,
  scrollHeight: number,
  innerHeight: number,
): { canUp: boolean; canDown: boolean } {
  const max = scrollHeight - innerHeight;
  return {
    canUp: scrollY > SHOW_AFTER,
    canDown: max > SHOW_AFTER && scrollY < max - EDGE_SLACK,
  };
}

/**
 * How far the page has been scrolled, 0..1, for the progress ring on the
 * back-to-top button. A full ring means the reader has reached the bottom;
 * the same edge slack as `jumpAvailability` snaps the last few pixels to 1 so
 * the ring closes exactly when "jump down" disappears.
 */
export function scrollProgress(
  scrollY: number,
  scrollHeight: number,
  innerHeight: number,
): number {
  const max = scrollHeight - innerHeight;
  if (max <= 0) return 0;
  if (scrollY >= max - EDGE_SLACK) return 1;
  return Math.min(1, Math.max(0, scrollY / max));
}

function scrollToEdge(target: 'top' | 'bottom'): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const top = target === 'top' ? 0 : document.documentElement.scrollHeight;
  window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
}

export function ScrollJumps() {
  const { t } = useI18n();
  // The floating bar hides while typing; the buttons follow it so neither one
  // hovers over the keyboard.
  const keyboardOpen = useKeyboardOpen();
  const [state, setState] = useState({ canUp: false, canDown: false, progress: 0 });

  const measure = useCallback(() => {
    const doc = document.documentElement;
    setState({
      ...jumpAvailability(window.scrollY, doc.scrollHeight, window.innerHeight),
      progress: scrollProgress(window.scrollY, doc.scrollHeight, window.innerHeight),
    });
  }, []);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      // Coalesce to one measurement per frame: scroll fires far more often than
      // the buttons need to change, and setState on every event would re-render
      // the layout tree during a fling.
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };

    measure();
    // Content grows after mount (list pages fetch), and images settle later, so
    // the page height is not a mount-time constant — watch the document itself.
    const ro =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => measure());
    ro?.observe(document.body);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      ro?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [measure]);

  const visible = (state.canUp || state.canDown) && !keyboardOpen;

  return (
    // Two elements on purpose: the outer one owns the fixed position (a
    // percentage that must never animate), the inner one owns the show/hide
    // fade and its small lift, so the group cannot jump when it appears.
    //
    // One quarter of the viewport up from the bottom edge — under the middle
    // of the screen (the owner asked for it below centre) but still well clear
    // of the floating tab bar on any phone height.
    <div
      aria-hidden={!visible}
      className="pointer-events-none fixed right-3 bottom-1/4 z-40 md:right-6"
    >
      <div
        className={cn(
          'flex flex-col gap-2 transition-[opacity,transform] duration-200 ease-out',
          visible ? 'pointer-events-auto translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
        )}
      >
        <JumpButton
          label={t('回到顶部')}
          icon={<ArrowUpToLine className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />}
          shown={state.canUp && !keyboardOpen}
          progress={state.progress}
          onClick={() => scrollToEdge('top')}
        />
        <JumpButton
          label={t('跳到底部')}
          icon={<ArrowDownToLine className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />}
          shown={state.canDown && !keyboardOpen}
          onClick={() => scrollToEdge('bottom')}
        />
      </div>
    </div>
  );
}

function JumpButton({
  label,
  icon,
  shown,
  progress,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  shown: boolean;
  progress?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      tabIndex={shown ? 0 : -1}
      className={cn(
        'relative flex size-10 items-center justify-center rounded-full',
        'bg-[var(--glass-bg)] text-muted',
        'backdrop-blur-[20px] backdrop-saturate-150',
        'shadow-[0_1px_0_0_var(--glass-highlight)_inset,0_4px_16px_-6px_rgba(0,0,0,0.18)]',
        'transition-[opacity,transform,color] duration-200 ease-out',
        'hover:text-fg active:scale-95',
        shown ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      <ButtonRing progress={progress} />
      {icon}
    </button>
  );
}

/**
 * The button's outline is the progress ring: a thin hairline track with the
 * accent arc drawn over it, so the edge itself fills instead of stacking a
 * second circle inside the button.
 */
function ButtonRing({ progress }: { progress?: number }) {
  const size = 40;
  const radius = 18.4;
  const circumference = 2 * Math.PI * radius;
  const filled =
    typeof progress === 'number' ? Math.min(1, Math.max(0, progress)) : 0;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--line-soft)"
        strokeWidth={1.5}
      />
      {filled > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeDasharray={`${circumference * filled} ${circumference}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
    </svg>
  );
}
