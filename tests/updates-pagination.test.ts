/** Real page + controllable service promises: pagination must not remount rows. */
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
async function expand(host: HTMLElement) {
  await click(rows(host)[0], '查看以往版本');
  const history = host.querySelector<HTMLElement>('#release-release-1');
  assert.ok(history);
  assert.match(history.textContent ?? '', /历史版本保留标记/);
  return history;
}
function retained(host: HTMLElement, original: HTMLElement[], history: HTMLElement, count: number) {
  const current = rows(host);
  assert.equal(current.length, count);
  original.forEach((row, i) => {
    assert.equal(current[i], row, `existing row ${i + 1} must keep its DOM node`);
    assert.equal(row.isConnected, true);
  });
  assert.equal(host.querySelector('#release-release-1'), history, 'expanded history is not remounted');
  assert.equal(button(current[0], '收起').getAttribute('aria-expanded'), 'true');
  assert.equal(versionRequests.length, 1, 'retained history must not be refetched');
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

await test('pending/failed larger windows keep row identity and expansion; retry appends without polluting exact snapshots', () => withPage(async (host) => {
  assert.equal(rows(host).length, 0, 'cold request still shows the normal initial loading state');
  assert.deepEqual(requests.map((r) => r.limit), [80]);
  const first = result(80);
  await act(async () => requests[0].resolve(first));
  const original = rows(host);
  assert.equal(original.length, 80);
  const history = await expand(host);
  assert.equal(snapshots.releases(80).peek(), first);
  assert.equal(snapshots.releases(160).peek(), undefined);

  await click(host, '加载更多');
  assert.deepEqual(requests.map((r) => r.limit), [80, 160]);
  retained(host, original, history, 80);
  assert.equal(button(host, '加载更多').disabled, true);
  await click(host, '加载更多');
  assert.equal(requests.length, 2, 'disabled button cannot skip to another window');
  assert.equal(snapshots.releases(160).peek(), undefined, '80-row display fallback is not a 160 snapshot');
  await act(async () => requests[1].reject(new Error('larger window offline')));
  retained(host, original, history, 80);
  assert.match(section(host).querySelector('[role="alert"]')?.textContent ?? '', /larger window offline/);
  assert.equal(button(host, '加载更多').disabled, true, 'failed window must retry, not skip ahead');
  assert.equal(snapshots.releases(160).peek(), undefined);
  assert.equal(snapshots.releases(80).peek(), first);

  await click(host, '重试');
  assert.deepEqual(requests.map((r) => r.limit), [80, 160, 160]);
  retained(host, original, history, 80);
  assert.equal(section(host).querySelector('[role="alert"]'), null);
  assert.equal(button(host, '加载更多').disabled, true);
  const second = result(160);
  await act(async () => requests[2].resolve(second));
  retained(host, original, history, 160);
  assert.equal(button(host, '加载更多').disabled, false);
  assert.equal(snapshots.releases(80).peek(), first, '80 key retains the exact smaller result');
  assert.equal(snapshots.releases(160).peek(), second, '160 key receives only its successful result');

  // A subsequent window must retain 160, not the original 80-row fallback.
  const largerRows = rows(host);
  await click(host, '加载更多');
  assert.equal(requests[3].limit, 240);
  retained(host, largerRows, history, 160);
  await act(async () => requests[3].reject(new Error('last window offline')));
  retained(host, largerRows, history, 160);
  assert.equal(snapshots.releases(240).peek(), undefined);
  await click(host, '重试');
  assert.equal(requests[4].limit, 240);
  const final = result(200);
  await act(async () => requests[4].resolve(final));
  retained(host, largerRows, history, 200);
  assert.equal(snapshots.releases(80).peek(), first);
  assert.equal(snapshots.releases(160).peek(), second);
  assert.equal(snapshots.releases(240).peek(), final);
  assert.ok(!Array.from(host.querySelectorAll('button')).some((node) => node.textContent?.trim() === '加载更多'));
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
  assert.equal(rows(host).length, 80);
  assert.equal(section(host).querySelector('[role="alert"]'), null);
  assert.equal(snapshots.releases(160).peek(), undefined);
}));

await test('revisit uses only the 80 snapshot; failed background refresh preserves rows and retries the same key', async () => {
  clearPublicSnapshots();
  const first = result(80);
  const second = result(160);
  snapshots.releases(80).save(first);
  snapshots.releases(160).save(second);
  await withPage(async (host) => {
    assert.deepEqual(requests.map((r) => r.limit), [80]);
    assert.equal(rows(host).length, 80, 'a cached larger window cannot replace the 80-row initial request');
    const original = rows(host);
    const history = await expand(host);
    assert.equal(button(host, '加载更多').disabled, true);
    await act(async () => requests[0].reject(new Error('refresh offline')));
    retained(host, original, history, 80);
    assert.match(section(host).querySelector('[role="alert"]')?.textContent ?? '', /refresh offline/);
    await click(host, '重试');
    retained(host, original, history, 80);
    assert.deepEqual(requests.map((r) => r.limit), [80, 80]);
    await act(async () => requests[1].resolve(first));
    retained(host, original, history, 80);
    assert.equal(button(host, '加载更多').disabled, false);
    assert.equal(snapshots.releases(160).peek(), second);
  }, false);
});

await test('expanded rows and the larger window survive a tab round trip', async () => {
  await withPage(async (host) => {
    await act(async () => requests[0].resolve(result(80)));
    const history = await expand(host);
    await click(host, '加载更多');
    assert.equal(requests[1].limit, 160);
    await act(async () => requests[1].resolve(result(160)));
    assert.equal(rows(host).length, 160);
    assert.equal(host.querySelector('#release-release-1'), history);
  });

  await withPage(async (host) => {
    assert.equal(rows(host).length, 160, 'returning shows the larger window immediately');
    assert.deepEqual(requests.map((r) => r.limit), [160], 'refresh uses the remembered window');
    const row = rows(host)[0];
    assert.equal(button(row, '收起').getAttribute('aria-expanded'), 'true');
    await act(async () => {});
    assert.match(row.textContent ?? '', /历史版本保留标记/);
    assert.deepEqual(versionRequests, ['release-1']);

    await act(async () => requests[0].resolve(result(160)));
    assert.equal(button(host, '加载更多').disabled, false);
    await click(host, '加载更多');
    assert.equal(requests.at(-1)?.limit, 240);
  }, false, false);
});

await dom.happyDOM.close();
console.log(`\nupdates-pagination: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
