import { Link } from 'react-router-dom';
import { Container } from '@/components/common/Container';
import { siteConfig } from '@/config/site';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useI18n } from '@/i18n';

const linkClass = 'text-fg underline decoration-line-strong underline-offset-4 hover:decoration-current';

export function SiteHelpPage() {
  const { t } = useI18n();
  usePageMeta({ title: t('使用说明') });

  return (
    <Container size="wide" className="py-10 sm:py-14">
      <article className="max-w-2xl">
        <h1 className="text-2xl font-semibold sm:text-3xl">{t('使用说明')}</h1>
        <div className="mt-6 divide-y divide-line text-sm leading-relaxed text-muted [&>section]:space-y-2 [&>section]:py-4 [&_h2]:font-semibold [&_h2]:text-fg">
          <section>
            <h2>{t('导入模块')}</h2>
            <ol className="list-decimal space-y-2 pl-5">
              <li><Link className={linkClass} to="/discover">{t('发现模块')}</Link>：{t('搜索模块，再打开详情核对用途、来源和适用版本。')}</li>
              <li>{t('在装有 Surge 的设备上点「导入 Surge」，到 Surge 中确认安装和启用。')}</li>
            </ol>
          </section>
          <section>
            <h2>{t('查看和安装更新')}</h2>
            <p><Link className={linkClass} to="/updates">{t('更新日志')}</Link>：{t('查看版本、日期和已记录的变化，点开条目可查看历史。已安装的模块可以在 Surge 的模块管理中检查更新。')}</p>
          </section>
          <section>
            <h2>{t('导入失败或启用后无效')}</h2>
            <p>{t('先确认设备已安装 Surge，再核对模块是否已启用、所需参数是否已填写。站点的链接检查只说明相关文件能否访问，不保证模块在你的设备上正常运行。')}</p>
            <p>{t('反馈时请提供模块名、版本、设备系统、Surge 版本和复现步骤，不要贴私人配置。')}</p>
          </section>
          {siteConfig.issuesUrl && (
            <section>
              <a href={siteConfig.issuesUrl} target="_blank" rel="noreferrer" className={linkClass}>{t('到 GitHub 反馈')}</a>
            </section>
          )}
        </div>
      </article>
    </Container>
  );
}
