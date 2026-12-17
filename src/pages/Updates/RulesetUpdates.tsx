import { useMemo } from 'react';
import { ListTree, RotateCw } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { Skeleton } from '@/components/common/Skeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useAsync } from '@/hooks/useAsync';
import { usePageState } from '@/hooks/usePageState';
import { rulesetService } from '@/services/rulesetService';
import { snapshots } from '@/lib/publicSnapshots';
import { useI18n } from '@/i18n';
import { formatDate, formatTime, toIsoDate } from '@/lib/format';
import { RULESET_SOURCE_LABEL } from '@/lib/ruleset';
import type { RuleSetUpdateRow, RuleSetUpdatesPayload } from '@/types';

const PAGE_STEP = 50;

export type RuleSetChangeKind = 'added' | 'updated' | 'removed';

export interface RuleSetChangeEntry {
  kind: RuleSetChangeKind;
  row: RuleSetUpdateRow;
  at: string;
}

/** Flatten sync batches (newest first) into one change per row. */
export function flattenRulesetUpdates(events: RuleSetUpdatesPayload['events']): RuleSetChangeEntry[] {
  const flat: RuleSetChangeEntry[] = [];
  for (const event of events) {
    for (const kind of ['added', 'updated', 'removed'] as const) {
      for (const row of event[kind] ?? []) flat.push({ kind, row, at: event.at });
    }
  }
  return flat.sort((a, b) => b.at.localeCompare(a.at));
}

/** Group consecutive changes by calendar day for the timeline headers. */
export function groupRuleSetChanges(entries: RuleSetChangeEntry[]) {
  const groups: Array<{ key: string; label: string; items: RuleSetChangeEntry[] }> = [];
  for (const entry of entries) {
    const key = toIsoDate(entry.at)?.slice(0, 10) ?? entry.at;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(entry);
    else groups.push({ key, label: formatDate(entry.at), items: [entry] });
  }
  return groups;
}

export function RulesetUpdates() {
  const { t } = useI18n();
  const updates = useAsync(
    () => rulesetService.getUpdates(),
    [],
    snapshots.rulesetUpdates(),
  );
  const [limit, setLimit] = usePageState('updates:rulesetLimit', () => PAGE_STEP);
  const entries = useMemo(() => flattenRulesetUpdates(updates.data?.events ?? []), [updates.data]);
  const shown = entries.slice(0, Math.max(PAGE_STEP, limit));
  const groups = groupRuleSetChanges(shown);
  const loading = updates.status === 'idle' || updates.status === 'loading';
  const error = updates.error ?? ('refreshError' in updates ? updates.refreshError : undefined);

  return (
    <section aria-labelledby="ruleset-updates" className="min-w-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2
          id="ruleset-updates"
          className="text-[13px] font-semibold uppercase tracking-[0.08em] text-faint"
        >
          {t('规则集更新')}
        </h2>
        {entries.length > 0 && (
          <span className="font-mono text-[11px] tabular-nums text-faint">
            {shown.length < entries.length
              ? t('{n} / {total} 条', { n: shown.length, total: entries.length })
              : t('{n} 条', { n: entries.length })}
          </span>
        )}
      </div>

      {updates.status === 'error' && !updates.data ? (
        <ErrorState
          title={t('规则集更新加载失败')}
          error={updates.error}
          onRetry={updates.reload}
          compact
        />
      ) : loading && !updates.data ? (
        <ul className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <li key={i} className="rounded-[var(--radius-md)] border border-line bg-raised/40 px-4 py-3">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="mt-2 h-3 w-2/3" />
            </li>
          ))}
        </ul>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={ListTree}
          title={t('暂无规则集更新')}
          description={t('规则集同步新增、更新或移除后，记录会出现在这里。')}
          action={
            <Button size="sm" onClick={updates.reload}>
              <RotateCw className="size-3.5" strokeWidth={2} aria-hidden="true" />
              {t('重新加载')}
            </Button>
          }
          compact
        />
      ) : (
        <>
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
                  {group.items.map((entry) => {
                    const { row, kind, at } = entry;
                    const detail =
                      kind === 'added'
                        ? t('{n} 条', { n: row.count ?? 0 })
                        : kind === 'updated'
                          ? t('{from} → {to} 条', { from: row.old_count ?? 0, to: row.count ?? 0 })
                          : t('原 {n} 条', { n: row.count ?? 0 });
                    return (
                      <li
                        key={`${at}:${kind}:${row.id}`}
                        className="rounded-[var(--radius-md)] border border-line bg-raised/40 px-3.5 py-3 sm:px-4"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                          <Badge tone={kind === 'added' ? 'success' : kind === 'updated' ? 'accent' : 'neutral'}>
                            {t(kind === 'added' ? '新增' : kind === 'updated' ? '更新' : '移除')}
                          </Badge>
                          <span className="break-words text-[13.5px] font-medium leading-snug">
                            {row.name || row.id}
                          </span>
                          <Badge tone="neutral">{RULESET_SOURCE_LABEL[row.source] ?? row.source}</Badge>
                          <time
                            dateTime={toIsoDate(at)}
                            className="ml-auto shrink-0 font-mono text-[10.5px] tabular-nums text-faint"
                          >
                            {formatTime(at)}
                          </time>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-faint">
                          {row.file && <span className="font-mono">{row.file}</span>}
                          <span>{detail}</span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
          {shown.length < entries.length && (
            <div className="mt-6 flex justify-center">
              <Button
                size="sm"
                variant="ghost"
                disabled={loading}
                onClick={() => setLimit((n) => Math.max(PAGE_STEP, n) + PAGE_STEP)}
              >
                {t('加载更多规则集更新')}
              </Button>
            </div>
          )}
          {error && updates.data && (
            <ErrorState
              title={t('规则集更新加载失败')}
              error={error}
              onRetry={updates.reload}
              compact
            />
          )}
        </>
      )}
    </section>
  );
}
