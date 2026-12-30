import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Copy, ExternalLink, ListTree, SlidersHorizontal, Users, X } from 'lucide-react';
import { Container } from '@/components/common/Container';
import { Badge } from '@/components/common/Badge';
import { DebouncedSearchInput } from '@/components/common/DebouncedSearchInput';
import { GithubAvatar } from '@/components/home/StatSheetShared';
import { EmptyState } from '@/components/common/EmptyState';
import { Skeleton } from '@/components/common/Skeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { toast } from '@/components/feedback/Toast';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { rulesetService } from '@/services/rulesetService';
import { snapshots } from '@/lib/publicSnapshots';
import { copyText } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useI18n } from '@/i18n';
import {
  RULESET_CATEGORIES,
  RULESET_CATEGORY_LABEL,
  RULESET_KIND_LABEL,
  RULESET_SOURCE_LABEL,
  rulesetStatement,
} from '@/lib/ruleset';
import { searchTokens } from '@/lib/searchAliases';

/** Pill-shaped action buttons on each card — the label is the point, so it is
 *  always shown (icon-only buttons read as mystery meat on a phone). */
const PAGE_SIZE = 30;

const PILL =
  'inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 ' +
  'text-[11.5px] font-medium leading-none transition-colors active:scale-[0.97]';
const PILL_NEUTRAL = `${PILL} border-line text-muted hover:border-line-strong hover:text-fg`;
const PILL_ACCENT =
  `${PILL} border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] text-accent-soft hover:bg-[var(--tint-accent-28)]`;

/**
 * Rule set index.
 *
 * Rule sets are not installed like modules — a Surge config references them by
 * URL — so every row offers the two strings people actually paste: the URL
 * itself and a ready-made RULE-SET / DOMAIN-SET line.
 */
export function RulesPage() {
  const { t } = useI18n();
  usePageMeta({
    title: t('分流规则集'),
    description: t('浏览 Surge 分流规则集，复制链接或引用语句即可使用。'),
    path: '/rules',
  });

  const { data, status, error, reload } = useAsync(
    () => rulesetService.getRuleSets(),
    [],
    snapshots.rulesets(),
  );
  // Filters live in the URL (q / source / page) so shared links and the
  // browser Back button keep the exact rule set view, like the discover page.
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const source = params.get('source') ?? 'all';
  const category = params.get('category') ?? 'all';
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
  const listTopRef = useRef<HTMLDivElement>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const loading = status === 'loading' || status === 'idle';
  const items = data?.items ?? [];
  const sourceMap = useMemo(
    () => new Map((data?.sources ?? []).map((s) => [s.id, s])),
    [data],
  );

  const filtered = useMemo(() => {
    const terms = searchTokens(query);
    return items.filter((item) => {
      if (source !== 'all' && item.source !== source) return false;
      if (category !== 'all' && (item.category ?? 'other') !== category) return false;
      if (terms.length === 0) return true;
      const hay = `${item.name}\n${item.file}\n${item.url}\n${item.desc ?? ''}`.toLowerCase();
      return terms.some((term) => hay.includes(term));
    });
  }, [items, query, source, category]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const visibleItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function updateParams(mutate: (next: URLSearchParams) => void, replace = false) {
    const next = new URLSearchParams(params);
    mutate(next);
    setParams(next, { replace });
  }

  function changeQuery(value: string) {
    updateParams((next) => {
      if (value) next.set('q', value);
      else next.delete('q');
      next.delete('page');
    }, true);
  }

  function changeSource(value: string) {
    updateParams((next) => {
      if (value === 'all') next.delete('source');
      else next.set('source', value);
      next.delete('page');
    });
  }

  function changeCategory(value: string) {
    updateParams((next) => {
      if (value === 'all') next.delete('category');
      else next.set('category', value);
      next.delete('page');
    });
  }

  function clearFilters() {
    updateParams((next) => {
      next.delete('source');
      next.delete('category');
      next.delete('page');
    });
  }

  function changePage(next: number) {
    const target = Math.max(1, Math.min(next, totalPages));
    updateParams((p) => {
      if (target <= 1) p.delete('page');
      else p.set('page', String(target));
    });
    listTopRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  const chips = useMemo(() => {
    const base = [{ id: 'all', name: t('全部'), count: items.length }];
    const rest = (data?.sources ?? []).map((s) => ({ id: s.id, name: s.name, count: s.count }));
    return [...base, ...rest];
  }, [data, items.length, t]);

  const categoryChips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const id = item.category ?? 'other';
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return RULESET_CATEGORIES
      .filter((c) => counts.has(c.id))
      .map((c) => ({ id: c.id, name: RULESET_CATEGORY_LABEL[c.id] ?? c.id, count: counts.get(c.id) ?? 0 }));
  }, [items]);

  const hasFilters = source !== 'all' || category !== 'all' || query.trim().length > 0;
  const activeSourceName = source === 'all'
    ? ''
    : sourceMap.get(source)?.name ?? RULESET_SOURCE_LABEL[source] ?? source;

  async function copy(label: string, key: string, text: string) {
    const ok = await copyText(text);
    if (!ok) {
      toast.show(t('复制失败'), t('请手动选择文本复制。'), 'default');
      return;
    }
    setCopied(key);
    toast.show(label, text.length > 60 ? `${text.slice(0, 60)}…` : text, 'success');
    window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1400);
  }

  return (
    <Container size="wide" className="py-8 sm:py-12">
      <header className="max-w-2xl">
        <span className="eyebrow">{t('规则')}</span>
        <h1 className="mt-2.5 text-balance text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.028em] sm:text-[2.4rem]">
          {t('分流规则集')}
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-muted">
          {t('浏览 Surge 分流规则集。复制链接，或复制引用语句后在 Surge 配置的 [Rule] 段里使用——把「策略组」换成你自己的策略组名。')}
        </p>
      </header>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <DebouncedSearchInput
          value={query}
          onChange={changeQuery}
          placeholder={t('搜索规则集名称或文件名')}
          size="lg"
          className="w-full sm:flex-1"
          aria-label={t('搜索规则集')}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilterOpen((v) => !v)}
          aria-expanded={filterOpen}
          aria-controls="ruleset-filter-panel"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line bg-raised px-3 text-[12px] text-muted transition-colors hover:border-line-strong hover:text-fg"
        >
          <SlidersHorizontal className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
          {t('筛选')}
          {hasFilters && <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />}
        </button>
        {source !== 'all' && (
          <button
            type="button"
            onClick={() => changeSource('all')}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] px-2.5 py-1 text-[11.5px] text-accent-soft"
          >
            {t('作者：{name}', { name: activeSourceName })}
            <X className="size-3" strokeWidth={2} aria-hidden="true" />
          </button>
        )}
        {category !== 'all' && (
          <button
            type="button"
            onClick={() => changeCategory('all')}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] px-2.5 py-1 text-[11.5px] text-accent-soft"
          >
            {t('分类：{name}', { name: RULESET_CATEGORY_LABEL[category] ?? category })}
            <X className="size-3" strokeWidth={2} aria-hidden="true" />
          </button>
        )}
        <span className="ml-auto font-mono text-[11px] tabular-nums text-faint">
          {t('{n} 条', { n: filtered.length })}
        </span>
      </div>

      <div id="ruleset-filter-panel" className={cn('mt-3', filterOpen ? 'block' : 'hidden')}>
        <div className="rounded-[var(--radius-lg)] border border-line bg-raised p-3 lg:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold">{t('资源筛选')}</h2>
            <button
              type="button"
              onClick={() => setFilterOpen(false)}
              aria-label={t('收起筛选')}
              className="inline-flex size-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-fg"
            >
              <X className="size-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2.5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-x-6">
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[11.5px] text-faint">
                <Users className="size-3" strokeWidth={2} aria-hidden="true" />
                {t('作者（{n}）', { n: chips.length - 1 })}
              </p>
              <div className="flex flex-wrap gap-1">
                {chips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => changeSource(chip.id)}
                    aria-pressed={source === chip.id}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors',
                      source === chip.id
                        ? 'border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] text-accent-soft'
                        : 'border-line text-muted hover:border-line-strong hover:text-fg',
                    )}
                  >
                    {chip.name}
                    <span className="font-mono text-[10px] tabular-nums opacity-60">{chip.count}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-[11.5px] text-faint">{t('分类（{n}）', { n: categoryChips.length })}</p>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => changeCategory('all')}
                  aria-pressed={category === 'all'}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors',
                    category === 'all'
                      ? 'border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] text-accent-soft'
                      : 'border-line text-muted hover:border-line-strong hover:text-fg',
                  )}
                >
                  {t('全部')}
                </button>
                {categoryChips.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => changeCategory(category === cat.id ? 'all' : cat.id)}
                    aria-pressed={category === cat.id}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors',
                      category === cat.id
                        ? 'border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] text-accent-soft'
                        : 'border-line text-muted hover:border-line-strong hover:text-fg',
                    )}
                  >
                    {t(cat.name)}
                    <span className="font-mono text-[10px] tabular-nums opacity-60">{cat.count}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          {(source !== 'all' || category !== 'all') && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] text-muted underline-offset-4 hover:text-fg hover:underline"
            >
              {t('清除筛选')}
              <X className="size-3" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div ref={listTopRef} className="mt-5 scroll-mt-24">
        {error && !loading ? (
          <ErrorState title={t('规则集加载失败')} error={error} onRetry={reload} compact />
        ) : loading ? (
          <ul className="grid gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <li key={i} className="rounded-[var(--radius-md)] border border-line bg-raised/40 p-4">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="mt-2 h-3 w-56" />
              </li>
            ))}
          </ul>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ListTree}
            title={items.length === 0 ? t('还没有规则集') : t('没有匹配的规则集')}
            description={items.length === 0 ? t('同步脚本运行后这里会出现数据。') : t('换个关键词或筛选条件试试。')}
          />
        ) : (
          <>
          <ul className="grid gap-2">
            {visibleItems.map((item) => {
              const urlKey = `${item.id}:url`;
              const stmtKey = `${item.id}:stmt`;
              const source = sourceMap.get(item.source);
              const owner = source?.url
                ? /^https?:\/\/github\.com\/([^/?#]+)/i.exec(source.url)?.[1] ?? null
                : null;
              const author = source?.name || RULESET_SOURCE_LABEL[item.source] || item.source;
              return (
                <li
                  key={item.id}
                  className="relative overflow-hidden rounded-[var(--radius-lg)] border border-line bg-raised/40 p-4 sm:p-5 card-breath"
                >
                  <span className="card-breath-glow" aria-hidden="true" />
                  <header className="flex items-start gap-3">
                    {/* Same lead column as a module card: avatar above, author name below. */}
                    <div className="mt-0.5 flex w-14 shrink-0 flex-col items-center gap-1">
                      <span aria-hidden="true">
                        {owner ? (
                          <GithubAvatar owner={owner} size={36} />
                        ) : (
                          <span className="flex size-9 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-inset text-muted">
                            <ListTree className="size-[17px]" strokeWidth={1.7} aria-hidden="true" />
                          </span>
                        )}
                      </span>
                      <span
                        className="line-clamp-2 w-full break-words text-center text-[9.5px] leading-[1.2] text-faint"
                        title={author}
                      >
                        {author}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="break-words text-[16px] font-semibold leading-[1.28] tracking-[-0.014em]">{item.name}</span>
                        {item.category && (
                          <Badge tone="neutral">
                            {t(RULESET_CATEGORY_LABEL[item.category] ?? item.category)}
                          </Badge>
                        )}
                        <Badge
                          tone="outline"
                          mono
                          title={t('RULE-SET 按规则行匹配，DOMAIN-SET 按域名集合匹配。')}
                        >
                          {RULESET_KIND_LABEL[item.kind]}
                        </Badge>
                      </div>
                      {item.desc && (
                        <p className="mt-1.5 break-words text-[13px] leading-relaxed text-muted">{item.desc}</p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-faint">
                        <span className="font-mono">{item.file}</span>
                        <span className="tabular-nums">{t('{n} 条', { n: item.count.toLocaleString() })}</span>
                        {item.updatedAt && <span>{t('更新于 {d}', { d: item.updatedAt.slice(0, 10) })}</span>}
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center justify-start gap-1.5">
                        <button
                          type="button"
                          data-compact
                          className={PILL_ACCENT}
                          onClick={() => copy(t('已复制链接'), urlKey, item.url)}
                        >
                          {copied === urlKey ? (
                            <Check className="size-3" strokeWidth={2} aria-hidden="true" />
                          ) : (
                            <Copy className="size-3" strokeWidth={1.8} aria-hidden="true" />
                          )}
                          {copied === urlKey ? t('已复制') : t('复制链接')}
                        </button>
                        <button
                          type="button"
                          data-compact
                          className={PILL_NEUTRAL}
                          onClick={() => copy(t('已复制引用语句'), stmtKey, rulesetStatement(item))}
                        >
                          {copied === stmtKey ? (
                            <Check className="size-3" strokeWidth={2} aria-hidden="true" />
                          ) : (
                            <Copy className="size-3" strokeWidth={1.8} aria-hidden="true" />
                          )}
                          {copied === stmtKey ? t('已复制') : t('复制语句')}
                        </button>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className={PILL_NEUTRAL}
                        >
                          <ExternalLink className="size-3" strokeWidth={1.8} aria-hidden="true" />
                          {t('原文')}
                        </a>
                      </div>
                    </div>
                  </header>
                </li>
              );
            })}
          </ul>
          {totalPages > 1 && (
            <nav className="mt-5 flex flex-wrap items-center justify-between gap-3" aria-label={t('分页')}>
              <span className="text-[11.5px] text-faint">
                {t('共 {n} 个规则集 · 第 {page}/{pages} 页', {
                  n: filtered.length, page: currentPage, pages: totalPages,
                })}
              </span>
              <div className="flex items-center gap-2">
                {currentPage > 1 && (
                  <button
                    type="button"
                    onClick={() => changePage(1)}
                    aria-label={t('回到第 1 页')}
                    className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-line-strong hover:text-fg"
                  >
                    {t('第 1 页')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => changePage(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label={t('上一页')}
                  className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-line-strong hover:text-fg disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  {t('上一页')}
                </button>
                <button
                  type="button"
                  onClick={() => changePage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  aria-label={t('下一页')}
                  className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-line-strong hover:text-fg disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {t('下一页')}
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
          </>
        )}
      </div>
    </Container>
  );
}
