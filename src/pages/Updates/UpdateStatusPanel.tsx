import { useEffect, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { useAsync } from '@/hooks/useAsync';
import { snapshots } from '@/lib/publicSnapshots';
import { useI18n } from '@/i18n';
import { isStatusStale, LINK_MAX_AGE, loadUpdateStatus, SCAN_MAX_AGE } from './updateStatus';

const UTC_EN = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC', hourCycle: 'h23' });
const UTC_ZH = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC', hourCycle: 'h23' });

function StatusTime({ at }: { at: string }) {
  const { lang } = useI18n();
  return <time dateTime={at} className="tabular-nums">{(lang === 'en' ? UTC_EN : UTC_ZH).format(new Date(at))} UTC</time>;
}

export function UpdateStatusPanel() {
  const { t } = useI18n();
  const status = useAsync(loadUpdateStatus, [], snapshots.updateStatus());
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const { upstream, rulesets, links } = status.data ?? {};
  const success = upstream?.lastSuccess;
  const noData = status.status === 'idle' || status.status === 'loading' ? t('加载中…')
    : status.status === 'error' ? t('状态暂时无法读取') : t('暂无状态记录');
  const scanStale = success && isStatusStale(success.completedAt, SCAN_MAX_AGE, now);
  const rulesetSuccess = rulesets?.lastSuccess;
  const rulesetsStale = rulesetSuccess && isStatusStale(rulesetSuccess.completedAt, SCAN_MAX_AGE, now);
  const linksStale = links && isStatusStale(links.completedAt, LINK_MAX_AGE, now);
  const linkIssues = links && (links.missing || links.inconclusive || links.relativeRefs || links.missingFiles);

  return (
    <section aria-labelledby="update-status" className="mt-6 rounded-[var(--radius-lg)] border border-line bg-raised p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="update-status" className="text-[13px] font-semibold text-fg">{t('同步与链接检查')}</h2>
        {status.status === 'error' && (
          <button type="button" onClick={status.reload} className="tap-target text-xs text-muted underline hover:text-fg">
            {t('重新加载')}
          </button>
        )}
      </div>
      <dl className="mt-3 grid gap-3 text-[12.5px] leading-relaxed sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
        <div className="rounded-[var(--radius-sm)] border border-line bg-inset p-3">
          <dt className="flex flex-wrap items-center gap-2 font-medium text-fg">
            {t('上游扫描')}
            {upstream?.hadErrors && <Badge tone="warn">{t('扫描有异常')}</Badge>}
            {scanStale && <Badge tone="warn">{t('记录已过期')}</Badge>}
          </dt>
          <dd className="mt-1.5 text-muted">
            {success ? (
              <>
                <p>{t('最近一次成功')} · <StatusTime at={success.completedAt} /></p>
                <p className="tabular-nums">
                  {t('新增 {added} · 更新 {updated} · 下架 {removed}', {
                    added: success.added, updated: success.updated, removed: success.removed,
                  })}
                </p>
              </>
            ) : <p>{upstream ? t('暂无成功扫描记录') : noData}</p>}
            {upstream?.hadErrors && (
              <p>{t('最近记录的扫描出现异常')} · <StatusTime at={upstream.attemptedAt} /></p>
            )}
          </dd>
        </div>
        <div className="rounded-[var(--radius-sm)] border border-line bg-inset p-3">
          <dt className="flex flex-wrap items-center gap-2 font-medium text-fg">
            {t('规则集同步')}
            {rulesets?.hadErrors && <Badge tone="warn">{t('扫描有异常')}</Badge>}
            {rulesetsStale && <Badge tone="warn">{t('记录已过期')}</Badge>}
          </dt>
          <dd className="mt-1.5 text-muted">
            {rulesetSuccess ? (
              <>
                <p>{t('最近一次成功')} · <StatusTime at={rulesetSuccess.completedAt} /></p>
                <p className="tabular-nums">
                  {t('新增 {added} · 更新 {updated} · 移除 {removed}', {
                    added: rulesetSuccess.added, updated: rulesetSuccess.updated, removed: rulesetSuccess.removed,
                  })}
                </p>
                <p className="tabular-nums">
                  {t('共 {total} 条规则集 · {sources} 个来源', {
                    total: rulesetSuccess.total, sources: rulesetSuccess.sources,
                  })}
                </p>
              </>
            ) : <p>{rulesets ? t('暂无成功扫描记录') : noData}</p>}
            {rulesets?.hadErrors && (
              <p>{t('最近记录的扫描出现异常')} · <StatusTime at={rulesets.attemptedAt} /></p>
            )}
          </dd>
        </div>
        <div className="rounded-[var(--radius-sm)] border border-line bg-inset p-3">
          <dt className="flex flex-wrap items-center gap-2 font-medium text-fg">
            {t('脚本链接检查')}
            {Boolean(linkIssues) && <Badge tone="warn">{t('有异常或未确认项')}</Badge>}
            {linksStale && <Badge tone="warn">{t('记录已过期')}</Badge>}
          </dt>
          <dd className="mt-1.5 text-muted">
            {links ? (
              <>
                <p>{t('最近一次成功')} · <StatusTime at={links.completedAt} /></p>
                <p className="tabular-nums">
                  {t('已探测 {checked} 条 · 失联 {missing} 条 · 未定 {inconclusive} 条', {
                    checked: links.checked, missing: links.missing, inconclusive: links.inconclusive,
                  })}
                </p>
                {links.relativeRefs + links.missingFiles > 0 && (
                  <p className="tabular-nums">
                    {t('无法探测的相对路径 {relative} 处 · 缺少模块原文 {missing} 个', {
                      relative: links.relativeRefs, missing: links.missingFiles,
                    })}
                  </p>
                )}
                {links.hiddenMissing > 0 && (
                  <p className="tabular-nums">
                    {t('共 {checked} 条模块 · {hidden} 条已下架脚本失效', {
                      checked: links.checked, hidden: links.hiddenMissing,
                    })}
                  </p>
                )}
              </>
            ) : <p>{noData}</p>}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-[12px] leading-relaxed text-muted">{t('链接可达不代表脚本或模块功能有效。')}</p>
    </section>
  );
}
