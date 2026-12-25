import { Link } from 'react-router-dom';
import { disPromo, siteConfig } from '@/config/site';
import { Container } from '@/components/common/Container';
import { Logo } from '@/components/navigation/Logo';
import { DonateButton } from '@/components/navigation/DonateButton';
import { AdSlot } from '@/components/ads/AdSlot';
import { Divider } from '@/components/common/Divider';
import { VisitCounter } from './VisitCounter';
import { useI18n } from '@/i18n';

/**
 * Footer.
 *
 * Two columns: brand, then nav. The contact/donation cards were removed at the
 * owner's request, so nothing here depends on the settings endpoint anymore.
 */
export function SiteFooter() {
  const year = new Date().getFullYear();
  const { t } = useI18n();
  const links = siteConfig.nav.filter((n) => !n.to.includes('#'));

  return (
    <footer className="mt-10 border-t border-line bg-surface/30 pb-[calc(var(--tabbar-h)+28px+env(safe-area-inset-bottom))] md:mt-20 md:pb-0">
      <Container size="wide" className="py-12 sm:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr] lg:gap-14">
          <div className="max-w-sm">
            <Link to="/" className="inline-flex items-center gap-2.5" aria-label={t('{name} 首页', { name: siteConfig.name })}>
              <Logo className="size-6" />
              <span className="text-[14px] font-medium">{siteConfig.name}</span>
            </Link>
            <p className="mt-3.5 text-pretty text-[12.5px] leading-relaxed text-muted">
              {t(siteConfig.description)}
            </p>
            <p className="mt-3 text-[11.5px] leading-relaxed text-faint/80">
              {t(siteConfig.footer.tagline)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] leading-relaxed">
              <span className="rounded-full border border-line bg-inset px-1.5 py-0.5 text-[9.5px] tracking-[0.08em] text-accent-soft">
                {t('推广')}
              </span>
              <a
                href={disPromo.appStoreUrl}
                target="_blank"
                rel="sponsored noopener noreferrer"
                className="text-muted underline-offset-2 transition-colors hover:text-fg hover:underline"
              >
                {t('Dis 看帖 · NodeSeek 第三方客户端')}
              </a>
              <span className="text-faint/50" aria-hidden="true">·</span>
              <a
                href={disPromo.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted underline-offset-2 transition-colors hover:text-fg hover:underline"
              >
                {t('TG 群')}
              </a>
            </div>
            <div className="mt-3.5">
              <DonateButton variant="footer" />
            </div>
          </div>

          <nav aria-label={t('页脚导航')}>
            <h2 className="mb-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">
              {t('导航')}
            </h2>
            <ul className="space-y-2.5">
              {links.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="tap-target text-[13px] text-muted transition-colors hover:text-fg"
                  >
                    {t(item.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Divider className="mt-10" />

        {/* Footer ad slot: out of the way of the primary content, still on every
            page that has a footer. Renders nothing unless ads are configured. */}
        <AdSlot placement="footer" className="mt-6" />

        {/* Two tiers. The upper one carries the legal text (affiliation, then
            who owns what) and the help links; the lower one is the centred
            copyright bar: copyright line, source notice and the busuanzi visit
            counter, mirroring the reference site's footer. */}
        <div className="mt-6 text-[11px] leading-relaxed text-faint">
          <div className="max-w-xl space-y-1.5">
            <p className="text-pretty">{t(siteConfig.footer.disclaimer)}</p>
            <p className="text-pretty">{t(siteConfig.footer.contentLicense)}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[12px] text-muted">
              <Link to="/help" className="tap-target hover:text-fg">{t('使用说明')}</Link>
              <Link to="/privacy" className="tap-target hover:text-fg">{t('隐私说明')}</Link>
              {siteConfig.issuesUrl && (
                <a href={siteConfig.issuesUrl} target="_blank" rel="noreferrer" className="tap-target hover:text-fg">{t('反馈问题')}</a>
              )}
            </div>
          </div>

          <div className="mt-8 space-y-1.5 border-t border-line/70 pt-6 text-center">
            <p className="text-pretty tabular-nums">
              {t('版权所有')} © {year} {siteConfig.name} All rights reserved.
            </p>
            <p className="text-pretty">{t('内容来源于互联网，如有侵权，请联系删除。')}</p>
            <VisitCounter />
          </div>
        </div>
      </Container>
    </footer>
  );
}
