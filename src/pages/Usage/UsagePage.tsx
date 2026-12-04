/**
 * 「访问与导入」—— the only two numbers the site can honestly report.
 *
 * Both come from the Worker that serves module downloads; the static bundle has
 * no server of its own. Nothing here is estimated: when the endpoint is
 * unreachable the sheet says so instead of showing zeros.
 */
import { useAsync } from '@/hooks/useAsync';
import { Container } from '@/components/common/Container';
import { Skeleton } from '@/components/common/Skeleton';
import { formatDate } from '@/lib/format';
import { fetchUsageStats, type UsageStats } from '@/services/counterService';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/cn';

export function UsagePage() {
  const { t } = useI18n();
  const stats = useAsync(() => fetchUsageStats(), []);

  return (
    <Container size="wide" className="py-8 sm:py-12">
      <header className="max-w-2xl">
        <span className="eyebrow">{t('统计')}</span>
        <h1 className="mt-2.5 text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.028em] sm:text-[2.4rem]">
          {t('访问与导入')}
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-muted">
          {t('只统计访问次数与「导入 Surge」点击次数；不记录 IP、Cookie、设备或任何可识别个人的信息。')}
        </p>
      </header>

      {stats.status === 'loading' && !stats.data ? (
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-[var(--radius-lg)] border border-line bg-raised p-5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-3 h-8 w-28" />
            </div>
          ))}
        </div>
      ) : !stats.data ? (
        <p className="mt-8 rounded-[var(--radius-lg)] border border-dashed border-line px-4 py-8 text-center text-[13px] text-muted">
          {t('统计服务暂时不可用，稍后再试。')}
        </p>
      ) : (
        <Body stats={stats.data} />
      )}
    </Container>
  );
}

function Body({ stats }: { stats: UsageStats }) {
  const { t } = useI18n();
  const days = stats.series.slice(-14);
  const peak = Math.max(1, ...days.map((d) => Math.max(d.visit, d.install)));

  return (
    <>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <Card label={t('累计访问')} value={stats.totals.visit} hint={t('按浏览器每天记一次')} />
        <Card label={t('累计导入')} value={stats.totals.install} hint={t('点击「导入 Surge」的次数')} />
      </div>

      {days.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-faint">
            {t('最近 14 天')}
          </h2>
          <div className="rounded-[var(--radius-lg)] border border-line bg-raised p-4">
            <div className="flex items-end gap-2" style={{ height: 120 }}>
              {days.map((d) => (
                <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1">
                  <div
                    className="w-full rounded-t bg-accent/70"
                    style={{ height: `${Math.round((d.visit / peak) * 88)}%` }}
                    title={t('{n} 次访问', { n: d.visit })}
                  />
                  <div
                    className="w-full rounded-t bg-ok/60"
                    style={{ height: `${Math.round((d.install / peak) * 88)}%` }}
                    title={t('{n} 次导入', { n: d.install })}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] tabular-nums text-faint">
              <span>{formatDate(days[0].day)}</span>
              <span>{formatDate(days[days.length - 1].day)}</span>
            </div>
            <p className="mt-2 text-[11px] text-faint">
              <span className="mr-3 inline-flex items-center gap-1">
                <span className="size-2 rounded-sm bg-accent/70" aria-hidden="true" />
                {t('访问')}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-sm bg-ok/60" aria-hidden="true" />
                {t('导入')}
              </span>
            </p>
          </div>
        </section>
      )}

      {stats.topInstalls.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-faint">
            {t('导入最多的模块')}
          </h2>
          <ol className="space-y-1.5">
            {stats.topInstalls.slice(0, 10).map((row, i) => (
              <li
                key={row.slug}
                className="flex items-center gap-3 rounded-[var(--radius-sm)] border border-line bg-raised px-3 py-2 text-[12.5px]"
              >
                <span className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-faint">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-muted">
                  {row.slug}
                </span>
                <span className="shrink-0 font-mono tabular-nums text-fg">{row.hits}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function Card({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-line bg-raised p-5">
      <p className="text-[11.5px] text-faint">{label}</p>
      <p className={cn('mt-2 font-mono text-[28px] font-semibold tabular-nums leading-none')}>
        {value}
      </p>
      <p className="mt-2 text-[11px] text-faint">{hint}</p>
    </div>
  );
}
