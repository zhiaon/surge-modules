import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Reveal } from '@/components/motion/Reveal';
import { Container } from '@/components/common/Container';
import { SectionHeading } from '@/components/common/SectionHeading';
import { Skeleton } from '@/components/common/Skeleton';
import { formatDate } from '@/lib/format';
import { fetchUsageStats, type UsageStats } from '@/services/counterService';
import { useI18n } from '@/i18n';
import { fillDays, peakOf } from '@/lib/usageChart';

/**
 * Visits & installs, in the slot the featured block used to occupy.
 *
 * Two counters and a 14-day shape. Nothing is estimated: when the Worker that
 * owns the numbers is unreachable the block says so instead of drawing zeros,
 * and a failed fetch never blocks the rest of the homepage.
 *
 * The counters are reported by the browser (one visit per browser per day, one
 * tap per install button press); no IP, cookie or device is stored.
 */
export function UsageSection() {
  const { t } = useI18n();
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let alive = true;
    fetchUsageStats()
      .then((data) => {
        if (!alive) return;
        setStats(data);
        setState(data ? 'ready' : 'error');
      })
      .catch(() => {
        if (alive) setState('error');
      });
    return () => {
      alive = false;
    };
  }, []);

  // Always 14 buckets, zero-filled: a site three days old should still show a
  // 14-day axis instead of three lonely bars.
  const days = fillDays(stats?.series ?? [], 14);
  const peak = peakOf(days);
  const hasData = days.some((d) => d.visit > 0 || d.install > 0);

  return (
    <section className="border-y border-line bg-surface/40 py-12 sm:py-14 lg:py-16">
      <Container size="wide">
        <Reveal>
          <SectionHeading
            eyebrow={t('统计')}
            index="02"
            title={t('访问与导入')}
            description={t('只统计访问次数与「导入 Surge」点击次数；不记录 IP、Cookie、设备或任何可识别个人的信息。')}
            action={{ label: t('全部模块'), to: '/discover' }}
          />
        </Reveal>

        <div className="mt-7 lg:mt-9">
          {state === 'loading' ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-[var(--radius-lg)] border border-line bg-raised p-5">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="mt-3 h-8 w-28" />
                </div>
              ))}
            </div>
          ) : state === 'error' || !stats ? (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-line px-4 py-8 text-center">
              <p className="text-[13px] text-muted">{t('统计服务暂时不可用，稍后再试。')}</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
              <Reveal>
                <div className="h-full rounded-[var(--radius-lg)] border border-line bg-raised p-5">
                  <p className="text-[11.5px] text-faint">{t('累计访问')}</p>
                  <p className="mt-2 font-mono text-[28px] font-semibold leading-none tabular-nums">
                    {stats.totals.visit}
                  </p>
                  <p className="mt-2 text-[11px] text-faint">{t('按浏览器每天记一次')}</p>
                </div>
              </Reveal>

              <Reveal delay={0.04}>
                <div className="h-full rounded-[var(--radius-lg)] border border-line bg-raised p-5">
                  <p className="text-[11.5px] text-faint">{t('累计导入')}</p>
                  <p className="mt-2 font-mono text-[28px] font-semibold leading-none tabular-nums">
                    {stats.totals.install}
                  </p>
                  <p className="mt-2 text-[11px] text-faint">{t('点击「导入 Surge」的次数')}</p>
                </div>
              </Reveal>

              <Reveal delay={0.08} className="sm:col-span-2 lg:col-span-1">
                <div className="h-full rounded-[var(--radius-lg)] border border-line bg-raised p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[11.5px] text-faint">{t('最近 14 天')}</p>
                    <p className="font-mono text-[10px] tabular-nums text-faint">
                      {formatDate(days[days.length - 1].day)}
                    </p>
                  </div>
                  {!hasData ? (
                    <p className="mt-6 text-[12px] text-faint">{t('还没有记录')}</p>
                  ) : (
                    <div className="mt-3 flex items-end gap-1.5" style={{ height: 72 }}>
                      {days.map((d) => (
                        <div
                          key={d.day}
                          className="flex h-full min-w-0 flex-1 flex-col justify-end gap-0.5"
                          title={`${d.day} · ${t('{n} 次访问', { n: d.visit })} · ${t('{n} 次导入', { n: d.install })}`}
                        >
                          <div
                            className={d.visit > 0 ? 'w-full rounded-t-sm bg-accent/70' : 'w-full'}
                            style={{ height: d.visit > 0 ? `${Math.max(3, Math.round((d.visit / peak) * 62))}%` : 0 }}
                          />
                          <div
                            className={d.install > 0 ? 'w-full rounded-t-sm bg-ok/60' : 'w-full'}
                            style={{ height: d.install > 0 ? `${Math.max(3, Math.round((d.install / peak) * 62))}%` : 0 }}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="mt-2.5 flex items-center gap-3 text-[10.5px] text-faint">
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2 rounded-sm bg-accent/70" aria-hidden="true" />
                      {t('访问')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2 rounded-sm bg-ok/60" aria-hidden="true" />
                      {t('导入')}
                    </span>
                  </p>
                </div>
              </Reveal>
            </div>
          )}

          {stats && stats.topInstalls.length > 0 && (
            <Reveal delay={0.1}>
              <div className="mt-3 rounded-[var(--radius-lg)] border border-line bg-raised p-5">
                <p className="text-[11.5px] text-faint">{t('导入最多的模块')}</p>
                <ol className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                  {stats.topInstalls.slice(0, 6).map((row, i) => (
                    <li key={row.slug} className="flex items-baseline gap-2.5 text-[12.5px]">
                      <span className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-faint">
                        {i + 1}
                      </span>
                      <Link
                        to={`/modules/${row.slug}`}
                        className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-muted transition-colors hover:text-fg"
                      >
                        {row.slug}
                      </Link>
                      <span className="shrink-0 font-mono tabular-nums text-fg">{row.hits}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </Reveal>
          )}
        </div>
      </Container>
    </section>
  );
}
