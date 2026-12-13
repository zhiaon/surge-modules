/**
 * Discover's filter-panel reset must be one URL navigation, not a series of
 * updates cloned from the same render's stale search params.
 * Mount the real page and router: no copied reset algorithm or mocked handler.
 */
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const dom = new Window({ url: 'https://example.test/discover' });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: key === 'window' ? dom : (dom as any)[key],
  });
}
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
window.localStorage.setItem('surge-modules:lang:v1', 'zh');
// No network or catalogue is needed to exercise the page's real controls.
globalThis.fetch = async (input) => {
  const path = String(input);
  assert.ok(['/data/modules.json', '/data/categories.json'].includes(path), `Unexpected request: ${path}`);
  return new Response('[]', { headers: { 'content-type': 'application/json' } });
};

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { createMemoryRouter, RouterProvider } = await import('react-router-dom');
const { DiscoverPage } = await import('../src/pages/Discover/DiscoverPage');
const { act } = React;
let passed = 0;
const failures: string[] = [];
async function test(name: string, run: () => Promise<void>) {
  try { await run(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}

function button(host: HTMLElement, label: string): HTMLButtonElement {
  const found = Array.from(host.querySelectorAll('button')).find((item) => item.textContent?.trim() === label);
  assert.ok(found, `Missing button: ${label}`);
  return found;
}

async function withPage(search: string, run: (page: {
  host: HTMLElement;
  router: ReturnType<typeof createMemoryRouter>;
  navigations: string[];
}) => Promise<void>) {
  const host = document.createElement('div');
  document.body.append(host);
  const router = createMemoryRouter([
    { path: '/discover', element: React.createElement(DiscoverPage) },
  ], { initialEntries: [`/discover${search}#results`] });
  const navigations: string[] = [];
  let location = router.state.location;
  // Each real setParams call navigates, even when React batches its renders.
  const unsubscribe = router.subscribe((state) => {
    if (state.location !== location) {
      location = state.location;
      navigations.push(location.search);
    }
  });
  const root = createRoot(host);
  try {
    await act(async () => root.render(React.createElement(RouterProvider, { router })));
    assert.equal(router.state.location.search, search, 'mount must retain the supplied filters and page');
    assert.equal(navigations.length, 0, 'mount must not navigate');
    await act(async () => button(host, '筛选').click());
    assert.equal(host.querySelector('[aria-controls="filter-panel"]')?.getAttribute('aria-expanded'), 'true');
    await run({ host, router, navigations });
  } finally {
    await act(async () => root.unmount());
    unsubscribe();
    router.dispose();
    host.remove();
  }
}

async function resetAndExpect(search: string, expected: string) {
  await withPage(search, async ({ host, router, navigations }) => {
    await act(async () => button(host, '重置筛选').click());
    const next = new URLSearchParams(router.state.location.search);
    assert.deepEqual([...next], [...new URLSearchParams(expected)], 'only structural filters and page may be removed');
    assert.equal(navigations.length, 1, 'one click must call setParams exactly once');
    assert.equal(router.state.historyAction, 'REPLACE', 'reset must replace, not push, browser history');
    assert.equal(router.state.location.pathname, '/discover');
    for (const key of ['owner', 'category', 'tag', 'panel', 'page']) {
      assert.equal(next.has(key), false, `${key} must be absent`);
    }
    assert.equal(Array.from(host.querySelectorAll('button')).some((item) => item.textContent?.trim() === '重置筛选'), false);
    assert.equal(host.querySelector<HTMLInputElement>('[aria-label="筛选模块"]')?.value, next.get('q') ?? '');
    const sortLabel = next.get('sort') === 'name' ? '名称' : next.get('sort') === 'updated' ? '最近更新' : '推荐';
    assert.equal(button(host, sortLabel).getAttribute('aria-pressed'), 'true');
  });
}

await test('all filters and a non-first page clear atomically while query, sort and unrelated params survive', () =>
  resetAndExpect('?owner=alice%2Fmodules&category=tools&tag=ads&panel=1&page=4&q=hello+world&sort=updated&utm_source=review&view=grid',
    'q=hello+world&sort=updated&utm_source=review&view=grid'));

await test('multiple filters without panel do not revive after the last stale update', () =>
  resetAndExpect('?owner=alice&category=tools&tag=ads&page=3&q=%E9%9D%A2%E6%9D%BF&sort=name&extra=&extra=second',
    'q=%E9%9D%A2%E6%9D%BF&sort=name&extra=&extra=second'));

await test('duplicate filter and page keys all disappear, duplicate unrelated keys remain', () =>
  resetAndExpect('?owner=a&owner=b&category=tools&category=other&tag=x&tag=y&panel=1&panel=0&page=2&page=8&q=one%26two&sort=name&keep=1&keep=2',
    'q=one%26two&sort=name&keep=1&keep=2'));

for (const filter of ['owner=alice', 'category=tools', 'tag=ads', 'panel=1']) {
  await test(`a lone ${filter.split('=')[0]} filter resets pagination without adding query or sort defaults`, () =>
    resetAndExpect(`?${filter}&page=7&keep=yes`, 'keep=yes'));
}

await test('reset on the implicit first page preserves explicit empty query and recommended sort', () =>
  resetAndExpect('?owner=alice&panel=1&q=&sort=recommended&keep=%E4%B8%AD%E6%96%87',
    'q=&sort=recommended&keep=%E4%B8%AD%E6%96%87'));

await test('on the first page the separate clear-all control clears query, sort and unrelated params', async () => {
  // Baseline clear-all on later pages has a separate stale pagination-effect
  // race. Keep this control on page 1; reset pagination is covered above.
  await withPage('?owner=alice&category=tools&tag=ads&panel=1&q=hello&sort=name&keep=yes', async ({ host, router, navigations }) => {
    await act(async () => button(host, '清除全部').click());
    assert.equal(router.state.location.search, '');
    assert.equal(navigations.length, 1);
    assert.equal(host.querySelector<HTMLInputElement>('[aria-label="筛选模块"]')?.value, '');
  });
});

// Regression: clearing everything from a later page used to be undone. The
// click wrote an empty URL, then the pagination effect cloned the *previous*
// render's search params (still holding owner/category/tag/panel) and wrote
// them back without the page — so the filters reappeared right after 清除全部.
await test('clear-all on a later page is not undone by the stale pagination effect', async () => {
  await withPage('?owner=alice%2Fmodules&category=tools&tag=ads&panel=1&page=2&q=hello&sort=name', async ({ host, router, navigations }) => {
    await act(async () => button(host, '清除全部').click());
    assert.equal(router.state.location.search, '', 'the filters cleared by the click must stay cleared');
    assert.equal(navigations.length, 1, 'one clear-all click must call setParams exactly once');
    assert.equal(router.state.historyAction, 'REPLACE', 'clear-all must replace, not push, browser history');
    assert.equal(router.state.location.pathname, '/discover');
    assert.equal(host.querySelector<HTMLInputElement>('[aria-label="筛选模块"]')?.value, '');
    assert.equal(button(host, '推荐').getAttribute('aria-pressed'), 'true');
    assert.equal(Array.from(host.querySelectorAll('button')).some((item) => item.textContent?.trim() === '清除全部'), false);
  });
});

// Same race with a single search filter: the search box's own state change is
// what lets the pagination effect run before the cleared URL is committed.
await test('clear-all on a later page with only a query stays cleared', async () => {
  await withPage('?q=%E9%9D%A2%E6%9D%BF&page=5', async ({ host, router, navigations }) => {
    await act(async () => button(host, '清除全部').click());
    assert.equal(router.state.location.search, '', 'clearing a query must not bring the query back');
    assert.equal(navigations.length, 1);
    assert.equal(router.state.historyAction, 'REPLACE');
    assert.equal(host.querySelector<HTMLInputElement>('[aria-label="筛选模块"]')?.value, '');
  });
});

// Behavior that must not change: a page-only navigation (翻页) keeps the
// filters and never triggers the filter-reset effect.
await test('paging to a later page keeps every filter and is not reset by the effect', async () => {
  await withPage('?tag=ads&q=hello&page=1', async ({ router, navigations }) => {
    await act(async () => {
      await router.navigate('/discover?tag=ads&q=hello&page=2');
    });
    assert.equal(router.state.location.search, '?tag=ads&q=hello&page=2');
    assert.equal(navigations.length, 1, 'a page-only change must not write the URL again');
  });
});

// Behavior that must not change: a shared link restores filters and page as-is.
await test('a shared link with filters and a page is restored without rewriting the URL', async () => {
  await withPage('?owner=alice&category=tools&tag=ads&panel=1&page=2&q=hello&sort=name', async ({ router, navigations }) => {
    const next = new URLSearchParams(router.state.location.search);
    assert.equal(next.get('page'), '2');
    assert.equal(next.get('owner'), 'alice');
    assert.equal(next.get('category'), 'tools');
    assert.equal(next.get('tag'), 'ads');
    assert.equal(next.get('panel'), '1');
    assert.equal(next.get('sort'), 'name');
    assert.equal(navigations.length, 0, 'remounting a shared link must not navigate');
  });
});

await dom.happyDOM.close();
console.log(`\ndiscover-reset: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
