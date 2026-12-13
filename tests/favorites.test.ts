import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const dom = new Window({ url: 'https://example.test/' });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: key === 'window' ? dom : (dom as any)[key],
  });
}

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
window.localStorage.setItem('surge-modules:lang:v1', 'zh');

const category = { id: 'cat-tools', slug: 'tools', name: 'Tools', description: 'Utilities', sortOrder: 1 };
const catalogue = Array.from({ length: 130 }, (_, index) => ({
  id: `module-${index}`, slug: `module-${index}`, name: `Module ${index}`,
  description: `Description ${index}`, author: 'Example', category,
  tags: ['tools'], version: `1.0.${index}`,
  updatedAt: new Date(Date.UTC(2026, 10, 25) - index * 86400000).toISOString(),
  rawUrl: `https://example.test/m/module-${index}.sgmodule`,
  repositoryUrl: 'https://example.test/source', isFeatured: false,
  health: 'ok', healthReason: null, hasPanel: index % 2 === 0,
}));
let catalogueFetches = 0;
globalThis.fetch = async (input) => {
  const path = String(input);
  if (path === '/data/modules.json') {
    catalogueFetches++;
    return new Response(JSON.stringify(catalogue), { headers: { 'content-type': 'application/json' } });
  }
  if (path === '/data/categories.json') {
    return new Response(JSON.stringify([category]), { headers: { 'content-type': 'application/json' } });
  }
  throw new Error(`Unexpected request: ${path}`);
};

const { api } = await import('../src/services/apiClient');
const { moduleService } = await import('../src/services/moduleService');
const { favoriteService } = await import('../src/services/favoriteService');
const { favoritesStore, useFavorites } = await import('../src/stores/favorites');
const React = await import('react');
const { act } = React;
const { createRoot } = await import('react-dom/client');
const { FavoriteButton } = await import('../src/components/modules/FavoriteButton');
const { toast } = await import('../src/components/feedback/Toast');
const { analyticsService } = await import('../src/services/analyticsService');

const STORAGE_KEY = 'surge-modules:favorites:v1';
const storage = window.localStorage;
const originalSetItem = storage.setItem;
const originalToastShow = toast.show;
const originalTrackFavorite = analyticsService.trackFavorite;
const notices: Parameters<typeof toast.show>[] = [];
const tracked: Array<[string, boolean]> = [];
// Observe feedback at the toast boundary; the store and React click handlers are real.
toast.show = (...args) => { notices.push(args); };
analyticsService.trackFavorite = (id, active) => { tracked.push([id, active]); };

let root: ReturnType<typeof createRoot> | undefined;
let host: HTMLDivElement | undefined;
let storageWrites = 0;
function rejectWrites(name: 'QuotaExceededError' | 'SecurityError') {
  Object.defineProperty(storage, 'setItem', {
    configurable: true,
    value: () => { storageWrites++; throw new dom.DOMException('Storage unavailable', name); },
  });
}
function restoreWrites() {
  Object.defineProperty(storage, 'setItem', { configurable: true, value: originalSetItem });
}
function FavoriteCount() {
  return React.createElement('output', { 'data-favorite-count': '' }, String(useFavorites().length));
}
async function mountButtons() {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(React.createElement(React.Fragment, null,
    React.createElement(FavoriteButton, { moduleId: 'module-100', moduleName: 'Module 100' }),
    React.createElement(FavoriteButton, { moduleId: 'module-100', moduleName: 'Module 100', variant: 'labelled' }),
    React.createElement(FavoriteCount),
  )));
}
async function clickFavorite(index = 0) {
  await act(async () => host!.querySelectorAll<HTMLButtonElement>('button')[index].click());
}
function expectActive(active: boolean) {
  assert.equal(favoritesStore.isFavorite('module-100'), active);
  const buttons = [...host!.querySelectorAll('button')];
  assert.equal(buttons.length, 2);
  for (const button of buttons) assert.equal(button.getAttribute('aria-pressed'), String(active));
  assert.equal(buttons[1].textContent, active ? '已收藏' : '收藏');
  assert.equal(host!.querySelector('output')!.textContent, active ? '1' : '0');
}
function savedIds(): string[] {
  return JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]').map((record: { moduleId: string }) => record.moduleId);
}
function expectWarning(active: boolean) {
  assert.deepEqual(notices.at(-1), active
    ? ['收藏未能保存到浏览器', '仅在当前页面保留，关闭页面后可能丢失。', 'default']
    : ['取消收藏未能保存到浏览器', '仅在当前页面取消，刷新后收藏可能恢复。', 'default']);
  assert.deepEqual(tracked.at(-1), ['module-100', active]);
}
let passed = 0;
const failures: string[] = [];
async function test(name: string, run: () => Promise<void>) {
  restoreWrites();
  favoritesStore.clear();
  notices.length = 0;
  tracked.length = 0;
  storageWrites = 0;
  try { await run(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
  finally {
    restoreWrites();
    if (root) await act(async () => root!.unmount());
    root = undefined;
    host?.remove();
    host = undefined;
  }
}

await test('empty favorites remain empty', async () => {
  assert.deepEqual(await favoriteService.getFavorites(), []);
});
await test('ordinary browsing still defaults to 24 items', async () => {
  const page = await moduleService.getModules();
  assert.equal(page.items.length, 24);
  assert.equal(page.total, catalogue.length);
});
await test('a favorite outside the first 24 modules is resolved', async () => {
  favoritesStore.add('module-100');
  const page = await moduleService.getModules();
  assert.ok(!page.items.some((module) => module.id === 'module-100'));
  assert.deepEqual((await favoriteService.getFavorites()).map(({ module }) => module.id), ['module-100']);
});
await test('more than 24 saved favorites are all returned', async () => {
  for (let index = 50; index < 110; index++) favoritesStore.add(`module-${index}`);
  const expected = favoritesStore.getSnapshot().map((record) => record.moduleId);
  const entries = await favoriteService.getFavorites();
  assert.equal(entries.length, 60);
  assert.deepEqual(entries.map(({ module }) => module.id), expected);
});
await test('favorite ordering and original addedAt values are preserved', async () => {
  for (const id of ['module-129', 'module-0', 'module-100']) favoritesStore.add(id);
  const expected = favoritesStore.getSnapshot().map((record) => ({ ...record }));
  const entries = await favoriteService.getFavorites();
  assert.deepEqual(entries.map(({ module, addedAt }) => ({ moduleId: module.id, addedAt })), expected);
});
await test('duplicate saves do not duplicate resolved favorites', async () => {
  assert.equal(favoritesStore.add('module-100'), true);
  assert.equal(favoritesStore.add('module-100'), false);
  assert.equal((await favoriteService.getFavorites()).length, 1);
});
await test('removing a non-first-page favorite leaves other favorites intact', async () => {
  favoritesStore.add('module-100'); favoritesStore.add('module-129');
  await favoriteService.removeFavorite('module-100');
  assert.deepEqual((await favoriteService.getFavorites()).map(({ module }) => module.id), ['module-129']);
  assert.equal(favoriteService.isFavorite('module-100'), false);
});
await test('unavailable modules do not hide valid favorites or erase saved records', async () => {
  favoritesStore.add('missing-module'); favoritesStore.add('module-100');
  const before = window.localStorage.getItem('surge-modules:favorites:v1');
  assert.deepEqual((await favoriteService.getFavorites()).map(({ module }) => module.id), ['module-100']);
  assert.equal(await favoriteService.count(), 2);
  assert.equal(favoriteService.isFavorite('missing-module'), true);
  assert.equal(window.localStorage.getItem('surge-modules:favorites:v1'), before);
});
await test('resolved favorites retain current version, category and health metadata', async () => {
  favoritesStore.add('module-100');
  const [{ module }] = await favoriteService.getFavorites();
  assert.equal(module.version, '1.0.100');
  assert.equal(module.category.slug, 'tools');
  assert.equal(module.category.description, 'Utilities');
  assert.equal(module.health, 'ok');
  assert.equal(module.hasPanel, true);
});
await test('full-catalogue lookups do not mutate source order or browsing pagination', async () => {
  const before = catalogue.map((module) => module.id);
  const all = await moduleService.getAllModules();
  assert.equal(all.length, catalogue.length);
  assert.deepEqual(all.map((module) => module.id), before);
  const page = await api.listModules({ page: 2, perPage: 24 });
  assert.equal(page.items.length, 24);
  assert.equal(page.items[0].id, 'module-24');
});
await test('full-catalogue lookups reuse the existing shared catalogue request', async () => {
  favoritesStore.add('module-129');
  await Promise.all([favoriteService.getFavorites(), moduleService.getModules(), moduleService.getAllModules()]);
  assert.equal(catalogueFetches, 1);
});

await test('legacy store booleans and async service contracts remain compatible', async () => {
  assert.equal(favoritesStore.add('module-100'), true);
  assert.equal(favoritesStore.add('module-100'), false);
  assert.equal(favoritesStore.remove('missing-module'), false);
  assert.equal(favoritesStore.toggle('module-100'), false);
  assert.equal(favoritesStore.toggle('module-100'), true);
  assert.equal(await favoriteService.removeFavorite('module-100'), undefined);
  assert.equal(await favoriteService.addFavorite('module-129'), undefined);
  assert.equal(await favoriteService.count(), 1);
  assert.equal(favoriteService.isFavorite('module-129'), true);
  rejectWrites('QuotaExceededError');
  assert.equal(favoritesStore.toggle('module-100'), true);
  assert.equal(favoritesStore.toggle('module-100'), false);
});
await test('explicit toggle results separate memory state from persistence and recover', async () => {
  let notifications = 0;
  const unsubscribe = favoritesStore.subscribe(() => { notifications++; });
  try {
    assert.deepEqual(favoritesStore.toggleWithResult('module-100'), { active: true, persisted: true });
    const saved = storage.getItem(STORAGE_KEY);
    rejectWrites('SecurityError');
    assert.deepEqual(favoritesStore.toggleWithResult('module-100'), { active: false, persisted: false });
    assert.equal(storage.getItem(STORAGE_KEY), saved);
    assert.equal(favoritesStore.getSnapshot().length, 0);
    assert.equal(notifications, 2);
    restoreWrites();
    assert.deepEqual(favoritesStore.toggleWithResult('module-129'), { active: true, persisted: true });
    assert.deepEqual(savedIds(), ['module-129']);
    assert.equal(notifications, 3);
  } finally { unsubscribe(); }
});
await test('real icon and labelled button clicks preserve normal add/remove feedback', async () => {
  await mountButtons();
  expectActive(false);
  await clickFavorite();
  expectActive(true);
  assert.deepEqual(savedIds(), ['module-100']);
  assert.deepEqual(notices, [['已加入收藏', 'Module 100', 'success']]);
  assert.deepEqual(tracked, [['module-100', true]]);
  await clickFavorite(1);
  expectActive(false);
  assert.deepEqual(savedIds(), []);
  assert.deepEqual(notices.at(-1), ['已取消收藏', undefined, 'default']);
  assert.deepEqual(tracked.at(-1), ['module-100', false]);
});
for (const errorName of ['QuotaExceededError', 'SecurityError'] as const) {
  await test(`${errorName}: failed add warns, synchronizes memory and can save again`, async () => {
    await mountButtons();
    rejectWrites(errorName);
    await clickFavorite();
    expectActive(true);
    assert.equal(await favoriteService.count(), 1);
    assert.deepEqual(savedIds(), []);
    assert.equal(storageWrites, 1);
    assert.equal(notices.length, 1);
    expectWarning(true);
    restoreWrites();
    await clickFavorite(1);
    expectActive(false);
    assert.deepEqual(notices.at(-1), ['已取消收藏', undefined, 'default']);
    await clickFavorite();
    expectActive(true);
    assert.deepEqual(savedIds(), ['module-100']);
    assert.deepEqual(notices.at(-1), ['已加入收藏', 'Module 100', 'success']);
  });
  await test(`${errorName}: failed removal warns that refresh may restore it and retries`, async () => {
    favoritesStore.add('module-100');
    const before = storage.getItem(STORAGE_KEY);
    await mountButtons();
    rejectWrites(errorName);
    await clickFavorite(1);
    expectActive(false);
    assert.equal(await favoriteService.count(), 0);
    assert.equal(storage.getItem(STORAGE_KEY), before);
    assert.equal(storageWrites, 1);
    assert.equal(notices.length, 1);
    expectWarning(false);
    restoreWrites();
    await clickFavorite();
    expectActive(true);
    assert.deepEqual(notices.at(-1), ['已加入收藏', 'Module 100', 'success']);
    await clickFavorite(1);
    expectActive(false);
    assert.deepEqual(savedIds(), []);
    assert.deepEqual(notices.at(-1), ['已取消收藏', undefined, 'default']);
  });
}

restoreWrites();
toast.show = originalToastShow;
analyticsService.trackFavorite = originalTrackFavorite;
await dom.happyDOM.close();
console.log(`\nfavorites: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
