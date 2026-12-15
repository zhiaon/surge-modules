import { Suspense, lazy } from 'react';
import { siteConfig } from '@/config/site';
import { useAsync } from '@/hooks/useAsync';
import { categoryService } from '@/services/categoryService';
import { moduleService } from '@/services/moduleService';
import { snapshots } from '@/lib/publicSnapshots';
import { Hero } from './Hero';
import { CategorySection } from './CategorySection';
import { RecentUpdates } from './RecentUpdates';
import { LibraryPreview, PlatformIntro } from './LibraryPreview';
import { usePageMeta } from '@/hooks/usePageMeta';
import { closeStatSheet, useStatSheet } from '@/stores/statSheet';
import { useI18n } from '@/i18n';

// The stat drawers are only mounted after a tile is tapped and they drag in the
// bottom sheet, its gesture code and framer-motion. Keep them off the home page's
// critical path.
const StatSheets = lazy(() =>
  import('@/components/home/StatSheets').then((m) => ({ default: m.StatSheets })));

/**
 * Home page composition only — every block owns its own data needs and
 * loading state, so a slow section never blocks the hero from painting.
 *
 * Every read is bound to a public snapshot: coming back from the bottom tab bar
 * paints the real cards on the first frame instead of a grid of skeletons, and
 * the fetch that still runs behind it refreshes them.
 */
export function HomePage() {
  const { t } = useI18n();
  usePageMeta({
    title: t(siteConfig.tagline),
    description: t(siteConfig.description),
    path: '/',
  });

  // Everything above the fold comes from one small file: the counters, the
  // five update rows and the six preview cards. The full catalogue is no
  // longer fetched here — nothing on the home page reads past the sixth row,
  // and the stat sheets pull it themselves once one is opened.
  const home = useAsync(() => moduleService.getHome(), [], snapshots.home());
  const categories = useAsync(
    () => categoryService.getCategories(),
    [],
    snapshots.categories(),
  );

  const homeLoading = home.status === 'loading' || home.status === 'idle';

  const topCategory = categories.data
    ? [...categories.data].sort((a, b) => b.moduleCount - a.moduleCount)[0]
    : undefined;

  // A stat sheet needs the whole catalogue; it asks for it on open.
  const { kind } = useStatSheet();

  return (
    <>
      <Hero stats={home.data?.stats} rulesets={home.data?.rulesets} topCategory={topCategory} />

      {/* each block owns its own failure: one dead section must not blank the page */}
      <CategorySection
        categories={categories.data}
        loading={categories.status === 'loading' || categories.status === 'idle'}
        error={categories.error}
        onRetry={categories.reload}
      />
      <RecentUpdates
        modules={home.data?.recent}
        loading={homeLoading}
        error={home.error}
        onRetry={home.reload}
      />
      <LibraryPreview
        modules={home.data?.preview}
        total={home.data?.total}
        loading={homeLoading}
        error={home.error}
        onRetry={home.reload}
      />
      <PlatformIntro />

      {/* Only mount the drawers once one is actually open: a lazily imported
          component still loads its chunk as soon as it is rendered, and this one
          drags in the bottom sheet and framer-motion with it. */}
      {kind && (
        <Suspense fallback={null}>
          <StatSheets kind={kind} onClose={closeStatSheet} />
        </Suspense>
      )}
    </>
  );
}
