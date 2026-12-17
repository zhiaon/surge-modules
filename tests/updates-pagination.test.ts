/** Real page + controllable service promises: module update paging (10 per page). */
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import type { ListResult, ModuleVersion, ModuleWithMeta } from '../src/types';

const dom = new Window({ url: 'https://example.test/updates' });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, { configurable: true, value: key === 'window' ? dom : (dom as any)[key] });
}
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
window.localStorage.setItem('surge-modules:lang:v1', 'zh');
// Prevent the real AdSlot from loading a third-party script in this DOM test.
(window as any).adsbygoogle = [];
globalThis.fetch = async (input) => {
  assert.equal(String(input), '/data/status.json', 'only the optional status asset may be fetched');
  return new Response(null, { status: 404 });
};

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { MemoryRouter } = await import('react-router-dom');
const { moduleService } = await import('../src/services/moduleService');
const { rulesetService } = await import('../src/services/rulesetService');
const { clearPublicSnapshots, snapshots } = await import('../src/lib/publicSnapshots');
const { clearPageStates } = await import('../src/hooks/usePageState');
const { UpdatesPage } = await import('../src/pages/Updates/UpdatesPage');
const { act } = React;
type Releases = ListResult<ModuleWithMeta>;
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const requests: Array<ReturnType<typeof deferred<Releases>> & { limit: number }> = [];
const versionRequests: string[] = [];
moduleService.getModules = (params = {}) => {
  assert.equal(params.sort, 'updated');
  assert.ok(params.perPage);
  const request = { ...deferred<Releases>(), limit: params.perPage };
  requests.push(request);
  return request.promise;
};
moduleService.getAnnouncements = async () => [];
rulesetService.getUpdates = async () => ({ events: [] });
moduleService.getVersions = async (slug) => {
  versionRequests.push(slug);
  return [{
    id: `${slug}:old`, moduleId: slug, version: '0.9', changelog: '',
    releasedAt: '2026-01-01T00:00:00Z', kind: 'content', added: 1, removed: 0,
    sections: { Rule: { added: 1, removed: 0 } }, note: '历史版本保留标记',
  } satisfies ModuleVersion];
};
const items: ModuleWithMeta[] = Array.from({ length: 200 }, (_, i) => ({
  id: `release-${i + 1}`, slug: `release-${i + 1}`, name: `回归更新 ${i + 1}`,
  description: '分页回归夹具', author: 'tester', categoryId: 'tools', tags: [],
  version: '1.0', updatedAt: i < 80 ? '2026-01-02T00:00:00Z' : '2026-01-01T00:00:00Z',
  rawUrl: `https://example.test/${i + 1}.sgmodule`, isFeatured: false, isPublished: true,
  category: { id: 'tools', slug: 'tools', name: '工具', description: '', sortOrder: 1, isVisible: true },
  source: 'api',
}));
const result = (count: number): Releases => ({ items: items.slice(0, count), total: items.length });
function section(host: HTMLElement): HTMLElement {
  const found = host.querySelector<HTMLElement>('section[aria-labelledby="module-versions"]');
  assert.ok(found);
  return found;
}
function rows(host: HTMLElement): HTMLElement[] {
  return Array.from(section(host).querySelectorAll<HTMLElement>('article'));
}
function button(host: HTMLElement, label: string): HTMLButtonElement {
  const found = Array.from(host.querySelectorAll('button')).find((node) =>
    node.getAttribute('aria-label') === label || node.textContent?.trim() === label);
  assert.ok(found, `Missing button: ${label}`);
  return found;
}
async function click(host: HTMLElement, label: string) {
  await act(async () => button(host, label).click());
}
async function nextPage(host: HTMLElement, times = 1) {
  for (let i = 0; i < times; i++) await click(host, '下一页');
}
function firstName(host: HTMLElement): string {
  return rows(host)[0]?.querySelector('a')?.textContent?.trim() ?? '';
}
async function withPage(run: (host: HTMLElement) => Promise<void>, clear = true, clearView = true) {
  if (clear) clearPublicSnapshots();
  if (clearView) clearPageStates();
  requests.length = 0;
  versionRequests.length = 0;
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(React.createElement(MemoryRouter, { initialEntries: ['/updates'] }, React.createElement(UpdatesPage))));
    await run(host);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
}
let passed = 0;
const failures: string[] = [];
async function test(name: string, run: () => Promise<void>) {
  try { await run(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}

await test('shows 10 releases per page with previous/next within the 80-row window', () => withPage(async (host) => {
  assert.deepEqual(requests.map((r) => r.limit), [80]);
  assert.equal(rows(host).length, 0, 'initial load shows the normal skeleton state');
  await act(async () => requests[0].resolve(result(80)));
  assert.equal(rows(host).length, 10);
  assert.equal(firstName(host), '回归更新 1');
  assert.match(section(host).textContent ?? '', /共 200 条 · 第 1\/20 页/);
  assert.equal(button(host, '上一页').disabled, true);
  assert.equal(button(host, '下一页').disabled, false);

  await click(host, '下一页');
  assert.equal(requests.length, 1, 'pages inside the loaded window never refetch');
  assert.equal(rows(host).length, 10);
  assert.equal(firstName(host), '回归更新 11');
  assert.match(section(host).textContent ?? '', /共 200 条 · 第 2\/20 页/);
  assert.equal(button(host, '上一页').disabled, false);

  await click(host, '上一页');
  assert.equal(firstName(host), '回归更新 1');
  assert.equal(button(host, '上一页').disabled, true);
  assert.equal(requests.length, 1);
}));

await test('expanded release stays expanded across page turns', () => withPage(async (host) => {
  await act(async () => requests[0].resolve(result(80)));
  await click(rows(host)[0], '查看以往版本');
  assert.ok(host.querySelector('#release-release-1'));
  assert.equal(versionRequests.length, 1);

  await click(host, '下一页');
  assert.equal(rows(host).length, 10);
  assert.equal(host.querySelector('#release-release-1'), null);

  await click(host, '上一页');
  await act(async () => {});
  const history = host.querySelector('#release-release-1');
  assert.ok(history, 'page return restores the remembered open row');
  assert.match(history.textContent ?? '', /历史版本保留标记/);
  assert.equal(button(rows(host)[0], '收起').getAttribute('aria-expanded'), 'true');
}));

await test('a page past the window loads the next 80-row window; failure retries the same key', () => withPage(async (host) => {
  await act(async () => requests[0].resolve(result(80)));
  await nextPage(host, 7);
  assert.equal(firstName(host), '回归更新 71');
  assert.match(section(host).textContent ?? '', /第 8\/20 页/);
  assert.equal(requests.length, 1, 'pages 1-8 all ride on the 80-row window');

  await click(host, '下一页');
  assert.deepEqual(requests.map((r) => r.limit), [80, 160]);
  assert.equal(rows(host).length, 0, 'unloaded page shows skeletons, not an empty state');
  assert.equal(button(host, '下一页').disabled, true, 'next waits for the window to arrive');
  assert.equal(button(host, '上一页').disabled, false);
  await click(host, '下一页');
  assert.equal(requests.length, 2, 'disabled next cannot skip another page');
  assert.equal(snapshots.releases(160).peek(), undefined);

  await act(async () => requests[1].reject(new Error('window offline')));
  assert.match(section(host).textContent ?? '', /更新记录加载失败/);
  assert.match(section(host).textContent ?? '', /window offline/);
  assert.equal(snapshots.releases(160).peek(), undefined);
  assert.equal(requests.length, 2);

  await click(host, '重试');
  assert.deepEqual(requests.map((r) => r.limit), [80, 160, 160]);
  assert.equal(rows(host).length, 0);
  const second = result(160);
  await act(async () => requests[2].resolve(second));
  assert.equal(rows(host).length, 10);
  assert.equal(firstName(host), '回归更新 81');
  assert.match(section(host).textContent ?? '', /共 200 条 · 第 9\/20 页/);
  assert.equal(button(host, '下一页').disabled, false);
  assert.equal(snapshots.releases(160).peek(), second, 'only successful windows are saved');
  assert.ok(snapshots.releases(80).peek(), 'smaller window snapshot is untouched');

  await click(host, '上一页');
  assert.equal(firstName(host), '回归更新 71');
  assert.equal(requests.length, 3, 'going back never refetches the kept window');
}));

await test('cold failure keeps the normal retry path without fabricating snapshots', () => withPage(async (host) => {
  await act(async () => requests[0].reject(new Error('initial load offline')));
  assert.equal(rows(host).length, 0);
  assert.match(section(host).textContent ?? '', /更新记录加载失败/);
  assert.equal(snapshots.releases(80).peek(), undefined);
  await click(host, '重试');
  assert.deepEqual(requests.map((r) => r.limit), [80, 80]);
  assert.equal(rows(host).length, 0);
  await act(async () => requests[1].resolve(result(80)));
  assert.equal(rows(host).length, 10);
  assert.equal(section(host).querySelector('[role="alert"]'), null);
}));

await test('revisit restores the remembered page from the 80-row snapshot', async () => {
  clearPublicSnapshots();
  const first = result(80);
  snapshots.releases(80).save(first);
  await withPage(async (host) => {
    assert.deepEqual(requests.map((r) => r.limit), [80]);
    assert.equal(rows(host).length, 10);
    assert.equal(firstName(host), '回归更新 1');
    await click(host, '下一页');
    assert.equal(firstName(host), '回归更新 11');
  }, false);
  await withPage(async (host) => {
    assert.deepEqual(requests.map((r) => r.limit), [80], 'refresh uses the remembered window');
    assert.equal(rows(host).length, 10, 'remembered page renders from the snapshot immediately');
    assert.equal(firstName(host), '回归更新 11');
    assert.match(section(host).textContent ?? '', /共 200 条 · 第 2\/20 页/);
    await act(async () => requests[0].resolve(first));
    assert.equal(firstName(host), '回归更新 11');
  }, false, false);
});

await dom.happyDOM.close();
console.log(`\nupdates-pagination: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
