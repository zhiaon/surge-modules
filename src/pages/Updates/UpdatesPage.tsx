import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Megaphone, Pin, RotateCw } from 'lucide-react';
import { Container } from '@/components/common/Container';
import { Badge, VersionBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Skeleton } from '@/components/common/Skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { useAsync } from '@/hooks/useAsync';
import { usePageState } from '@/hooks/usePageState';
import { moduleService } from '@/services/moduleService';
import { snapshots } from '@/lib/publicSnapshots';
import { usePageMeta } from '@/hooks/usePageMeta';
import { formatDate, formatRelative, toIsoDate } from '@/lib/format';
import { useI18n } from '@/i18n';
import { ErrorState } from '@/components/feedback/ErrorState';
import { cn } from '@/lib/cn';
import { changeKind, parts, type ChangeLike } from '@/lib/releaseChange';
import { ScriptDiffList } from '@/components/modules/ScriptDiffList';
import { AdSlot } from '@/components/ads/AdSlot';
import { AppPromoPanel } from '@/components/ads/AppPromoPanel';
import { RulesetUpdates } from './RulesetUpdates';
import type { ModuleVersion, ModuleWithMeta, ReleaseChange } from '@/types';

/**
 * Updates page: two timelines.
 *
 * Left — module releases, newest first, grouped by day. Each row says what the
 * release actually changed (+2 rules, -1 MITM host, a new script) and expands
 * into the module's earlier releases, so a reader never has to open the module
 * to find out whether an update matters.
 * Right — platform announcements.
 *
 * A failure in either block is isolated: the other one still renders, and the
 * retry button calls the real loader.
 */

const PAGE_SIZE = 10;
const WINDOW_STEP = 80;

interface UpdatesViewState {
  limit: number;
  page: number;
  openSlugs: string[];
}

export function UpdatesPage() {
  const { t } = useI18n();
  usePageMeta({
    title: t('更新日志'),
    description: t('平台公告、模块与规则集更新记录。'),
    path: '/updates',
  });

  const announcements = useAsync(
    () => moduleService.getAnnouncements(),
    [],
    snapshots.announcements(),
  );
  // Ten releases per page. The fetched window still grows in 80-row steps so
  // pages 1–8 ride on the prefetched `releases:80` snapshot, and only a page
  // past the loaded window asks the API for the next window.
  const [view, setView] = usePageState<UpdatesViewState>('updates:view', () => ({
    limit: WINDOW_STEP,
    page: 1,
    openSlugs: [],
  }));
  const page = Math.max(1, view.page || 1);
  const neededLimit = Math.max(
    WINDOW_STEP,
    Math.ceil((page * PAGE_SIZE) / WINDOW_STEP) * WINDOW_STEP,
  );
  const limit = Math.max(neededLimit, view.limit || WINDOW_STEP);
  const releases = useAsync(
    () => moduleService.getModules({ perPage: limit, sort: 'updated', withChanges: true }),
    [limit],
    snapshots.releases(limit),
  );

  // A growing window is still the same visible timeline. Keep its last result
  // locally while a new exact snapshot key loads; never save that fallback to
  // the larger key (useAsync alone owns snapshot writes).
  const [lastReleases, setLastReleases] = useState(releases.data);
  if (releases.data && releases.data !== lastReleases) {
    setLastReleases(releases.data);
  }
  const releaseData = releases.data ?? lastReleases;
  const releaseError = releases.error ?? ('refreshError' in releases ? releases.refreshError : undefined);
  const releasePending = releases.status === 'idle' || releases.status === 'loading' || releases.refreshing;
  const items = releaseData?.items ?? [];
  const total = releaseData?.total ?? items.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageItems = items.slice(pageStart, pageStart + PAGE_SIZE);
  const groups = groupByDay(pageItems);
  const nextBlocked =
    pageStart + PAGE_SIZE >= items.length && (releasePending || Boolean(releaseError));

  const goToPage = (next: number) => {
    const target = Math.max(1, Math.min(next, totalPages));
    const windowSize = Math.max(
      WINDOW_STEP,
      Math.ceil((target * PAGE_SIZE) / WINDOW_STEP) * WINDOW_STEP,
    );
    setView((prev) => ({
      ...prev,
      page: target,
      limit: Math.max(prev.limit || WINDOW_STEP, windowSize),
    }));
  };

  return (
    <Container size="wide" className="py-8 sm:py-12">
      <header className="max-w-2xl">
        <span className="eyebrow">{t('更新')}</span>
        <h1 className="mt-2.5 text-balance text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.028em] sm:text-[2.4rem]">
          {t('更新日志')}
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-muted">
          {t('平台公告、模块与规则集更新记录。')}
        </p>
      </header>

      <AppPromoPanel />

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-12">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="module-versions" className="min-w-0">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="module-versions" className="text-[13px] font-semibold uppercase tracking-[0.08em] text-faint">
              {t('模块更新')}
            </h2>
            {releaseData && (
              <span className="font-mono text-[11px] tabular-nums text-faint">
                {t('{n} 条', { n: total })}
              </span>
            )}
          </div>

          {releases.status === 'error' && !releaseData ? (
            <ErrorState
              title={t('更新记录加载失败')}
              error={releases.error}
              onRetry={releases.reload}
              compact
            />
          ) : releasePending && pageItems.length === 0 ? (
            <ul className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <li
                  key={i}
                  className="rounded-[var(--radius-lg)] border border-line bg-raised card-spotlight p-4"
                >
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-4 w-12" />
                    <Skeleton className="ml-auto h-3 w-16" />
                  </div>
                  <Skeleton className="mt-2.5 h-3 w-3/4" />
                </li>
              ))}
            </ul>
          ) : releaseError && pageItems.length === 0 ? (
            <ErrorState
              title={t('更新记录加载失败')}
              error={releaseError}
              onRetry={releases.reload}
              compact
            />
          ) : pageItems.length === 0 ? (
            <EmptyState
              title={t('暂无模块更新')}
              description={t('模块同步并发布新版本后，记录会出现在这里。')}
              action={
                <Button size="sm" onClick={releases.reload}>
                  <RotateCw className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  {t('重新加载')}
                </Button>
              }
              compact
            />
          ) : (
            <div className="space-y-8">
              {groups.map((group) => (
                <div key={group.key}>
                  <div className="mb-3 flex items-center gap-2.5">
                    <h3 className="text-[12px] font-medium text-muted">{group.label}</h3>
                    <span className="h-px flex-1 bg-line" aria-hidden="true" />
                    <span className="font-mono text-[10.5px] tabular-nums text-faint">
                      {group.items.length}
                    </span>
                  </div>
                  <ol className="space-y-2.5">
                    {group.items.map((m) => {
                      const isOpen = view.openSlugs.includes(m.slug);
                      return (
                        <li key={m.slug}>
                          <ReleaseRow
                            module={m}
                            isLatest={items[0]?.slug === m.slug}
                            open={isOpen}
                            onOpenChange={(next) => {
                              setView((prev) => ({
                                ...prev,
                                openSlugs: next
                                  ? (prev.openSlugs.includes(m.slug)
                                      ? prev.openSlugs
                                      : [...prev.openSlugs, m.slug])
                                  : prev.openSlugs.filter((slug) => slug !== m.slug),
                              }));
                            }}
                          />
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </div>
          )}

          {releaseData && releaseError && pageItems.length > 0 && (
            <ErrorState
              title={t('更新记录加载失败')}
              error={releaseError}
              onRetry={releases.reload}
              compact
            />
          )}

          <AdSlot placement="content" className="mt-6" />

          {releaseData && total > 0 && (
            <nav
              className="mt-6 flex flex-wrap items-center justify-between gap-3"
              aria-label={t('分页')}
            >
              <span className="text-[11.5px] text-faint">
                {t('共 {n} 条 · 第 {page}/{pages} 页', {
                  n: total,
                  page: currentPage,
                  pages: totalPages,
                })}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  aria-label={t('上一页')}
                  className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-line-strong hover:text-fg disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  {t('上一页')}
                </button>
                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage >= totalPages || nextBlocked}
                  aria-label={t('下一页')}
                  className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-line-strong hover:text-fg disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {t('下一页')}
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
          </section>

          <RulesetUpdates />
        </div>

        <aside aria-labelledby="announcements" className="min-w-0">
          <h2
            id="announcements"
            className="mb-4 text-[13px] font-semibold uppercase tracking-[0.08em] text-faint"
          >
            {t('平台公告')}
          </h2>

          {announcements.status === 'error' ? (
            <ErrorState
              title={t('公告加载失败')}
              error={announcements.error}
              onRetry={announcements.reload}
              compact
            />
          ) : (announcements.status === 'idle' || announcements.status === 'loading') && !announcements.data ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="rounded-[var(--radius-lg)] border border-line bg-raised card-spotlight p-4">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="mt-2.5 h-3 w-full" />
                  <Skeleton className="mt-1.5 h-3 w-4/5" />
                </div>
              ))}
            </div>
          ) : !announcements.data || announcements.data.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-line px-4 py-8 text-center">
              <Megaphone className="mx-auto size-5 text-faint" strokeWidth={1.6} aria-hidden="true" />
              <p className="mt-2.5 text-[12.5px] text-faint">{t('暂无公告')}</p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {announcements.data.map((a) => (
                <li
                  key={a.id}
                  className={cn(
                    'rounded-[var(--radius-lg)] border border-line bg-raised p-4',
                    a.pinned && 'border-[var(--line-accent-28)]',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[13.5px] font-medium leading-snug">{a.title}</h3>
                    {a.pinned && (
                      <Badge tone="accent">
                        <Pin className="size-2.5" aria-hidden="true" />
                        {t('置顶')}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{a.body}</p>
                  <time
                    dateTime={toIsoDate(a.publishedAt)}
                    className="mt-3 block font-mono text-[10.5px] tabular-nums text-faint"
                  >
                    {formatDate(a.publishedAt)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </Container>
  );
}

/**
 * One release. The collapsed state answers "what changed"; opening it fetches
 * the module's earlier releases and shows each with its own change set.
 */
function ReleaseRow({
  module,
  isLatest,
  open,
  onOpenChange,
}: {
  module: ModuleWithMeta;
  isLatest: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const [versions, setVersions] = useState<ModuleVersion[] | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');

  const change: ReleaseChange | null = module.lastChange ?? null;

  const load = () => {
    if (versions || state === 'loading') return;
    setState('loading');
    moduleService
      .getVersions(module.slug)
      .then((rows) => {
        setVersions(rows);
        setState('idle');
      })
      .catch(() => setState('error'));
  };

  useEffect(() => {
    // A restored expanded row has no local versions yet; fetch them once open.
    if (open) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = () => {
    if (!open) load();
    onOpenChange(!open);
  };

  return (
    <article
      className={cn(
        'rounded-[var(--radius-lg)] border border-line bg-raised card-spotlight transition-colors duration-200',
        'hover:border-line-strong hover:bg-raised-hover',
        open && 'border-line-strong',
      )}
    >
      <div className="flex items-start gap-3 p-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2.5">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <Link
                to={`/modules/${module.slug}`}
                className="tap-target text-[14px] font-medium text-fg transition-colors hover:text-accent-soft"
              >
                {module.name}
              </Link>
              {module.version ? <VersionBadge version={module.version} /> : null}
              <span className="rounded-full border border-line bg-inset px-2 py-0.5 text-[10.5px] text-faint">
                {t(module.category.name)}
              </span>
              {isLatest && (
                <Badge tone="success">
                  <span className="size-1 rounded-full bg-ok" aria-hidden="true" />
                  {t('最新')}
                </Badge>
              )}
            </div>
            <time
              dateTime={toIsoDate(module.updatedAt)}
              className="shrink-0 whitespace-nowrap pt-0.5 font-mono text-[10.5px] tabular-nums text-faint"
            >
              {formatRelative(module.updatedAt)}
            </time>
          </div>

          <div className="mt-2">
            <ChangeLine change={change} fallback={module.description} />
          </div>
        </div>

        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={`release-${module.slug}`}
          aria-label={open ? t('收起') : t('查看以往版本')}
          className="-m-1 inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-faint transition-colors hover:bg-inset hover:text-fg"
        >
          <ChevronDown
            className={cn('size-4 transition-transform duration-200', open && 'rotate-180')}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </button>
      </div>

      {open && (
        <div id={`release-${module.slug}`} className="border-t border-line px-4 pb-4 pt-3">
          {state === 'loading' && (
            <div className="space-y-2">
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          )}
          {state === 'error' && (
            <button
              type="button"
              onClick={() => {
                setState('idle');
                load();
              }}
              className="text-[12.5px] text-muted underline-offset-2 hover:underline"
            >
              {t('版本记录加载失败，点击重试')}
            </button>
          )}
          {state === 'idle' && versions && versions.length === 0 && (
            <p className="text-[12.5px] text-faint">{t('暂无版本记录')}</p>
          )}
          {state === 'idle' && versions && versions.length > 0 && (
            <ol className="space-y-2">
              {versions.map((v) => (
                <li
                  key={v.id}
                  className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[12.5px]"
                >
                  <time
                    dateTime={toIsoDate(v.releasedAt)}
                    className="font-mono text-[11px] tabular-nums text-faint"
                  >
                    {formatDate(v.releasedAt)}
                  </time>
                  {v.version ? <VersionBadge version={v.version} /> : null}
                  <span className="min-w-0 flex-1 text-muted">
                    <ChangeLine change={v} fallback="" inline />
                    {v.scripts && v.scripts.length > 0 && (
                      <ScriptDiffList scripts={v.scripts} maxSamples={2} className="mt-1.5" />
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </article>
  );
}

/** "+2 rules · -1 MITM host", or an explicit note when there was nothing to diff. */
function ChangeLine({
  change,
  fallback,
  inline,
}: {
  change: ChangeLike | null;
  fallback: string;
  inline?: boolean;
}) {
  const { t } = useI18n();
  const kind = changeKind(change);
  const note = change?.note?.trim();

  const body = renderBody();
  if (!note) return body;
  return (
    <div className="min-w-0">
      <p className={cn('leading-relaxed text-fg/90', inline ? 'text-[11.5px]' : 'text-[12.5px]')}>
        {note}
      </p>
      <div className={cn(inline ? 'mt-0.5' : 'mt-1')}>{body}</div>
    </div>
  );

  function renderBody() {
  if (kind === 'added') {
    return <span className="text-[12.5px] text-muted">{t('首次收录')}</span>;
  }
  if (kind === 'version-only') {
    return <span className="text-[12.5px] text-muted">{t('仅版本号变化')}</span>;
  }
  if (kind === 'meta-only') {
    return <span className="text-[12.5px] text-muted">{t('仅说明信息变化')}</span>;
  }
  if (kind === 'script-updated') {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
        <span className="rounded-full border border-line bg-inset px-2 py-0.5 text-[11px]">
          {t('脚本更新')}
        </span>
        {(change?.scripts ?? []).map((s) => (
          <span key={s.url ?? s.name} className="font-mono text-[11px] text-faint">
            {s.name}
            {typeof s.added === 'number' && (s.added > 0 || (s.removed ?? 0) > 0) && (
              <span className="ml-1 tabular-nums">
                <span className="text-ok">+{s.added}</span> <span>−{s.removed ?? 0}</span>
              </span>
            )}
          </span>
        ))}
      </span>
    );
  }
  if (kind === 'none') {
    // No diff on record: the module description is the only honest thing to
    // show in the collapsed row, and a version row says so explicitly.
    return inline ? (
      <span className="text-faint">{t('无差异记录')}</span>
    ) : (
      <p className="line-clamp-2 text-[12.5px] leading-relaxed text-muted">{fallback}</p>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {parts(change).map((p) => (
        <span
          key={p.name}
          className="inline-flex items-center gap-1 rounded-full border border-line bg-inset px-2 py-0.5 text-[11px]"
        >
          <span className="text-muted">{t(p.label)}</span>
          <span className="font-mono tabular-nums text-ok">+{p.added}</span>
          <span className="font-mono tabular-nums text-faint">−{p.removed}</span>
        </span>
      ))}
    </span>
  );
  }
}

/** Groups rows into day buckets, preserving the incoming (newest-first) order. */
function groupByDay<T extends { updatedAt: string }>(items: T[]) {
  const out: Array<{ key: string; label: string; items: T[] }> = [];
  for (const item of items) {
    // toIsoDate returns undefined for an unparseable date; fall back to the raw
    // string so such a row still lands in a bucket instead of crashing the page.
    const key = toIsoDate(item.updatedAt) ?? item.updatedAt;
    const last = out[out.length - 1];
    if (last && last.key === key) last.items.push(item);
    else out.push({ key, label: formatDate(item.updatedAt), items: [item] });
  }
  return out;
}
