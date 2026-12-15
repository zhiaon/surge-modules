import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, ListTree } from 'lucide-react';
import { Container } from '@/components/common/Container';
import { Badge } from '@/components/common/Badge';
import { SearchInput } from '@/components/common/SearchInput';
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
import type { RuleSetItem } from '@/types';

const SOURCE_LABEL: Record<string, string> = {
  matrix: 'Matrix-io',
  loyalsoldier: 'Loyalsoldier',
  sukka: 'Sukka',
};

const KIND_LABEL: Record<RuleSetItem['kind'], string> = {
  domainset: 'DOMAIN-SET',
  non_ip: 'RULE-SET',
  ip: 'RULE-SET',
  ruleset: 'RULE-SET',
};

/** Pill-shaped action buttons on each card — the label is the point, so it is
 *  always shown (icon-only buttons read as mystery meat on a phone). */
const PILL =
  'inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 ' +
  'text-[12px] font-medium transition-colors active:scale-[0.97]';
const PILL_NEUTRAL = `${PILL} border-line text-muted hover:border-line-strong hover:text-fg`;
const PILL_ACCENT =
  `${PILL} border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] text-accent-soft hover:bg-[var(--tint-accent-28)]`;

/** The line a Surge config needs in [Rule] to use this set. */
function statementFor(item: RuleSetItem): string {
  return `${KIND_LABEL[item.kind]},${item.url},策略组`;
}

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
    description: t('来自三个上游仓库的 Surge 分流规则集，复制链接或引用语句即可使用。'),
    path: '/rules',
  });

  const { data, status, error, reload } = useAsync(
    () => rulesetService.getRuleSets(),
    [],
    snapshots.rulesets(),
  );
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');
  const [copied, setCopied] = useState<string | null>(null);

  const loading = status === 'loading' || status === 'idle';
  const items = data?.items ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (source !== 'all' && item.source !== source) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.file.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q)
      );
    });
  }, [items, query, source]);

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
          {t(
            '来自 {matrix}、{loyal}、{sukka} 三个上游仓库的 Surge 规则集。复制链接，或复制引用语句后在 Surge 配置的 [Rule] 段里使用——把「策略组」换成你自己的策略组名。',
            { matrix: 'Matrix-io', loyal: 'Loyalsoldier', sukka: 'Sukka' },
          )}
        </p>
      </header>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder={t('搜索规则集名称或文件名')}
          size="lg"
          className="flex-1"
          aria-label={t('搜索规则集')}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setSource(chip.id)}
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

      <div className="mt-5">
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
          <ul className="grid gap-2">
            {filtered.map((item) => {
              const urlKey = `${item.id}:url`;
              const stmtKey = `${item.id}:stmt`;
              return (
                <li
                  key={item.id}
                  className="rounded-[var(--radius-md)] border border-line bg-raised/40 px-3.5 py-3 sm:px-4"
                >
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[14px] font-medium">{item.name}</span>
                        <Badge tone="outline" mono>
                          {KIND_LABEL[item.kind]}
                        </Badge>
                        <Badge tone="neutral">{SOURCE_LABEL[item.source] ?? item.source}</Badge>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-faint">
                        <span className="font-mono">{item.file}</span>
                        <span className="tabular-nums">{t('{n} 条', { n: item.count.toLocaleString() })}</span>
                        {item.updatedAt && <span>{t('更新于 {d}', { d: item.updatedAt.slice(0, 10) })}</span>}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        className={PILL_NEUTRAL}
                        onClick={() => copy(t('已复制链接'), urlKey, item.url)}
                      >
                        {copied === urlKey ? (
                          <Check className="size-3.5" strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Copy className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
                        )}
                        {t('复制链接')}
                      </button>
                      <button
                        type="button"
                        className={PILL_ACCENT}
                        onClick={() => copy(t('已复制引用语句'), stmtKey, statementFor(item))}
                      >
                        {copied === stmtKey ? (
                          <Check className="size-3.5" strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Copy className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
                        )}
                        {t('复制语句')}
                      </button>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className={PILL_NEUTRAL}
                      >
                        <ExternalLink className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
                        {t('原文')}
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Container>
  );
}
