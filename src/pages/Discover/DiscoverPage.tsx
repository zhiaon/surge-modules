import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { SearchX, SlidersHorizontal, Users, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { Container } from '@/components/common/Container';
import { DebouncedSearchInput } from '@/components/common/DebouncedSearchInput';
import { ModuleCard } from '@/components/modules/ModuleCard';
import { ModuleCardSkeleton } from '@/components/common/Skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useI18n } from '@/i18n';
import { Button, ButtonLink } from '@/components/common/Button';
import { CategoryCard } from '@/components/modules/CategoryCard';
import { AdSlot } from '@/components/ads/AdSlot';
import { AppPromoPanel } from '@/components/ads/AppPromoPanel';
import { useAsync } from '@/hooks/useAsync';
import { moduleService } from '@/services/moduleService';
import { categoryService } from '@/services/categoryService';
import { moduleQuery } from '@/services/moduleQuery';
import { snapshots } from '@/lib/publicSnapshots';
import { usePageMeta } from '@/hooks/usePageMeta';
import { cn } from '@/lib/cn';
import type { ModuleSort } from '@/types';

const PAGE_SIZE = 24;

const SORTS: Array<{ value: ModuleSort; label: string }> = [
  { value: 'recommended', label: '推荐' },
  { value: 'updated', label: '最近更新' },
  { value: 'name', label: '名称' },
];

/**
 * Discover — the core page.
 *
 * Filters live in the URL (q / category / tag / sort) so every filtered view is
 * linkable and the browser Back button behaves.
 *
 * Layout: one column of cards on phones, two from sm, three from lg, four on a
 * wide desktop. The grid never stretches a card past a readable measure.
 */
export function DiscoverPage() {
  const { t } = useI18n();
  usePageMeta({
    title: t('发现模块'),
    description: t('按分类、标签与关键词筛选 Surge 模块。'),
    path: '/discover',
  });

  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const q = params.get('q') ?? '';
  const categorySlug = params.get('category') ?? '';
  const tag = params.get('tag') ?? '';
  // Structural filter, not a tag: ?panel=1 keeps only modules whose file has a
  // [Panel] section (the ones Surge renders as a dashboard card).
  const panelOnly = params.get('panel') === '1';
  const sort = (params.get('sort') as ModuleSort | null) ?? 'recommended';

  // 输入框自己维护文本缓冲，只在停顿后把 q 交上来；父组件持有的就是
  // 已提交的查询，避免每敲一个字母都重算 1400 条。
  const [search, setSearch] = useState(q);
  // 我们写进地址栏的最后一个值。用来区分「URL 变化是用户输入的回声」和
  // 「URL 变化是外部导航」。之前无条件 setSearch(q)，debounce 一写回 URL 就
  // 把用户正在输入的内容覆盖成旧值 —— 表现就是打字卡顿、字母丢失，中文输入
  // 法组字更是直接被切断。
  const pushedQ = useRef(q);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  // Page lives in the URL, not component state: opening a module sheet and
  // coming back (or any remount) must not throw the reader back to page 1.
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
  const setPage = (next: number | ((p: number) => number)) => {
    const value = typeof next === 'function' ? next(page) : next;
    const np = new URLSearchParams(params);
    if (value <= 1) np.delete('page');
    else np.set('page', String(value));
    setParams(np, { replace: true });
  };

  useEffect(() => {
    if (!(location.state as { focusSearch?: boolean } | null)?.focusSearch) return;
    const input = document.getElementById('discover-search');
    if (input instanceof HTMLInputElement) {
      input.scrollIntoView({ block: 'center' });
      input.focus();
    }
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location.state, location.pathname, location.search, navigate]);

  useEffect(() => {
    // 只接受外部导航带来的 q（前进后退、分享链接）。自己写入地址栏的回声
    // 必须忽略：之前无条件 setSearch(q)，debounce 一写回 URL 就把正在输入的
    // 内容覆盖成较旧的值 —— 表现就是打字卡顿、丢字母，中文候选更是被切断。
    if (q === pushedQ.current) return;
    pushedQ.current = q;
    setSearch(q);
  }, [q]);

  // The full catalogue is shared with the home page: whichever page fetched it
  // last, coming back here paints the cards immediately (no skeleton) while the
  // request below refreshes the same snapshot in the background.
  const all = useAsync(
    () => moduleService.getModules({ perPage: 9999 }),
    [],
    snapshots.catalogue(),
  );
  const categories = useAsync(
    () => categoryService.getCategories(),
    [],
    snapshots.categories(),
  );

  const commitSearch = (value: string) => {
    setSearch(value);
    const next = new URLSearchParams(params);
    if (value) next.set('q', value);
    else next.delete('q');
    pushedQ.current = value;
    setParams(next, { replace: true });
  };

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page'); // a new filter always starts at page 1
    setParams(next, { replace: true });
  };

  const owner = params.get('owner') ?? '';

  const sources = useMemo(() => {
    const map = new Map<string, { owner: string; repo: string; count: number }>();
    for (const m of all.data?.items ?? []) {
      const url = (m.repositoryUrl ?? '').replace(/\/$/, '');
      if (!url.includes('github.com')) continue;
      const parts = url.replace(/^https?:\/\/github\.com\//i, '').split('/');
      if (parts.length < 2) continue;
      const key = `${parts[0]}/${parts[1]}`.toLowerCase();
      const entry = map.get(key) ?? { owner: parts[0], repo: parts[1], count: 0 };
      entry.count += 1;
      map.set(key, entry);
    }
    return [...map.values()]
      .map((v) => ({ ...v, fullName: `${v.owner}/${v.repo}` }))
      .sort((a, b) => b.count - a.count);
  }, [all.data]);
  const result = useMemo(() => {
    if (!all.data) return null;
    const base = owner
      ? all.data.items.filter((m) =>
          (m.repositoryUrl ?? '').toLowerCase().includes(owner.toLowerCase()),
        )
      : all.data.items;
    return moduleQuery.apply(base, {
      search,
      categorySlug: categorySlug || undefined,
      tag: tag || undefined,
      panelOnly,
      sort,
    });
  }, [all.data, search, categorySlug, tag, panelOnly, sort, owner]);

  const panelCount = useMemo(
    () => (all.data?.items ?? []).filter((m) => m.hasPanel).length,
    [all.data],
  );

  // 分页属于地址栏，所以这个签名只能由地址栏本身算出来（q，不是 search）。
  // 以前用 `search` 参与签名：清空 / 重置在同一次点击里既 setSearch 又 setParams，
  // setSearch 是同步更新、导航是 transition 提交，于是先渲染出的那一帧是「新
  // search + 旧 params」。effect 从旧 params 克隆、删掉 page 再写回，就把刚被清掉
  // 的 owner/category/tag/panel 原样复活 —— 第 2 页点「清除全部」等于没点。
  // 只用地址栏算签名后，effect 看到的一定是它自己那一帧的 params，不会再拿旧值覆盖。
  const filterSig = `${q}|${categorySlug}|${tag}|${panelOnly}|${sort}|${owner}`;
  const prevSig = useRef(filterSig);
  useEffect(() => {
    if (prevSig.current === filterSig) return; // first paint / page-only change
    prevSig.current = filterSig;
    if (!params.get('page')) return;
    const np = new URLSearchParams(params);
    np.delete('page');
    setParams(np, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterSig]);

  const activeCategory = categories.data?.find((c) => c.slug === categorySlug);
  const hasFilters = Boolean(
    categorySlug || tag || panelOnly || sort !== 'recommended' || search || owner,
  );

  return (
    <>
      <Container size="wide" className="pt-8 sm:pt-12">
        <header className="max-w-2xl">
          <span className="eyebrow">{t('模块')}</span>
          <h1 className="mt-2.5 text-balance text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.028em] sm:text-[2.4rem]">
            {t('模块目录')}
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-muted">
            {t('按分类、标签与关键词筛选。所有条件都会写进地址栏，可直接分享。')}
          </p>
        </header>

        <AppPromoPanel />

        {/* search + sort */}
        <div className="mt-6 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:items-center lg:grid lg:grid-cols-[minmax(0,1fr)_max-content] lg:gap-4 xl:gap-6">
          <DebouncedSearchInput
            id="discover-search"
            value={search}
            onChange={commitSearch}
            placeholder={t('搜索模块、描述、作者或标签')}
            size="lg"
            className="w-full sm:flex-1 lg:min-w-0"
            aria-label={t('筛选模块')}
          />
          <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:gap-3">
            <ButtonLink
              to="/collection"
              variant="secondary"
              size="md"
              className="shrink-0"
            >
              {t('合集')}
            </ButtonLink>
            <Button
              variant="secondary"
              size="md"
              onClick={() => setFilterSheetOpen((v) => !v)}
              aria-expanded={filterSheetOpen}
              aria-controls="filter-panel"
              className="shrink-0"
            >
              <SlidersHorizontal className="size-4" strokeWidth={1.85} aria-hidden="true" />
              {t('筛选')}
              {hasFilters && <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />}
            </Button>

            {/* One shared sort control: narrow screens keep horizontal scrolling;
                desktop reserves its content width so translated labels stay
                visible without squeezing the search field or wrapping pills. */}
            <div
              role="group"
              aria-label={t('排序方式')}
              className={cn(
                'flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto lg:flex-none lg:overflow-visible',
                'rounded-[var(--radius-md)] border border-line bg-raised p-0.5',
                '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
              )}
            >
              {SORTS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setParam('sort', s.value === 'recommended' ? null : s.value)}
                  aria-pressed={sort === s.value}
                  className={cn(
                    'shrink-0 whitespace-nowrap rounded-[var(--radius-xs)] px-2.5 py-2 text-[12px] lg:px-3 lg:text-[13px]',
                    'transition-colors duration-200',
                    sort === s.value
                      ? 'bg-raised-hover text-fg shadow-[var(--shadow-card)]'
                      : 'text-faint hover:text-muted',
                  )}
                >
                  {t(s.label)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Container>

      {/* Egern-style inline filter panel: expands under the search row.
          Sources as avatar chips, categories as text chips, both wrap. */}
      <Container size="wide" id="filter-panel" className={cn('mt-3', filterSheetOpen ? 'block' : 'hidden')}>
        <div className="rounded-[var(--radius-lg)] border border-line bg-raised p-3 lg:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold">{t('资源筛选')}</h2>
            <button
              type="button"
              onClick={() => setFilterSheetOpen(false)}
              aria-label={t('收起筛选')}
              className="inline-flex size-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-inset hover:text-fg"
            >
              <X className="size-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5 space-y-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_max-content] lg:items-start lg:gap-x-6 lg:gap-y-4 lg:space-y-0 xl:gap-x-8">
            {/* sources */}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[11.5px] text-faint">
                <Users className="size-3" strokeWidth={2} aria-hidden="true" />
                {t('来源（{n}）', { n: sources.length })}
              </p>
              <div className="flex flex-wrap gap-1">
                <Chip active={!owner} onClick={() => setParam('owner', null)}>{t('全部')}</Chip>
                {sources.map((src) => (
                  <Chip
                    key={src.fullName}
                    active={owner === src.fullName}
                    onClick={() => setParam('owner', owner === src.fullName ? null : src.fullName)}
                  >
                    <span className="flex items-center gap-1">
                      <img
                        src={`https://github.com/${src.owner}.png?size=48`}
                        alt=""
                        loading="lazy"
                        className="size-3.5 rounded-full object-cover"
                      />
                      {src.owner}
                      <span className="font-mono text-[9.5px] tabular-nums opacity-60">{src.count}</span>
                    </span>
                  </Chip>
                ))}
              </div>
            </div>

            {/* categories */}
            <div>
              <p className="mb-2 text-[11.5px] text-faint">{t('分类（{n}）', { n: categories.data?.length ?? 0 })}</p>
              <div className="flex flex-wrap gap-1">
                <Chip active={!categorySlug} onClick={() => setParam('category', null)}>{t('全部')}</Chip>
                {(categories.data ?? []).map((c) => (
                  <Chip
                    key={c.id}
                    active={categorySlug === c.slug}
                    onClick={() => setParam('category', categorySlug === c.slug ? null : c.slug)}
                  >
                    {t(c.name)}
                    <span className="font-mono text-[9.5px] tabular-nums opacity-60">{c.moduleCount}</span>
                  </Chip>
                ))}
              </div>
            </div>

            {/* features — currently only [Panel]; parsed from the module body */}
            <div>
              <p className="mb-2 text-[11.5px] text-faint">{t('功能')}</p>
              <div className="flex flex-wrap gap-1">
                <Chip active={!panelOnly} onClick={() => setParam('panel', null)}>{t('全部')}</Chip>
                <Chip
                  active={panelOnly}
                  onClick={() => setParam('panel', panelOnly ? null : '1')}
                >
                  {t('含面板')}
                  <span className="font-mono text-[9.5px] tabular-nums opacity-60">{panelCount}</span>
                </Chip>
              </div>
            </div>

            {(owner || categorySlug || tag || panelOnly) && (
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(params);
                  for (const key of ['owner', 'category', 'tag', 'panel', 'page']) {
                    next.delete(key);
                  }
                  setParams(next, { replace: true });
                }}
                className="inline-flex items-center gap-1.5 text-[11.5px] text-muted underline-offset-4 hover:text-fg hover:underline lg:col-span-full lg:justify-self-start"
              >
                {t('重置筛选')}
                <X className="size-3" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </Container>

      <Container size="wide">
        {/* active filter summary */}
        {hasFilters && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-line bg-raised/60 px-3 py-2.5">
            <span className="text-[11.5px] text-faint">{t('当前筛选')}</span>
            {owner && (
              <ActiveChip onRemove={() => setParam('owner', null)}>
                {t('来源：{owner}', { owner: owner ?? '' })}
              </ActiveChip>
            )}
            {activeCategory && (
              <ActiveChip onRemove={() => setParam('category', null)}>
                {activeCategory.name}
              </ActiveChip>
            )}
            {tag && <ActiveChip onRemove={() => setParam('tag', null)}>#{tag}</ActiveChip>}
            {panelOnly && (
              <ActiveChip onRemove={() => setParam('panel', null)}>{t('含面板 [Panel]')}</ActiveChip>
            )}
            {sort !== 'recommended' && (
              <ActiveChip onRemove={() => setParam('sort', null)}>
                {t('排序：{label}', { label: t(SORTS.find((s) => s.value === sort)?.label ?? sort) })}
              </ActiveChip>
            )}
            {search && (
              <ActiveChip onRemove={() => { setSearch(''); setParam('q', null); }}>
                “{search}”
              </ActiveChip>
            )}
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setParams(new URLSearchParams(), { replace: true });
              }}
              className="ml-auto shrink-0 text-[11.5px] text-muted underline-offset-4 hover:text-fg hover:underline"
            >
              {t('清除全部')}
            </button>
          </div>
        )}

        <p className="mt-5 text-[11.5px] tabular-nums text-faint" aria-live="polite">
          {result ? t('共 {n} 个模块', { n: result.total }) : t('加载中…')}
        </p>

        <div className="mt-3.5">
          {all.status === 'error' ? (
            <ErrorState title={t('模块列表加载失败')} error={all.error} onRetry={all.reload} />
          ) : all.status === 'loading' && !result ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4 xl:gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <ModuleCardSkeleton key={i} />
              ))}
            </div>
          ) : result && result.items.length > 0 ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4 xl:gap-5">
                {result.items
                  .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                  .map((m, i) => (
                    <ModuleCard key={m.id} module={m} priority={i < 3} />
                  ))}
                {/* After the first row of cards: far enough that it is not the
                    first thing a visitor sees, close enough to be seen at all.
                    Renders nothing unless ads are configured. */}
                <AdSlot placement="list" className="sm:col-span-2 lg:col-span-3 xl:col-span-4" />
              </div>

              {result.total > PAGE_SIZE && (
                <div className="mt-6 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 260, behavior: 'smooth' });
                    }}
                    disabled={page <= 1}
                    aria-label={t('上一页')}
                    className={cn(
                      'inline-flex size-10 items-center justify-center rounded-full border border-line',
                      'text-muted transition-colors hover:border-line-strong hover:text-fg disabled:opacity-35',
                    )}
                  >
                    <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <span className="min-w-20 text-center text-[12px] tabular-nums text-faint">
                    {page} / {Math.ceil(result.total / PAGE_SIZE)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPage((p) => Math.min(Math.ceil(result.total / PAGE_SIZE), p + 1));
                      window.scrollTo({ top: 260, behavior: 'smooth' });
                    }}
                    disabled={page >= Math.ceil(result.total / PAGE_SIZE)}
                    aria-label={t('下一页')}
                    className={cn(
                      'inline-flex size-10 items-center justify-center rounded-full border border-line',
                      'text-muted transition-colors hover:border-line-strong hover:text-fg disabled:opacity-35',
                    )}
                  >
                    <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={SearchX}
              title={t('没有符合条件的模块')}
              description={t('换一个关键词，或清除筛选条件重新浏览。')}
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setParams(new URLSearchParams(), { replace: true });
                  }}
                >
                  {t('清除筛选')}
                </Button>
              }
            />
          )}
        </div>
      </Container>

      {/* categories */}
      <section id="categories" className="mt-16 scroll-mt-24 border-t border-line bg-surface/40">
        <Container size="wide" className="py-12 sm:py-14">
          <h2 className="text-[1.15rem] font-semibold">{t('分类')}</h2>
          <p className="mt-1.5 text-[13px] text-muted">{t('选择一个分类快速缩小范围。')}</p>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {categories.data?.map((c) => (
              <CategoryCard key={c.id} category={c} />
            ))}
          </div>
          <div className="mt-8">
            <ButtonLink to="/" size="sm" variant="ghost">
              {t('返回首页')}
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}

function ActiveChip({
  children,
  onRemove,
}: {
  children: React.ReactNode;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line-accent-28)] bg-[var(--tint-accent-10)] py-1 pl-2.5 pr-1 text-[11.5px] text-accent-soft">
      {children}
      <button
        type="button"
        onClick={onRemove}
        aria-label={t('移除这个筛选条件')}
        className="inline-flex size-5 items-center justify-center rounded-full transition-colors hover:bg-[var(--tint-accent-16)] hover:text-fg"
      >
        <X className="size-3" strokeWidth={2.2} aria-hidden="true" />
      </button>
    </span>
  );
}



function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      data-compact
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-6 min-h-0 min-w-0 shrink-0 items-center whitespace-nowrap rounded-md border px-2 text-[10px] lg:h-7 lg:px-2.5 lg:text-[11.5px]',
        'transition-colors duration-200',
        active
          ? 'border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] text-accent-soft'
          : 'border-line bg-inset text-muted hover:border-line-strong hover:text-fg',
      )}
    >
      {children}
    </button>
  );
}
