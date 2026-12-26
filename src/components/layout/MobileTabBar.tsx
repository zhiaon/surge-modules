import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen';
import { useLocation, NavLink } from 'react-router-dom';
import { Home, Compass, History, ListTree } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useI18n } from '@/i18n';

const TABS = [
  { to: '/', label: '首页', icon: Home, end: true },
  { to: '/discover', label: '发现', icon: Compass, end: false },
  { to: '/rules', label: '规则集', icon: ListTree, end: false },
  { to: '/updates', label: '更新', icon: History, end: false },
] as const;

/** How much wider the selected tab is than the compressed peers. */
const ACTIVE_GROW = 1.65;
const H_PAD = 6; // matches px-1.5 on the inner track
const TRACK_EASE = 'cubic-bezier(0.3, 1.22, 0.5, 1)';
const TRACK_MS = 460;

/**
 * iPhone-first floating glass bottom navigation.
 *
 * The selected tab becomes a compact accent "island": it expands to show the
 * icon + label while the other tabs compress to icons, and the island glides
 * between slots in the same 460ms spring curve as the tab-width handoff. All
 * four tabs stay present and tappable — nothing jumps under the finger.
 *
 * iOS keyboard handling: Safari shrinks the *visual* viewport while leaving
 * the layout viewport alone, so we pin the bar to the visual bottom and fade
 * it out while typing. The layout height stays unchanged (--tabbar-h), so the
 * page's reserved bottom space does not move.
 */
export function MobileTabBar() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const keyboardOpen = useKeyboardOpen();
  const [bottom, setBottom] = useState('calc(-2px + env(safe-area-inset-bottom))');
  const trackRef = useRef<HTMLDivElement>(null);
  const [trackWidth, setTrackWidth] = useState(0);

  const activeIndex = TABS.findIndex((tab) =>
    tab.end ? pathname === tab.to : pathname === tab.to || pathname.startsWith(`${tab.to}/`),
  );
  const tabCount = TABS.length;
  const activeWidth = trackWidth > 0 ? (trackWidth * ACTIVE_GROW) / (tabCount - 1 + ACTIVE_GROW) : 0;
  const idleWidth = trackWidth > 0 ? trackWidth / (tabCount - 1 + ACTIVE_GROW) : 0;
  const islandLeft = activeIndex > 0 ? activeIndex * idleWidth : 0;
  const showIsland = activeIndex >= 0 && trackWidth > 0;

  useEffect(() => {
    const ua = navigator.userAgent;
    const isIos = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone =
      (navigator as unknown as { standalone?: boolean }).standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches;
    const chromeLift = isIos && !standalone ? 12 : 0;
    setBottom(`calc(-2px + env(safe-area-inset-bottom) + ${chromeLift}px)`);
    document.documentElement.style.setProperty(
      '--content-bottom',
      `calc(var(--tabbar-h) + ${chromeLift + 30}px + env(safe-area-inset-bottom))`,
    );
  }, []);

  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(0, el.clientWidth - H_PAD * 2);
      setTrackWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <nav
      aria-label={t('底部导航')}
      className={cn(
        'fixed inset-x-2 z-40 h-[var(--tabbar-h)] md:hidden',
        'rounded-[26px] border border-[var(--line-soft)]',
        'bg-[var(--glass-bg)] backdrop-blur-[20px] backdrop-saturate-150',
        'shadow-[0_1px_0_0_var(--glass-highlight)_inset,0_4px_16px_-6px_rgba(0,0,0,0.12)]',
        'transition-opacity duration-200',
        keyboardOpen ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
      style={{ bottom }}
    >
      <div ref={trackRef} className="relative flex h-full w-full items-center px-1.5">
        {/* The travelling accent island sits behind the tab content. */}
        <span
          aria-hidden="true"
          className="tabbar-island pointer-events-none absolute inset-y-[5px] left-0 z-0 rounded-full"
          style={{
            width: showIsland ? activeWidth : idleWidth,
            transform: `translate3d(${H_PAD + islandLeft}px, 0, 0)`,
            opacity: showIsland ? 1 : 0,
            transitionProperty: 'transform, width, opacity',
            transitionDuration: `${TRACK_MS}ms`,
            transitionTimingFunction: TRACK_EASE,
          }}
        />

        <ul className="relative z-10 flex h-full w-full items-center">
          {TABS.map((tab, index) => {
            const Icon = tab.icon;
            const active = index === activeIndex;
            return (
              <li
                key={tab.to}
                className="flex h-full min-w-0 shrink-0 items-center justify-center"
                style={
                  trackWidth > 0
                    ? {
                        width: active ? activeWidth : idleWidth,
                        transitionProperty: 'width',
                        transitionDuration: `${TRACK_MS}ms`,
                        transitionTimingFunction: TRACK_EASE,
                      }
                    : { flex: '1 1 0%' }
                }
              >
                <NavLink
                  to={tab.to}
                  end={tab.end}
                  data-own-tap-feedback
                  className={cn(
                    'flex h-full w-full items-center justify-center rounded-full',
                    'transition-colors duration-200',
                    active
                      ? 'text-[var(--color-accent-fg)]'
                      : 'text-faint hover:text-muted',
                  )}
                >
                  <span className="inline-flex items-center justify-center">
                    <Icon
                      className="size-[19px] shrink-0"
                      strokeWidth={active ? 2 : 1.65}
                      aria-hidden="true"
                    />
                    <span
                      className={cn(
                        'overflow-hidden whitespace-nowrap text-[12px] font-semibold tracking-[0.01em]',
                        'transition-[max-width,opacity,margin-left] duration-200 ease-out',
                        active
                          ? 'ml-1.5 max-w-[72px] opacity-100'
                          : 'ml-0 max-w-0 opacity-0',
                      )}
                    >
                      {t(tab.label)}
                    </span>
                  </span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
