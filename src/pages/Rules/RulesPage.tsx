import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Copy, ExternalLink, ListTree } from 'lucide-react';
import { Container } from '@/components/common/Container';
import { Badge } from '@/components/common/Badge';
import { SearchInput } from '@/components/common/SearchInput';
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
import { RULESET_KIND_LABEL, RULESET_SOURCE_LABEL, rulesetFavoriteId, rulesetStatement } from '@/lib/ruleset';
import { FavoriteButton } from '@/components/modules/FavoriteButton';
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
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
  const listTopRef = useRef<HTMLDivElement>(null);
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
      if (terms.length === 0) return true;
      const hay = `${item.name}\n${item.file}\n${item.url}\n${item.desc ?? ''}`.toLowerCase();
      return terms.some((term) => hay.includes(term));
    });
  }, [items, query, source]);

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
        <SearchInput
          value={query}
          onChange={changeQuery}
          placeholder={t('搜索规则集名称或文件名')}
          size="lg"
          className="w-full sm:flex-1"
          aria-label={t('搜索规则集')}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => changeSource(chip.id)}
            aria-pressed={source === chip.id}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] transition-colors',
              source === chip.id
                ? 'border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] text-accent-soft'
                : 'border-line text-muted hover:border-line-strong hover:text-fg',
            )}
          >
            {chip.name}
            <span className="font-mono text-[10.5px] tabular-nums text-faint">{chip.count}</span>
          </button>
        ))}
        <span className="ml-auto font-mono text-[11px] tabular-nums text-faint">
          {t('{n} 条', { n: filtered.length })}
        </span>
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
                  className="relative rounded-[var(--radius-lg)] border border-line bg-raised/40 p-4 sm:p-5"
                >
                  <div className="absolute right-3 top-3 z-10">
                    <FavoriteButton
                      moduleId={rulesetFavoriteId(item.id)}
                      moduleName={item.name}
                      variant="labelled"
                      compact
                    />
                  </div>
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
                      <div className="flex flex-wrap items-center gap-1.5 pr-14">
                        <span className="break-words text-[16px] font-semibold leading-[1.28] tracking-[-0.014em]">{item.name}</span>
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
