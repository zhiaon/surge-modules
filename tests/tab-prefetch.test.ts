import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import type { ListResult, ModuleWithMeta, RuleSetsPayload, RuleSetUpdatesPayload, Announcement } from '../src/types';
import type { CategoryWithCount } from '../src/services/categoryService';

const dom = new Window({ url: 'https://example.test/' });
for (const key of ['window', 'document', 'navigator', 'Element', 'HTMLElement', 'Node']) {
  Object.defineProperty(globalThis, key, { configurable: true, value: key === 'window' ? dom : (dom as any)[key] });
}

const { moduleService } = await import('../src/services/moduleService');
const { categoryService } = await import('../src/services/categoryService');
const { rulesetService } = await import('../src/services/rulesetService');
const { clearPublicSnapshots, snapshots } = await import('../src/lib/publicSnapshots');
const { prefetchRouteData, prefetchTabData } = await import('../src/lib/tabPrefetch');

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: unknown) => void };
function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

let passed = 0;
const failures: string[] = [];
async function test(name: string, run: () => Promise<void>) {
  try { await run(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}

await test('rules data warms the shared snapshot once and dedupes concurrent calls', async () => {
  clearPublicSnapshots();
  let calls = 0;
  const pending = deferred<RuleSetsPayload>();
  rulesetService.getRuleSets = () => {
    calls++;
    return pending.promise;
  };
  const a = prefetchRouteData('/rules');
  const b = prefetchRouteData('/rules');
  assert.equal(calls, 1);
  assert.equal(snapshots.rulesets().peek(), undefined);
  const payload: RuleSetsPayload = { generatedAt: null, items: [], sources: [] };
  pending.resolve(payload);
  await Promise.all([a, b]);
  assert.equal(snapshots.rulesets().peek(), payload);
  await prefetchRouteData('/rules');
  assert.equal(calls, 1, 'a filled snapshot is not fetched again');
});

await test('prefetch keeps a fresher snapshot and retries after failure', async () => {
  clearPublicSnapshots();
  let calls = 0;
  const failed = deferred<RuleSetsPayload>();
  rulesetService.getRuleSets = () => {
    calls++;
    return failed.promise;
  };
  const job = prefetchRouteData('/rules');
  failed.reject(new Error('offline'));
  await job;
  assert.equal(snapshots.rulesets().peek(), undefined, 'a failed prefetch leaves the key empty');

  const retry = deferred<RuleSetsPayload>();
  rulesetService.getRuleSets = () => {
    calls++;
    return retry.promise;
  };
  const second = prefetchRouteData('/rules');
  assert.equal(calls, 2, 'the page can retry after a failed prefetch');
  const newer: RuleSetsPayload = { generatedAt: 'newer', items: [], sources: [] };
  snapshots.rulesets().save(newer);
  retry.resolve({ generatedAt: 'older', items: [], sources: [] });
  await second;
  assert.equal(snapshots.rulesets().peek(), newer, 'prefetch must not overwrite data the page already saved');
});

await test('tab prefetch fills each bottom tab snapshot from the same loaders', async () => {
  clearPublicSnapshots();
  let modules = 0;
  let categories = 0;
  let rules = 0;
  let announcements = 0;
  let ruleSetUpdates = 0;
  let statuses = 0;

  const catalogue: ListResult<ModuleWithMeta> = { items: [], total: 0 };
  const releases: ListResult<ModuleWithMeta> = { items: [], total: 0 };
  const categoryRows: CategoryWithCount[] = [];
  const rulePayload: RuleSetsPayload = { generatedAt: null, items: [], sources: [] };
  const announcementRows: Announcement[] = [];

  moduleService.getModules = async (params = {}) => {
    modules++;
    if (params.perPage === 9999) return catalogue;
    if (params.perPage === 80 && params.sort === 'updated') return releases;
    throw new Error(`unexpected params ${JSON.stringify(params)}`);
  };
  categoryService.getCategories = async () => {
    categories++;
    return categoryRows;
  };
  rulesetService.getRuleSets = async () => {
    rules++;
    return rulePayload;
  };
  const updatePayload: RuleSetUpdatesPayload = { events: [] };
  rulesetService.getUpdates = async () => {
    ruleSetUpdates++;
    return updatePayload;
  };
  moduleService.getAnnouncements = async () => {
    announcements++;
    return announcementRows;
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    assert.equal(String(input), '/data/status.json');
    statuses++;
    return new Response(JSON.stringify({ schemaVersion: 1, upstream: null, links: null }), {
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    await prefetchTabData();
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(modules, 2);
  assert.equal(categories, 1);
  assert.equal(rules, 1);
  assert.equal(ruleSetUpdates, 1);
  assert.equal(announcements, 1);
  assert.equal(statuses, 1);
  assert.equal(snapshots.catalogue().peek(), catalogue);
  assert.equal(snapshots.categories().peek(), categoryRows);
  assert.equal(snapshots.rulesets().peek(), rulePayload);
  assert.equal(snapshots.rulesetUpdates().peek(), updatePayload);
  assert.equal(snapshots.releases(80).peek(), releases);
  assert.equal(snapshots.announcements().peek(), announcementRows);
  assert.deepEqual(snapshots.updateStatus().peek(), { upstream: null, rulesets: null, links: null });
});

await test('data prefetch respects Save-Data and slow connections', async () => {
  clearPublicSnapshots();
  let calls = 0;
  rulesetService.getRuleSets = async () => {
    calls++;
    return { generatedAt: null, items: [], sources: [] };
  };
  Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } });
  await prefetchTabData();
  assert.equal(calls, 0);
  assert.equal(snapshots.rulesets().peek(), undefined);

  Object.defineProperty(navigator, 'connection', { configurable: true, value: { effectiveType: '2g' } });
  await prefetchRouteData('/rules');
  assert.equal(calls, 0);

  Object.defineProperty(navigator, 'connection', { configurable: true, value: { effectiveType: '4g' } });
  await prefetchRouteData('/rules');
  assert.equal(calls, 1);
  await prefetchRouteData('/favorites');
  assert.equal(calls, 1, 'only bottom-tab destinations have data prefetchers');
});

await dom.happyDOM.close();
console.log(`\ntab-prefetch: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
