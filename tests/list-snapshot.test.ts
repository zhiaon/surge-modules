import assert from 'node:assert';
import {
  CATALOGUE_KEY,
  clearPublicSnapshots,
  createSnapshotStore,
  favoriteSignature,
  snapshots,
  type SnapshotBinding,
} from '../src/lib/publicSnapshots';
import { begin, fromSnapshot, idle, reject, resolve } from '../src/hooks/asyncState';
import { isFirstEntry, markPainted, resetEntrySession } from '../src/lib/pageSession';

/**
 * Revisit behaviour for the card lists.
 *
 * `useAsync` is a thin wrapper over the pure transitions in
 * `src/hooks/asyncState.ts`; these tests pin the contract the pages rely on:
 *  - an identical request paints from the snapshot on the first frame
 *    (`success`, never `loading` → no skeleton);
 *  - the background refresh replaces that data when it lands;
 *  - the favorites list is only reusable while the exact favorite records match;
 *  - empty results and first-load errors still render their own states.
 */

let passed = 0;
const failures: string[] = [];

async function test(name: string, fn: () => Promise<void> | void): Promise<void> {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    failures.push(`${name}: ${msg}`);
    console.log(`  ✗ ${name}\n      ${msg}`);
  }
}

const module = (id: string) => ({ id, slug: id, name: id }) as never;

await test('snapshot store keeps values by key and forgets the oldest', () => {
  const store = createSnapshotStore<string>(2);
  store.save('a', 'A');
  store.save('b', 'B');
  assert.equal(store.peek('a'), 'A');
  store.save('c', 'C');
  assert.equal(store.size(), 2);
  assert.deepEqual(store.keys(), ['a', 'c'], 'least recently used key is evicted');
  store.drop('a');
  assert.equal(store.peek('a'), undefined);
  store.clear();
  assert.equal(store.size(), 0);
});

await test('home and discover share one catalogue snapshot', () => {
  clearPublicSnapshots();
  const home = snapshots.catalogue();
  assert.equal(home.key, CATALOGUE_KEY);
  assert.equal(home.peek(), undefined, 'nothing cached before the first load');

  home.save({ items: [module('one'), module('two')], total: 2 });

  const discover = snapshots.catalogue();
  assert.equal(discover.key, home.key);
  assert.deepEqual(discover.peek()?.items.map((m) => (m as { id: string }).id), ['one', 'two']);
});

await test('a snapshot hit starts as success, not loading', () => {
  clearPublicSnapshots();
  const binding = snapshots.catalogue();
  const fresh = fromSnapshot(binding.peek());
  assert.equal(fresh.status, 'idle');

  binding.save({ items: [module('one')], total: 1 });
  const cached = fromSnapshot(binding.peek());
  assert.equal(cached.status, 'success');
  assert.equal(cached.refreshing, true, 'the revisit still refreshes');
  assert.equal(cached.data?.total, 1);
  // pages render skeletons for idle/loading only — a cached list must never
  // reach either of those states
  assert.notEqual(cached.status, 'loading');
  assert.notEqual(cached.status, 'idle');
});

await test('background refresh replaces the cached list without a skeleton', () => {
  clearPublicSnapshots();
  const binding = snapshots.catalogue();
  binding.save({ items: [module('old')], total: 1 });
  const cached = fromSnapshot(binding.peek());

  const refreshing = begin(cached);
  assert.equal(refreshing.status, 'success');
  assert.equal(refreshing.refreshing, true);
  assert.equal(refreshing.data?.total, 1, 'old list stays on screen while refreshing');

  const next = { items: [module('new'), module('newer')], total: 2 };
  binding.save(next);
  const settled = resolve(next);
  assert.equal(settled.status, 'success');
  assert.equal(settled.refreshing, false);
  assert.equal(settled.data?.total, 2, 'refreshed data replaces the snapshot');
  assert.equal(binding.peek()?.total, 2, 'snapshot is updated for the next visit');
});

await test('a first-load error keeps the error state and retry path', () => {
  const failed = reject(idle(), new Error('backend down'));
  assert.equal(failed.status, 'error');
  assert.equal(failed.data, undefined);
  assert.equal(failed.error?.message, 'backend down');

  // retrying from the error state goes through loading (skeleton) again
  assert.equal(begin(failed).status, 'loading');
});

await test('a failed background refresh keeps the list on screen', () => {
  const cached = fromSnapshot({ items: [module('one')], total: 1 });
  const failed = reject(begin(cached), new Error('network'));
  assert.equal(failed.status, 'success');
  assert.equal(failed.data?.total, 1, 'the last good list is not thrown away');
  assert.equal(failed.error, undefined, 'no error UI replaces the list');
  assert.equal(failed.refreshError?.message, 'network');
});

await test('an empty catalogue renders the empty state, not a skeleton', () => {
  clearPublicSnapshots();
  const binding = snapshots.catalogue();
  binding.save({ items: [], total: 0 });
  const cached = fromSnapshot(binding.peek());
  assert.equal(cached.status, 'success');
  assert.deepEqual(cached.data, { items: [], total: 0 });
});

await test('favorites snapshot only matches the exact records', () => {
  clearPublicSnapshots();
  const records = [
    { moduleId: 'a', addedAt: '2026-01-01T00:00:00.000Z' },
    { moduleId: 'b', addedAt: '2026-01-02T00:00:00.000Z' },
  ];
  const sig = favoriteSignature(records);
  const binding = snapshots.favorites(sig);
  binding.save([{ module: module('a'), addedAt: records[0].addedAt }]);
  assert.equal(snapshots.favorites(favoriteSignature(records)).peek()?.length, 1);

  // add
  const added = [...records, { moduleId: 'c', addedAt: '2026-01-03T00:00:00.000Z' }];
  assert.notEqual(favoriteSignature(added), sig);
  assert.equal(snapshots.favorites(favoriteSignature(added)).peek(), undefined);

  // remove
  const removed = [records[1]];
  assert.notEqual(favoriteSignature(removed), sig);
  assert.equal(snapshots.favorites(favoriteSignature(removed)).peek(), undefined);

  // re-add: same ids, new timestamp → still a different key
  const readded = [records[0], { ...records[1], addedAt: '2026-02-02T00:00:00.000Z' }];
  assert.notEqual(favoriteSignature(readded), sig);

  // identical records (same order) reuse the snapshot
  assert.equal(favoriteSignature([...records]), sig);
  assert.equal(
    fromSnapshot(snapshots.favorites(sig).peek()).status,
    'success',
    'an unchanged favorite set paints without a skeleton',
  );

  // empty favorites is a real result too
  const emptySig = favoriteSignature([]);
  snapshots.favorites(emptySig).save([]);
  assert.deepEqual(snapshots.favorites(emptySig).peek(), []);
});

await test('release snapshots match the exact updated limit without replacing the catalogue', () => {
  clearPublicSnapshots();
  const first = snapshots.releases(80);
  const more = snapshots.releases(160);
  const catalogue = snapshots.catalogue();
  assert.notEqual(first.key, more.key);
  assert.ok(first.key.includes('updated'), 'the fixed release sort is part of the key');
  assert.notEqual(first.key, catalogue.key);
  assert.notEqual(first.key, snapshots.recent(80).key);

  const firstPage = { items: Array.from({ length: 80 }, (_, i) => module(`release-${i}`)), total: 200 };
  const morePage = { items: Array.from({ length: 160 }, (_, i) => module(`release-${i}`)), total: 200 };
  const complete = { items: [module('catalogue')], total: 1 };
  catalogue.save(complete);
  first.save(firstPage);
  assert.equal(more.peek(), undefined, 'an unvisited limit must not reuse the smaller list');
  assert.equal(fromSnapshot(more.peek()).status, 'idle');
  more.save(morePage);

  assert.equal(snapshots.releases(80).peek(), firstPage);
  assert.equal(snapshots.releases(80).peek()?.items.length, 80);
  assert.equal(snapshots.releases(160).peek(), morePage);
  assert.equal(snapshots.releases(160).peek()?.items.length, 160);
  assert.equal(catalogue.peek(), complete, 'partial release windows never replace the catalogue');
  assert.equal(snapshots.recent(80).peek(), undefined);
});

await test('update bindings stay cold until their own first successful load', () => {
  clearPublicSnapshots();
  function assertCold<T>(binding: SnapshotBinding<T>): void {
    assert.equal(binding.peek(), undefined);
    const initial = fromSnapshot(binding.peek());
    assert.equal(initial.status, 'idle');
    const pending = begin(initial);
    assert.equal(pending.status, 'loading');
    assert.equal(pending.data, undefined);
    const failed = reject(pending, new Error('first load failed'));
    assert.equal(failed.status, 'error');
    assert.equal(failed.data, undefined);
    assert.equal(begin(failed).status, 'loading', 'the first-load retry still shows loading');
  }
  assertCold(snapshots.releases(80));
  assertCold(snapshots.announcements());
  assertCold(snapshots.updateStatus());
});

await test('announcements and update status reuse only their own settled snapshots', () => {
  clearPublicSnapshots();
  const announcements = snapshots.announcements();
  const status = snapshots.updateStatus();
  const releases = snapshots.releases(80);
  assert.notEqual(announcements.key, status.key);
  assert.notEqual(announcements.key, releases.key);
  assert.notEqual(status.key, releases.key);
  const notices = [{ id: 'notice', title: 'Update', body: 'Published', publishedAt: '2026-01-01T00:00:00Z', pinned: false }];
  announcements.save(notices);
  assert.equal(status.peek(), undefined);
  assert.equal(releases.peek(), undefined);
  const record = { upstream: null, links: null };
  status.save(record);
  assert.equal(snapshots.announcements().peek(), notices);
  assert.equal(snapshots.updateStatus().peek(), record);
  assert.equal(fromSnapshot(announcements.peek()).status, 'success');
  assert.equal(fromSnapshot(status.peek()).status, 'success');
});

await test('empty update snapshots are settled results, not first-load placeholders', () => {
  clearPublicSnapshots();
  const releases = snapshots.releases(80);
  const announcements = snapshots.announcements();
  const status = snapshots.updateStatus();
  releases.save({ items: [], total: 0 });
  announcements.save([]);
  status.save({ upstream: null, links: null });
  assert.equal(fromSnapshot(releases.peek()).status, 'success');
  assert.deepEqual(fromSnapshot(releases.peek()).data, { items: [], total: 0 });
  assert.equal(fromSnapshot(announcements.peek()).status, 'success');
  assert.deepEqual(fromSnapshot(announcements.peek()).data, []);
  assert.equal(fromSnapshot(status.peek()).status, 'success');
  assert.deepEqual(fromSnapshot(status.peek()).data, { upstream: null, links: null });
});

await test('failed update refreshes preserve the last successful release, notice and status', () => {
  clearPublicSnapshots();
  function assertRetained<T>(binding: SnapshotBinding<T>, value: T): void {
    binding.save(value);
    const pending = begin(fromSnapshot(binding.peek()));
    assert.equal(pending.status, 'success');
    assert.equal(pending.refreshing, true);
    const failed = reject(pending, new Error('refresh failed'));
    assert.equal(failed.status, 'success');
    assert.equal(failed.data, value);
    assert.equal(failed.error, undefined);
    assert.equal(failed.refreshError?.message, 'refresh failed');
    assert.equal(binding.peek(), value, 'a rejected refresh must not overwrite the snapshot');
  }
  assertRetained(snapshots.releases(80), { items: [module('release')], total: 1 });
  assertRetained(snapshots.announcements(), [
    { id: 'notice', title: 'Update', body: 'Published', publishedAt: '2026-01-01T00:00:00Z', pinned: false },
  ]);
  assertRetained(snapshots.updateStatus(), {
    upstream: {
      attemptedAt: '2026-01-01T00:00:00Z',
      hadErrors: false,
      lastSuccess: { completedAt: '2026-01-01T00:00:00Z', added: 1, updated: 2, removed: 0 },
    },
    links: null,
  });
});

await test('clearPublicSnapshots clears every release limit, announcement and update status', () => {
  clearPublicSnapshots();
  const first = snapshots.releases(80);
  const more = snapshots.releases(160);
  const announcements = snapshots.announcements();
  const status = snapshots.updateStatus();
  first.save({ items: [module('first')], total: 200 });
  more.save({ items: [module('more')], total: 200 });
  announcements.save([]);
  status.save({ upstream: null, links: null });
  clearPublicSnapshots();
  assert.equal(first.peek(), undefined, 'existing bindings observe the cleared stores');
  assert.equal(more.peek(), undefined);
  assert.equal(announcements.peek(), undefined);
  assert.equal(status.peek(), undefined);
  assert.equal(snapshots.releases(80).peek(), undefined);
  assert.equal(snapshots.releases(160).peek(), undefined);
  assert.equal(snapshots.announcements().peek(), undefined);
  assert.equal(snapshots.updateStatus().peek(), undefined);
});

await test('entrance motion only plays for the first page of a document load', () => {
  resetEntrySession();
  assert.equal(isFirstEntry(), true, 'the initial entry animates');
  markPainted();
  assert.equal(
    isFirstEntry(),
    false,
    'a revisit from the bottom tab bar must render the final state, not replay',
  );
  resetEntrySession();
  assert.equal(isFirstEntry(), true, 'a new document load animates again');
});

console.log(`\nlist-snapshot: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
