import { Outlet, useLocation } from 'react-router-dom';
import { Suspense, lazy, useEffect } from 'react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { MobileTabBar } from './MobileTabBar';
import { closeModuleSheet, useModuleSheet } from '@/stores/moduleSheet';
import { analyticsService } from '@/services/analyticsService';
import { ScrollToTop } from './ScrollToTop';
import { ScrollJumps } from './ScrollJumps';
import { useI18n } from '@/i18n';
import { useScrollGlass } from '@/hooks/useScrollGlass';
import { useRoutePrefetch } from '@/hooks/useRoutePrefetch';
import { ModuleCardSkeleton } from '@/components/common/Skeleton';

// The detail sheet pulls in the dialog, the merge logic and framer-motion. It is
// only mounted once a card is tapped, so it has no business in the entry chunk.
const ModuleDetailSheet = lazy(() =>
  import('@/components/modules/ModuleDetailSheet').then((m) => ({ default: m.ModuleDetailSheet })));

/** Pages are code-split, so a route change may wait one tick for its chunk. */
function PageFallback() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6" aria-busy="true" aria-live="polite">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <ModuleCardSkeleton key={i} />)}
      </div>
    </div>
  );
}

export function RootLayout() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const { slug: sheetSlug } = useModuleSheet();
  useScrollGlass();
  useRoutePrefetch();

  // A route change (back button, direct link, search result) must not leave the
  // sheet floating over an unrelated page.
  useEffect(() => {
    closeModuleSheet();
  }, [pathname]);

  useEffect(() => {
    analyticsService.trackPageView();
  }, [pathname]);

  // Opening a module is the main interaction, so fetch its chunk before the tap
  // finishes — but a page that is only being read should not pay for it. Load on
  // the first touch / scroll / key press, or after four idle seconds.
  useEffect(() => {
    let done = false;
    const load = () => {
      if (done) return;
      done = true;
      cleanup();
      void import('@/components/modules/ModuleDetailSheet');
    };
    const opts: AddEventListenerOptions = { passive: true, once: true };
    const cleanup = () => {
      window.removeEventListener('pointerdown', load, opts);
      window.removeEventListener('touchstart', load, opts);
      window.removeEventListener('keydown', load, opts);
    };
    // Deliberate actions only: a reader who just scrolls the home page should
    // not pay 140 KB for a sheet they never open.
    window.addEventListener('pointerdown', load, opts);
    window.addEventListener('touchstart', load, opts);
    window.addEventListener('keydown', load, opts);
    return cleanup;
  }, []);

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100]
                   focus:rounded-[var(--radius-sm)] focus:border focus:border-line focus:bg-raised
                   focus:px-4 focus:py-2 focus:text-[13px]"
      >
        {t('跳到主要内容')}
      </a>

      <SiteHeader />

      <main id="main" className="flex-1">
        {/* Keyed on the path so the entrance runs on every route change. The
            animation has no fill mode: a frozen compositor shows the final frame
            instead of parking the page at opacity 0. */}
        <div key={pathname} className="page-enter">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      <SiteFooter />


      <MobileTabBar />
      <ScrollJumps />

      {/* Detail sheet: opened by card taps and legacy /modules/:slug links. */}
      {sheetSlug && (
        <Suspense fallback={null}>
          <ModuleDetailSheet slug={sheetSlug} onClose={closeModuleSheet} />
        </Suspense>
      )}

      <ScrollToTop />
    </div>
  );
}
