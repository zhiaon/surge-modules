import { Link } from 'react-router-dom';
import { Container } from '@/components/common/Container';
import { siteConfig } from '@/config/site';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useI18n } from '@/i18n';

const linkClass = 'text-fg underline decoration-line-strong underline-offset-4 hover:decoration-current';

export function SiteHelpPage({ privacy = false }: { privacy?: boolean }) {
  const { t } = useI18n();
  const title = t(privacy ? '隐私说明' : '使用说明');
  usePageMeta({
    title,
    description: privacy
      ? t('收藏与偏好保存在浏览器、第三方服务使用情况说明。')
      : t('导入模块、使用规则集、生成合集和收藏的使用说明。'),
    path: privacy ? '/privacy' : '/help',
  });

  return (
    <Container size="wide" className="py-10 sm:py-14">
      <article className="max-w-2xl">
        <nav className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label={t('站点帮助')}>
          <Link to="/help" className={linkClass} aria-current={privacy ? undefined : 'page'}>{t('使用说明')}</Link>
          <Link to="/privacy" className={linkClass} aria-current={privacy ? 'page' : undefined}>{t('隐私说明')}</Link>
        </nav>
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        <div className="mt-6 divide-y divide-line text-sm leading-relaxed text-muted [&>section]:space-y-2 [&>section]:py-4 [&_h2]:font-semibold [&_h2]:text-fg">
          {privacy ? (
            <>
              <section>
                <h2>{t('保存在浏览器的数据')}</h2>
                <p>{t('收藏、语言和主题偏好保存在当前浏览器。本站不会把这些设置上传用来做跨设备同步。清除站点数据会删除这些设置。')}</p>
                <p>{t('收藏备份的导入和导出在本地浏览器完成，请自行保管备份文件。')}</p>
              </section>
              <section>
                <h2>{t('托管与第三方服务')}</h2>
                <p>{t('本站由 Cloudflare Pages 提供托管。访问网页、获取站点数据或下载模块时，网络请求会由相关服务处理。')}</p>
                <p>{t('页面加载 Google AdSense 脚本用于站点验证。目前未开启站内广告位；第三方脚本仍可能向 Google 发出请求。')}</p>
                <p>{t('页面底部通过不蒜子（busuanzi）统计本站独立访客数（UV），会向 busuanzi.ibruce.info 发出请求。')}</p>
                <p><a className={linkClass} href="https://policies.google.com/technologies/partner-sites?hl=zh-CN" rel="noreferrer">{t('Google 如何处理合作网站的数据')}</a></p>
              </section>
              <section>
                <h2>{t('提交反馈')}</h2>
                <p>{t('反馈入口会打开 GitHub 的公开问题页面，不会自动发布。请勿在反馈中附上账号信息、私人配置或含有私密参数的安装链接。')}</p>
              </section>
            </>
          ) : (
            <>
              <section>
                <h2>{t('导入模块')}</h2>
                <ol className="list-decimal space-y-2 pl-5">
                  <li><Link className={linkClass} to="/discover">{t('发现模块')}</Link>：{t('搜索模块，再打开详情核对用途、来源和适用版本。')}</li>
                  <li>{t('在装有 Surge 的设备上点「导入 Surge」，到 Surge 中确认安装和启用。')}</li>
                </ol>
              </section>
              <section>
                <h2>{t('使用规则集')}</h2>
                <p>{t('打开规则集页，搜索或按来源筛选；每一行可以复制规则集链接，或复制一条现成的 RULE-SET / DOMAIN-SET 语句，粘贴到 Surge 配置的 [Rule] 段里，把策略组换成你自己的策略组名。')}</p>
              </section>
              <section>
                <h2>{t('生成合集')}</h2>
                <p>{t('在合集页搜索并添加多个模块，点击生成合集会合并成一个 .sgmodule；可以下载文件、复制安装链接，或分享当前选择。')}</p>
              </section>
              <section>
                <h2>{t('收藏模块和规则集')}</h2>
                <p>{t('在模块卡片、模块详情或规则集卡片上点击收藏，收藏只保存在当前浏览器；在收藏页可以查看、取消收藏，并导出或导入 JSON 备份（包含规则集收藏）。')}</p>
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
            </>
          )}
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
