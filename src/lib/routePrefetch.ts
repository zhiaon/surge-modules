/**
 * Warm the route chunks before a tab is tapped.
 *
 * The pages are code-split, so the first visit to a tab waits for a small chunk
 * and React shows the Suspense placeholder meanwhile — a blank beat right where
 * a bottom bar is supposed to feel instant. Fetching the chunk on `pointerdown`
 * (which fires a beat before the click) removes that beat on the first tap, and
 * an idle prefetch removes it on the very first one.
 */
const LOADERS: Record<string, () => Promise<unknown>> = {
  '/discover': () => import('@/pages/Discover/DiscoverPage'),
  '/favorites': () => import('@/pages/Favorites/FavoritesPage'),
  '/rules': () => import('@/pages/Rules/RulesPage'),
  '/updates': () => import('@/pages/Updates/UpdatesPage'),
  '/collection': () => import('@/pages/Collection/CollectionPage'),
  '/help': () => import('@/pages/SiteHelpPage'),
  '/privacy': () => import('@/pages/SiteHelpPage'),
};

const started = new Set<string>();

/** Kick off the import for `to`; safe to call repeatedly. */
export function prefetchRoute(to: string): void {
  const path = to.split(/[?#]/)[0];
  if (started.has(path) || !LOADERS[path]) return;
  started.add(path);
  void LOADERS[path]().catch(() => started.delete(path));
}

/** The tabs a thumb can reach in one tap. */
export function prefetchTabs(): void {
  ['/discover', '/rules', '/updates'].forEach(prefetchRoute);
}
