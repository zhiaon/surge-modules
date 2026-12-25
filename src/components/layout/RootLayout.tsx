import { Outlet, useLocation } from 'react-router-dom';
import { Suspense, lazy, useEffect } from 'react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { MobileTabBar } from './MobileTabBar';
import { closeModuleSheet, useModuleSheet } from '@/stores/moduleSheet';
import { analyticsService } from '@/services/analyticsService';
import { ScrollToTop } from './ScrollToTop';
import { ScrollJumps } from './ScrollJumps';
import { NoticeTicker } from './NoticeTicker';
import { AppPromoPopup } from '@/components/ads/AppPromoPopup';
import { useI18n } from '@/i18n';
import { useScrollGlass } from '@/hooks/useScrollGlass';
import { useRoutePrefetch } from '@/hooks/useRoutePrefetch';

// The detail sheet pulls in the dialog, the merge logic and framer-motion. It is
// only mounted once a card is tapped, so it has no business in the entry chunk.
const ModuleDetailSheet = lazy(() =>
  import('@/components/modules/ModuleDetailSheet').then((m) => ({ default: m.ModuleDetailSheet })));

/** Pages are code-split, so a route change may wait one tick for its chunk. */
function PageFallback() {
  return <div className="min-h-[60svh]" aria-busy="true" aria-live="polite" />;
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

  // Preload the detail chunk only for an actual detail entry, not a tab tap.
  useEffect(() => {
    let done = false;
    const load = (event: Event) => {
      if (done || !(event.target instanceof Element)) return;
      if (!event.target.closest('[data-module-detail]')) return;
      if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
      done = true;
      cleanup();
      void import('@/components/modules/ModuleDetailSheet').catch(() => {
        // The lazy entry can retry when it is opened if preloading fails.
      });
    };
    const opts: AddEventListenerOptions = { passive: true };
    const cleanup = () => {
      window.removeEventListener('pointerdown', load, opts);
      window.removeEventListener('touchstart', load, opts);
      window.removeEventListener('keydown', load, opts);
    };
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
        <NoticeTicker />
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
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
      <AppPromoPopup />
    </div>
  );
}
