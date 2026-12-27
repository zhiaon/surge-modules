import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen';
import { useTheme } from '@/hooks/useTheme';
import { useLocation, NavLink } from 'react-router-dom';
import { Home, Compass, History, ListTree } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useI18n } from '@/i18n';

const TABS = [
  { to: '/', label: '首页', icon: Home, end: true },
  { to: '/discover', label: '模块', icon: Compass, end: false },
  { to: '/rules', label: '规则集', icon: ListTree, end: false },
  { to: '/updates', label: '更新', icon: History, end: false },
] as const;

const ISLAND_SIZE = 46;
const ISLAND_CENTER_Y = -8;
const NOTCH_RADIUS = 29;
const TRACK_MS = 440;
const TRACK_EASE = 'cubic-bezier(0.32, 1.18, 0.55, 1)';
const NOTCH_MASK = `radial-gradient(circle ${NOTCH_RADIUS}px at 50% -8px, transparent 0 27px, #000 ${NOTCH_RADIUS}px)`;

// Light-mode "double-island open/close" geometry (reference: style 09).
const DUO_CIRCLE = 56;
const DUO_GAP = 6;
const DUO_CIRCLE_Y = -6;

/**
 * iPhone-first bottom navigation.
 *
 * Dark theme keeps the floating-island yield: a 46px gradient circle rises
 * above the glass bar, a concave notch follows it, and the other tabs stay put.
 *
 * Light theme uses the reference's "双岛开合" (double-island open/close) style:
 * the inactive tabs sit on white capsule islands, the active tab is a blue
 * circle hovering between them, and the two white islands grow and shrink as
 * the circle moves so its gap stays constant. No text labels in that variant.
 *
 * iOS keyboard handling pins the bar to the visual bottom and fades it while
 * typing; layout height (--tabbar-h) stays unchanged in both themes.
 */
export function MobileTabBar() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const { resolved } = useTheme();
  const keyboardOpen = useKeyboardOpen();
  const [bottom, setBottom] = useState('calc(-2px + env(safe-area-inset-bottom))');
  const trackRef = useRef<HTMLDivElement>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  const isLight = resolved === 'light';

  const activeIndex = TABS.findIndex((tab) =>
    tab.end ? pathname === tab.to : pathname === tab.to || pathname.startsWith(`${tab.to}/`),
  );
  const slotWidth = trackWidth > 0 ? trackWidth / TABS.length : 0;
  const islandX = activeIndex >= 0 ? (activeIndex + 0.5) * slotWidth : 0;
  const hasIsland = activeIndex >= 0 && trackWidth > 0;
  const maskPositionX = islandX - trackWidth * 1.5;

  const duoRadius = DUO_CIRCLE / 2;
  const duoLeftWidth =
    trackWidth > 0
      ? activeIndex < 0
        ? trackWidth
        : activeIndex > 0
          ? Math.max(0, islandX - DUO_GAP - duoRadius)
          : 0
      : 0;
  const duoRightWidth =
    trackWidth > 0 && activeIndex >= 0 && activeIndex < TABS.length - 1
      ? Math.max(0, trackWidth - islandX - DUO_GAP - duoRadius)
      : 0;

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
      const next = el.clientWidth;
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
  }, [isLight]);

  return (
    <nav
      aria-label={t('底部导航')}
      className={cn(
        'fixed inset-x-2 z-40 h-[var(--tabbar-h)] md:hidden',
        'transition-opacity duration-200',
        keyboardOpen ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
      style={{ bottom }}
    >
      {isLight ? (
        /* ---------------- Light: double-island open/close ---------------- */
        <div ref={trackRef} className="relative h-full w-full">
          {/* Left / right white capsule islands. Width animates with the active slot. */}
          <span
            aria-hidden="true"
            className="tabbar-duo-island absolute left-0 top-[2px] h-[52px] rounded-full"
            style={{
              width: duoLeftWidth,
              opacity: duoLeftWidth > 0 ? 1 : 0,
              transitionProperty: 'width, opacity',
              transitionDuration: `${TRACK_MS}ms`,
              transitionTimingFunction: TRACK_EASE,
            }}
          />
          <span
            aria-hidden="true"
            className="tabbar-duo-island absolute right-0 top-[2px] h-[52px] rounded-full"
            style={{
              width: duoRightWidth,
              opacity: duoRightWidth > 0 ? 1 : 0,
              transitionProperty: 'width, opacity',
              transitionDuration: `${TRACK_MS}ms`,
              transitionTimingFunction: TRACK_EASE,
            }}
          />

          {/* Blue active circle floating slightly above the islands. */}
          <span
            aria-hidden="true"
            className="tabbar-duo-active pointer-events-none absolute left-0 z-[5] rounded-full"
            style={{
              width: DUO_CIRCLE,
              height: DUO_CIRCLE,
              top: DUO_CIRCLE_Y,
              transform: `translate3d(${islandX - duoRadius}px, 0, 0)`,
              opacity: hasIsland ? 1 : 0,
              transitionProperty: 'transform, opacity',
              transitionDuration: `${TRACK_MS}ms`,
              transitionTimingFunction: TRACK_EASE,
            }}
          />

          <ul className="relative z-10 flex h-full w-full items-center">
            {TABS.map((tab, index) => {
              const Icon = tab.icon;
              const active = index === activeIndex;
              return (
                <li key={tab.to} className="h-full min-w-0 flex-1">
                  <NavLink
                    to={tab.to}
                    end={tab.end}
                    data-own-tap-feedback
                    aria-label={t(tab.label)}
                    className={cn(
                      'group relative flex h-full w-full items-center justify-center rounded-full',
                      active ? 'text-white' : 'text-[#172033]',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 transition-[top,color]"
                      style={{
                        top: active ? DUO_CIRCLE_Y + duoRadius - 6 : '50%',
                        transform: 'translate(-50%, -50%)',
                        transitionProperty: 'top, color',
                        transitionDuration: `${Math.round(TRACK_MS * 0.82)}ms`,
                        transitionTimingFunction: TRACK_EASE,
                      }}
                    >
                      <Icon className="size-[20px]" strokeWidth={active ? 2.1 : 1.8} />
                    </span>
                    <span
                      className={cn(
                        'pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] leading-none',
                        active ? 'font-semibold' : 'font-medium',
                      )}
                      style={{
                        top: 35,
                        color: active ? '#ffffff' : '#172033',
                      }}
                    >
                      {t(tab.label)}
                    </span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        /* ---------------- Dark: floating-island yield + notch ---------------- */
        <div ref={trackRef} className="relative h-full w-full">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div
              className="tabbar-surface absolute inset-0 rounded-[26px] border border-[var(--line-soft)] bg-[var(--glass-bg)] backdrop-blur-[20px] backdrop-saturate-150 shadow-[0_1px_0_0_var(--glass-highlight)_inset]"
              style={
                hasIsland
                  ? {
                      WebkitMaskImage: NOTCH_MASK,
                      maskImage: NOTCH_MASK,
                      WebkitMaskRepeat: 'no-repeat',
                      maskRepeat: 'no-repeat',
                      WebkitMaskSize: '300% 100%',
                      maskSize: '300% 100%',
                      WebkitMaskPosition: `${maskPositionX}px 0px`,
                      maskPosition: `${maskPositionX}px 0px`,
                      transitionProperty: '-webkit-mask-position, mask-position',
                      transitionDuration: `${TRACK_MS}ms`,
                      transitionTimingFunction: TRACK_EASE,
                    }
                  : undefined
              }
            />
          </div>

          <span
            aria-hidden="true"
            className="tabbar-island pointer-events-none absolute left-0 top-0 z-[5] size-[46px] rounded-full"
            style={{
              transform: `translate3d(${islandX - ISLAND_SIZE / 2}px, ${ISLAND_CENTER_Y - ISLAND_SIZE / 2}px, 0)`,
              opacity: hasIsland ? 1 : 0,
              transitionProperty: 'transform, opacity',
              transitionDuration: `${TRACK_MS}ms`,
              transitionTimingFunction: TRACK_EASE,
            }}
          />

          <ul className="relative z-10 flex h-full w-full items-center">
            {TABS.map((tab, index) => {
              const Icon = tab.icon;
              const active = index === activeIndex;
              return (
                <li key={tab.to} className="h-full min-w-0 flex-1">
                  <NavLink
                    to={tab.to}
                    end={tab.end}
                    aria-label={t(tab.label)}
                    data-own-tap-feedback
                    className={cn(
                      'group relative flex h-full w-full items-center justify-center rounded-full',
                      active ? 'text-[#101423]' : 'text-faint hover:text-muted',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 transition-[top,color]"
                      style={{
                        top: active ? ISLAND_CENTER_Y : '50%',
                        transform: 'translate(-50%, -50%)',
                        transitionProperty: 'top, color',
                        transitionDuration: `${Math.round(TRACK_MS * 0.82)}ms`,
                        transitionTimingFunction: TRACK_EASE,
                      }}
                    >
                      <Icon className="size-[21px]" strokeWidth={active ? 2 : 1.65} />
                    </span>
                    <span
                      aria-hidden={!active}
                      className="absolute left-1/2 whitespace-nowrap text-[11px] font-medium leading-none text-[var(--color-accent-soft)]"
                      style={{
                        top: 30,
                        transform: active ? 'translate(-50%, 0)' : 'translate(-50%, 4px)',
                        opacity: active ? 1 : 0,
                        transitionProperty: 'opacity, transform',
                        transitionDuration: '200ms',
                        transitionTimingFunction: 'ease-out',
                      }}
                    >
                      {t(tab.label)}
                    </span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </nav>
  );
}
