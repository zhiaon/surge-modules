import { ArrowUpRight, Send } from 'lucide-react';
import { disPromo } from '@/config/site';
import { useI18n } from '@/i18n';

/**
 * Inline version of the Dis app promo, shown on the Updates page in place of
 * the former sync/link status panel. Same content as the home popup — app
 * intro, five UI screenshots and App Store / Telegram buttons — without modal
 * controls or dismissal.
 */
export function AppPromoPanel() {
  const { t } = useI18n();

  return (
    <section
      aria-labelledby="app-promo-panel-title"
      className="card-breath card-spotlight relative mt-6 overflow-hidden rounded-[var(--radius-lg)] border border-line bg-raised p-4 sm:p-5"
    >
      <span className="card-breath-glow" aria-hidden="true" />
      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <img
              src={disPromo.iconUrl}
              alt=""
              width={52}
              height={52}
              decoding="async"
              className="size-[52px] shrink-0 rounded-[13px] border border-line bg-inset object-cover"
            />
            <div className="min-w-0 flex-1">
              <span className="text-[9.5px] font-medium tracking-[0.12em] text-accent-soft">
                {t('站长推荐')}
              </span>
              <h2
                id="app-promo-panel-title"
                className="mt-0.5 text-[15px] font-semibold leading-snug text-fg"
              >
                {disPromo.name}
              </h2>
              <p className="mt-0.5 text-[11px] text-muted">{t(disPromo.tagline)}</p>
            </div>
          </div>

          <p className="mt-3 max-w-2xl text-[12px] leading-relaxed text-muted">
            {t(disPromo.description)}
          </p>

          <div className="mt-3.5 flex flex-wrap gap-2">
            <a
              href={disPromo.appStoreUrl}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-[#0b0d12] shadow-[0_1px_0_0_rgba(255,255,255,0.6)_inset,0_4px_14px_-6px_rgba(0,0,0,0.5)] transition-colors hover:bg-white/90"
            >
              {t('App Store 下载')}
              <ArrowUpRight className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
            </a>
            <a
              href={disPromo.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-inset px-3 text-[12px] font-medium text-fg transition-colors hover:border-line-strong hover:bg-raised"
            >
              <Send className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
              {t('加入 TG 群')}
            </a>
          </div>
        </div>

        <div className="no-scrollbar flex shrink-0 snap-x gap-2 overflow-x-auto pb-0.5 lg:w-[512px]">
          {disPromo.screenshots.map((shot) => (
            <a
              key={shot.src}
              href={disPromo.appStoreUrl}
              target="_blank"
              rel="sponsored noopener noreferrer"
              aria-label={`${t(shot.alt)} — ${t('App Store 下载')}`}
              className="w-[96px] shrink-0 snap-start overflow-hidden rounded-[12px] border border-line bg-inset transition-transform duration-200 hover:-translate-y-0.5"
            >
              <img
                src={shot.src}
                alt={t(shot.alt)}
                width={96}
                height={187}
                decoding="async"
                className="aspect-[330/644] h-auto w-full object-cover"
              />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
