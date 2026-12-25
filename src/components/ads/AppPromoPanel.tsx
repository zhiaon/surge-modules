import { ArrowUpRight, Send } from 'lucide-react';
import { disPromo } from '@/config/site';
import { AppPromoGallery } from '@/components/ads/AppPromoGallery';
import { useI18n } from '@/i18n';

/**
 * Inline Dis app showcase for the Updates page, in place of the former
 * sync/link status panel. Dark glass card with a restrained purple-blue
 * gradient, an Apple-style product header, two actions and the compact
 * swipeable UI gallery.
 */
export function AppPromoPanel() {
  const { t } = useI18n();

  return (
    <section
      aria-labelledby="app-promo-panel-title"
      className={[
        'relative mt-6 overflow-hidden rounded-[26px] border border-white/[0.09]',
        'bg-[linear-gradient(130deg,#0f1321_0%,#151a2d_46%,#1c1733_100%)]',
        'p-5 text-white shadow-[0_28px_70px_-38px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)]',
        'sm:p-6 lg:p-7',
      ].join(' ')}
    >
      {/* Restrained ambient colour and a hairline top highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_90%_at_0%_0%,rgba(101,124,255,0.17),transparent_68%),radial-gradient(55%_85%_at_100%_100%,rgba(168,102,255,0.13),transparent_65%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3.5 sm:gap-4">
            <img
              src={disPromo.iconUrl}
              alt=""
              width={64}
              height={64}
              decoding="async"
              className="size-[56px] shrink-0 rounded-[15px] border border-white/[0.14] bg-white/[0.06] object-cover shadow-[0_12px_32px_-12px_rgba(0,0,0,0.8)] sm:size-[64px]"
            />
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center rounded-full border border-white/[0.12] bg-white/[0.06] px-2 py-0.5 text-[9.5px] font-medium tracking-[0.12em] text-white/65 backdrop-blur-md">
                {t('站长推荐')}
              </span>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2
                  id="app-promo-panel-title"
                  className="text-[22px] font-semibold leading-none tracking-[-0.025em] text-white sm:text-[26px]"
                >
                  {disPromo.name}
                </h2>
                <p className="text-[11.5px] leading-none text-white/50 sm:text-[12px]">
                  {t(disPromo.tagline)}
                </p>
              </div>
            </div>
          </div>

          <p className="mt-3.5 max-w-[560px] text-[12.5px] leading-[1.7] text-white/65 sm:text-[13px]">
            {t(disPromo.description)}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-5">
            <a
              href={disPromo.appStoreUrl}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-semibold text-[#0d1019] shadow-[0_6px_20px_-8px_rgba(0,0,0,0.8)] transition-[background-color,transform] duration-200 hover:bg-white/90 active:scale-[0.98]"
            >
              {t('App Store 下载')}
              <ArrowUpRight className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
            </a>
            <a
              href={disPromo.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.07] px-4 text-[12.5px] font-medium text-white/85 backdrop-blur-md transition-colors duration-200 hover:border-white/20 hover:bg-white/[0.11]"
            >
              <Send className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
              {t('加入 TG 群')}
            </a>
          </div>
        </div>

        <div className="min-w-0 shrink-0 lg:w-[432px]">
          <AppPromoGallery compact className="lg:justify-end" />
        </div>
      </div>
    </section>
  );
}
