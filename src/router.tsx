import { lazy, useEffect } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, useParams } from 'react-router-dom';
import { openModuleSheet } from '@/stores/moduleSheet';
import { RootLayout } from '@/components/layout/RootLayout';
import { HomePage } from '@/pages/Home/HomePage';
import { NotFoundPage } from '@/pages/NotFound';
import { ErrorPage } from '@/pages/ErrorPage';

// Every page except the landing one is fetched on demand. Importing them
// eagerly put the whole site — the 1 500-module list, the changelog, the help
// text — into the entry chunk, so opening the home page downloaded all of it.
const DiscoverPage = lazy(() =>
  import('@/pages/Discover/DiscoverPage').then((m) => ({ default: m.DiscoverPage })));
const FavoritesPage = lazy(() =>
  import('@/pages/Favorites/FavoritesPage').then((m) => ({ default: m.FavoritesPage })));
const UpdatesPage = lazy(() =>
  import('@/pages/Updates/UpdatesPage').then((m) => ({ default: m.UpdatesPage })));
const CollectionPage = lazy(() =>
  import('@/pages/Collection/CollectionPage').then((m) => ({ default: m.CollectionPage })));
const SiteHelpPage = lazy(() =>
  import('@/pages/SiteHelpPage').then((m) => ({ default: m.SiteHelpPage })));
const RulesPage = lazy(() =>
  import('@/pages/Rules/RulesPage').then((m) => ({ default: m.RulesPage })));

/**
 * Legacy /modules/:slug links open the detail sheet over the module list.
 * Kept as a redirect so shared URLs and search results never dead-end.
 */
function ModuleSlugRedirect() {
  const { slug } = useParams();
  useEffect(() => {
    if (slug) openModuleSheet(slug);
  }, [slug]);
  return <Navigate to="/discover" replace />;
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    // Any render error inside a page lands here instead of React Router's
    // developer error screen.
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'discover', element: <DiscoverPage /> },
      { path: 'favorites', element: <FavoritesPage /> },
      { path: 'rules', element: <RulesPage /> },
      { path: 'updates', element: <UpdatesPage /> },
      { path: 'collection', element: <CollectionPage /> },
      { path: 'help', element: <SiteHelpPage /> },
      // 隐私说明页已撤掉；旧链接落到使用说明。
      { path: 'privacy', element: <Navigate to="/help" replace /> },
      // The About page is gone; keep the URL working by sending people home.
      { path: 'about', element: <Navigate to="/" replace /> },
      // The full detail page is gone: modules open in the detail sheet. Old
      // shared links still land somewhere sensible instead of a 404 — the
      // sheet opens over the discover list.
      { path: 'modules/:slug', element: <ModuleSlugRedirect /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
