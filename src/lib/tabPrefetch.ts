import { snapshots, type SnapshotBinding } from '@/lib/publicSnapshots';
import { moduleService } from '@/services/moduleService';
import { categoryService, type CategoryWithCount } from '@/services/categoryService';
import { rulesetService } from '@/services/rulesetService';
import { loadUpdateStatus } from '@/pages/Updates/updateStatus';
import type { UpdateStatus } from '@/pages/Updates/updateStatus';
import type {
  Announcement,
  ListResult,
  ModuleWithMeta,
  RuleSetsPayload,
  RuleSetUpdatesPayload,
} from '@/types';

/**
 * Warm bottom-tab data while the page is idle, writing into the same snapshot
 * keys the pages read. A tab switch then paints real content immediately and
 * the page's normal mount request still runs to refresh it.
 *
 * Never overwrites a snapshot a page has already filled (it is fresher), never
 * rejects, and leaves a failed key empty so the page can retry normally.
 */
const inflight = new Map<string, Promise<void>>();

function warm<T>(
  key: string,
  binding: SnapshotBinding<T>,
  load: () => Promise<T>,
): Promise<void> {
  if (binding.peek() !== undefined) return Promise.resolve();
  const running = inflight.get(key);
  if (running) return running;

  const job = load()
    .then((value) => {
      if (binding.peek() === undefined) binding.save(value);
    })
    .catch(() => {})
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, job);
  return job;
}

function lowData(): boolean {
  if (typeof navigator === 'undefined') return false;
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  return Boolean(
    connection?.saveData ||
    connection?.effectiveType === '2g' ||
    connection?.effectiveType === 'slow-2g',
  );
}

function discoverData(): Promise<void> {
  return Promise.all([
    warm<ListResult<ModuleWithMeta>>('catalogue', snapshots.catalogue(), () =>
      moduleService.getModules({ perPage: 9999 }),
    ),
    warm<CategoryWithCount[]>('categories', snapshots.categories(), () =>
      categoryService.getCategories(),
    ),
  ]).then(() => undefined);
}

function rulesData(): Promise<void> {
  return warm<RuleSetsPayload>('rulesets', snapshots.rulesets(), () =>
    rulesetService.getRuleSets(),
  );
}

function updatesData(): Promise<void> {
  return Promise.all([
    warm<ListResult<ModuleWithMeta>>('releases:80', snapshots.releases(80), () =>
      moduleService.getModules({ perPage: 80, sort: 'updated' }),
    ),
    warm<Announcement[]>('announcements', snapshots.announcements(), () =>
      moduleService.getAnnouncements(),
    ),
    warm<RuleSetUpdatesPayload>('rulesetUpdates', snapshots.rulesetUpdates(), () =>
      rulesetService.getUpdates(),
    ),
    warm<UpdateStatus>('updateStatus', snapshots.updateStatus(), () =>
      loadUpdateStatus(),
    ),
  ]).then(() => undefined);
}

/** Warm just the data for one bottom-tab target (used on pointerdown). */
export function prefetchRouteData(to: string): Promise<void> {
  if (lowData()) return Promise.resolve();
  const path = to.split(/[?#]/)[0];
  if (path === '/discover') return discoverData();
  if (path === '/rules') return rulesData();
  if (path === '/updates') return updatesData();
  return Promise.resolve();
}

/** Warm all three bottom tabs once the page is idle. */
export function prefetchTabData(): Promise<void> {
  if (lowData()) return Promise.resolve();
  return Promise.all([discoverData(), rulesData(), updatesData()]).then(() => undefined);
}
