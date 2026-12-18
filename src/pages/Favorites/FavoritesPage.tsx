import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { BookmarkX, Check, Copy, Download, ExternalLink, Upload } from 'lucide-react';
import { Container } from '@/components/common/Container';
import { EmptyState } from '@/components/common/EmptyState';
import { Button, ButtonLink } from '@/components/common/Button';
import { FavoriteButton } from '@/components/modules/FavoriteButton';
import { ModuleCard } from '@/components/modules/ModuleCard';
import { ErrorState } from '@/components/feedback/ErrorState';
import { toast } from '@/components/feedback/Toast';
import { useAsync } from '@/hooks/useAsync';
import { favoriteService } from '@/services/favoriteService';
import { rulesetService } from '@/services/rulesetService';
import { favoritesStore, useFavorites } from '@/stores/favorites';
import { downloadFavoriteBackup, FavoriteBackupError, readFavoriteBackup } from '@/lib/favoriteBackup';
import { usePageMeta } from '@/hooks/usePageMeta';
import { copyText, formatRelative, toIsoDate } from '@/lib/format';
import { isRulesetFavoriteId, RULESET_FAVORITE_PREFIX, rulesetFavoriteId, rulesetStatement } from '@/lib/ruleset';
import { useI18n } from '@/i18n';

const PILL =
  'inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 ' +
  'text-[11px] font-medium leading-none transition-colors active:scale-[0.97]';
const PILL_NEUTRAL = `${PILL} border-line text-muted hover:border-line-strong hover:text-fg`;
const PILL_ACCENT =
  `${PILL} border-[var(--line-accent-45)] bg-[var(--tint-accent-12)] text-accent-soft hover:bg-[var(--tint-accent-28)]`;

type FavoriteModules = Awaited<ReturnType<typeof favoriteService.getFavoriteModules>>;
let lastCatalogue: FavoriteModules | undefined;
const catalogueSnapshot = {
  key: 'favorites:catalogue',
  peek: () => lastCatalogue,
  save: (modules: FavoriteModules) => { lastCatalogue = modules; },
};

export function FavoritesPage() {
  const { t } = useI18n();
  usePageMeta({
    title: t('我的收藏'),
    description: t('保存在本机的 Surge 模块收藏。'),
    path: '/favorites',
  });

  const records = useFavorites();
  const moduleRecords = records.filter((record) => !isRulesetFavoriteId(record.moduleId));
  const rulesetRecords = records.filter((record) => isRulesetFavoriteId(record.moduleId));
  const hasRulesetFavorites = rulesetRecords.length > 0;
  const catalogue = useAsync(
    () => favoriteService.getFavoriteModules(),
    [],
    catalogueSnapshot,
  );
  const { data, status } = catalogue;
  const catalogueError = status === 'error' ? catalogue.error
    : status === 'success' ? catalogue.refreshError : undefined;
  const rulesetCatalogue = useAsync(
    () => (hasRulesetFavorites ? rulesetService.getRuleSets() : Promise.resolve(null)),
    [hasRulesetFavorites],
  );
  const rulesetItems = useMemo(
    () => new Map((rulesetCatalogue.data?.items ?? []).map((item) => [rulesetFavoriteId(item.id), item])),
    [rulesetCatalogue.data],
  );
  const rulesetSources = useMemo(
    () => new Map((rulesetCatalogue.data?.sources ?? []).map((source) => [source.id, source.name])),
    [rulesetCatalogue.data],
  );
  const rulesetError = rulesetCatalogue.status === 'error' ? rulesetCatalogue.error
    : rulesetCatalogue.status === 'success' ? rulesetCatalogue.refreshError : undefined;
  const [importing, setImporting] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const importInProgress = useRef(false);

  useEffect(() => {
    if (!data || !records.some((record) => !record.moduleName && data.get(record.moduleId)?.name.trim())) return;
    const names = new Map<string, string>();
    for (const { moduleId } of records) {
      const module = data.get(moduleId);
      if (module) names.set(moduleId, module.name);
    }
    if (!favoritesStore.rememberNames(names)) {
      toast.show(t('收藏名称未能保存到浏览器'), undefined, 'default');
    }
  }, [data, records, t]);

  useEffect(() => {
    if (!rulesetCatalogue.data) return;
    if (!rulesetRecords.some((record) => !record.moduleName && rulesetItems.has(record.moduleId))) return;
    const names = new Map<string, string>();
    for (const { moduleId } of rulesetRecords) {
      const item = rulesetItems.get(moduleId);
      if (item) names.set(moduleId, item.name);
    }
    if (!favoritesStore.rememberNames(names)) {
      toast.show(t('收藏名称未能保存到浏览器'), undefined, 'default');
    }
  }, [rulesetCatalogue.data, rulesetRecords, rulesetItems, t]);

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

  function exportBackup() {
    try {
      downloadFavoriteBackup(favoritesStore.exportBackup());
    } catch (failure) {
      toast.show(t('无法导出收藏备份'),
        failure instanceof FavoriteBackupError && failure.code === 'too-large'
          ? t('收藏备份超过大小或条数限制（2 MiB，10,000 条）。')
          : undefined,
        'default');
    }
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file || importInProgress.current) return;
    importInProgress.current = true;
    setImporting(true);
    try {
      const result = favoritesStore.importBackup(await readFavoriteBackup(file));
      if (!result.persisted) {
        toast.show(t('无法将收藏导入浏览器'), t('浏览器存储可能受限或已满。现有收藏未更改。'), 'default');
      } else if (result.added === 0) {
        toast.show(t('没有新增收藏'), t('跳过重复 {n} 条。', { n: result.duplicates }), 'default');
      } else {
        toast.show(t('已导入收藏'), t('新增 {added} 条，跳过重复 {duplicates} 条。', { added: result.added, duplicates: result.duplicates }), 'success');
      }
    } catch (failure) {
      const detail = failure instanceof FavoriteBackupError
        ? failure.code === 'too-large'
          ? t('收藏备份超过大小或条数限制（2 MiB，10,000 条）。')
          : failure.code === 'unsupported-version'
            ? t('不支持此收藏备份版本。')
            : t('文件不是有效的收藏 JSON 备份。')
        : t('无法读取所选文件。');
      toast.show(t('无法导入收藏备份'), detail, 'default');
    } finally {
      importInProgress.current = false;
      setImporting(false);
    }
  }

  return (
    <Container size="wide" className="py-8 sm:py-12">
      <header className="max-w-2xl">
        <span className="eyebrow">{t('收藏')}</span>
        <h1 className="mt-2.5 text-balance text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.028em] sm:text-[2.4rem]">
          {t('我的收藏')}
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-muted">
          {t('收藏仅保存在当前浏览器。导入会合并收藏并跳过重复项，已有收藏会保留。')}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={exportBackup} icon={<Download className="size-4" aria-hidden="true" />}>
            {t('导出收藏 JSON')}
          </Button>
          <Button size="sm" disabled={importing} aria-busy={importing} onClick={() => fileInput.current?.click()}
            icon={<Upload className="size-4" aria-hidden="true" />}>
            {t('导入收藏 JSON')}
          </Button>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={importBackup} />
        </div>
      </header>

      <div className="mt-7">
        {catalogueError && moduleRecords.length > 0 && (
          <div className="mb-4">
            <ErrorState title={t('暂时无法核对模块状态')} error={catalogueError} onRetry={catalogue.reload} />
          </div>
        )}
        {records.length === 0 ? (
          <EmptyState
            icon={BookmarkX}
            title={t('还没有收藏任何模块')}
            description={t('在模块卡片或详情页点击收藏，之后可以在这里集中查看。收藏只保存在本机，不会上传。')}
            action={
              <ButtonLink to="/discover" size="md" variant="primary">
                {t('去发现模块')}
              </ButtonLink>
            }
          />
        ) : (
          <>
            <p className="mb-4 text-[12px] text-faint">
              {rulesetRecords.length > 0 && moduleRecords.length > 0
                ? t('共 {n} 个收藏（模块 {modules} · 规则集 {rulesets}）', {
                    n: records.length, modules: moduleRecords.length, rulesets: rulesetRecords.length,
                  })
                : t('共 {n} 个收藏', { n: records.length })}
            </p>
            {moduleRecords.length > 0 && (
            <>
            {rulesetRecords.length > 0 && (
              <h2 id="favorite-modules" className="mb-3 text-[13px] font-semibold text-fg">
                {t('模块收藏')}
              </h2>
            )}
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {moduleRecords.map((record, i) => {
                const module = data?.get(record.moduleId);
                const name = record.moduleName ?? record.moduleId;
                return (
                  <li key={record.moduleId} className="flex min-w-0 flex-col gap-1.5">
                    {module ? <ModuleCard module={module} priority={i < 3} /> : (
                      <div className="flex items-start justify-between gap-2 rounded-[var(--radius-lg)] border border-line bg-raised p-4">
                        <div className="min-w-0">
                          <h2 className="break-words text-[14px] font-semibold text-fg">{name}</h2>
                          <p className="mt-1 text-[12px] text-muted">
                            {catalogue.refreshing || status === 'idle' ? t('正在核对模块状态…')
                              : catalogueError ? t('模块状态未知') : t('模块已下架或隐藏')}
                          </p>
                        </div>
                        <FavoriteButton moduleId={record.moduleId} moduleName={name} />
                      </div>
                    )}
                    <p className="pl-1 text-[10.5px] text-faint">
                      {t('收藏于')}{' '}
                      <time dateTime={toIsoDate(record.addedAt)}>
                        {formatRelative(record.addedAt)}
                      </time>
                    </p>
                  </li>
                );
              })}
            </ul>
            </>
            )}
            {rulesetRecords.length > 0 && (
              <section aria-labelledby="favorite-rulesets" className={moduleRecords.length > 0 ? 'mt-8' : undefined}>
                <h2 id="favorite-rulesets" className="mb-3 text-[13px] font-semibold text-fg">
                  {t('规则集收藏')}
                </h2>
                {rulesetError && (
                  <div className="mb-4">
                    <ErrorState title={t('规则集加载失败')} error={rulesetError} onRetry={rulesetCatalogue.reload} compact />
                  </div>
                )}
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {rulesetRecords.map((record) => {
                    const item = rulesetItems.get(record.moduleId);
                    const name = item?.name ?? record.moduleName
                      ?? record.moduleId.slice(RULESET_FAVORITE_PREFIX.length);
                    const sourceName = item
                      ? (rulesetSources.get(item.source) ?? item.source)
                      : null;
                    return (
                      <li key={record.moduleId} className="flex min-w-0 flex-col gap-1.5">
                        <div className="flex items-start justify-between gap-2 rounded-[var(--radius-lg)] border border-line bg-raised p-4">
                          <div className="min-w-0">
                            <h2 className="break-words text-[15px] font-semibold leading-snug">
                              {item ? (
                                <Link
                                  to={`/rules?q=${encodeURIComponent(item.name)}`}
                                  className="transition-colors hover:text-accent-soft"
                                >
                                  {name}
                                </Link>
                              ) : name}
                            </h2>
                            {item?.desc && (
                              <p className="mt-1 line-clamp-2 break-words text-[12.5px] leading-relaxed text-muted">
                                {item.desc}
                              </p>
                            )}
                            {item ? (
                              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-faint">
                                {sourceName && <span>{sourceName}</span>}
                                <span className="font-mono">{item.file}</span>
                                <span className="tabular-nums">{t('{n} 条', { n: item.count.toLocaleString() })}</span>
                              </p>
                            ) : (
                              <p className="mt-1 text-[12px] text-muted">
                                {rulesetCatalogue.refreshing || rulesetCatalogue.status === 'idle'
                                  ? t('加载中…')
                                  : rulesetError ? t('状态暂时无法读取') : t('规则集已下架或隐藏')}
                              </p>
                            )}
                            {item && (
                              <div className="mt-2.5 flex flex-wrap items-center justify-start gap-1.5">
                                <button
                                  type="button"
                                  data-compact
                                  className={PILL_ACCENT}
                                  onClick={() => copy(t('已复制链接'), `${record.moduleId}:url`, item.url)}
                                >
                                  {copied === `${record.moduleId}:url` ? (
                                    <Check className="size-3" strokeWidth={2} aria-hidden="true" />
                                  ) : (
                                    <Copy className="size-3" strokeWidth={1.8} aria-hidden="true" />
                                  )}
                                  {copied === `${record.moduleId}:url` ? t('已复制') : t('复制链接')}
                                </button>
                                <button
                                  type="button"
                                  data-compact
                                  className={PILL_NEUTRAL}
                                  onClick={() => copy(t('已复制引用语句'), `${record.moduleId}:stmt`, rulesetStatement(item))}
                                >
                                  {copied === `${record.moduleId}:stmt` ? (
                                    <Check className="size-3" strokeWidth={2} aria-hidden="true" />
                                  ) : (
                                    <Copy className="size-3" strokeWidth={1.8} aria-hidden="true" />
                                  )}
                                  {copied === `${record.moduleId}:stmt` ? t('已复制') : t('复制语句')}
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
                            )}
                          </div>
                          <FavoriteButton moduleId={record.moduleId} moduleName={name} />
                        </div>
                        <p className="pl-1 text-[10.5px] text-faint">
                          {t('收藏于')}{' '}
                          <time dateTime={toIsoDate(record.addedAt)}>
                            {formatRelative(record.addedAt)}
                          </time>
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </>
        )}
      </div>

      <p className="mt-10 border-t border-line pt-5 text-[11px] leading-relaxed text-faint">
        {t('账号体系与云端同步尚未实现；当前收藏不会跨设备同步，清除站点数据会一并清空。')}
      </p>
    </Container>
  );
}
