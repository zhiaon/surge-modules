import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Send, X } from 'lucide-react';
import { disPromo } from '@/config/site';
import { useI18n } from '@/i18n';
import { useModuleSheet } from '@/stores/moduleSheet';

const DISMISS_KEY = 'surge-modules:dis-promo:v1';

/**
 * Site-wide promo for the site owner's NodeSeek client.
 *
 * Centered modal over a dimmed backdrop. It appears on the first visit (or
 * after site data/cache is cleared) and on an explicit page reload, even if
 * previously dismissed. A normal reopen/navigation or client-side tab switch
 * stays hidden after the user dismisses it via X or 不再提示; that dismissal
 * is persisted in localStorage. No auto-close timer; hidden while a module
 * detail sheet is open.
 */
export function AppPromoPopup() {
  const { t } = useI18n();
  const { slug: sheetSlug } = useModuleSheet();
  const [dismissed, setDismissed] = useState(() => {
    try {
      const stored = window.localStorage.getItem(DISMISS_KEY) === 'never';
      if (!stored) return false;
      const nav = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;
      const isReload = nav
        ? nav.type === 'reload'
        : (performance as unknown as { navigation?: { type?: number } }).navigation?.type === 1;
      return !isReload;
    } catch {
      return false;
    }
  });
  const open = !dismissed && !sheetSlug;

  const close = useCallback(() => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, 'never');
    } catch {
      /* private mode / storage disabled: still close for this page view */
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  if (sheetSlug || !open) return null;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center px-4 py-6">
      <div
        aria-hidden="true"
        className="app-promo-backdrop absolute inset-0 bg-black/55 backdrop-blur-[2px]"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-promo-title"
        data-app-promo
        className="card-breath app-promo-pop relative z-10 max-h-[calc(100svh-3rem)] w-full max-w-[360px] overflow-y-auto rounded-[var(--radius-lg)] border border-line-strong bg-raised p-4 shadow-2xl md:w-[368px]"
      >
        <span className="sponsor-breath" aria-hidden="true" />
        <button
          type="button"
          onClick={close}
          aria-label={t('关闭推广')}
          className="absolute right-2.5 top-2.5 z-10 flex size-7 items-center justify-center rounded-full border border-line bg-inset text-muted transition-colors hover:text-fg"
        >
          <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
        </button>

        <div className="relative flex items-start gap-3">
          <img
            src={disPromo.iconUrl}
            alt=""
            width={52}
            height={52}
            decoding="async"
            className="size-[52px] shrink-0 rounded-[13px] border border-line bg-inset object-cover"
          />
          <div className="min-w-0 flex-1 pr-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[9.5px] font-medium tracking-[0.12em] text-accent-soft">
                {t('站长推荐')}
              </span>
            </div>
            <h2
              id="app-promo-title"
              className="mt-0.5 text-[15px] font-semibold leading-snug text-fg"
            >
              {disPromo.name}
            </h2>
            <p className="mt-0.5 text-[11px] text-muted">{t(disPromo.tagline)}</p>
          </div>
        </div>

        <p className="relative mt-3 text-[12px] leading-relaxed text-muted">
          {t(disPromo.description)}
        </p>

        <div className="no-scrollbar relative -mx-1 mt-3 flex snap-x gap-2 overflow-x-auto px-1 pb-0.5">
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

        <div className="relative mt-3.5 flex gap-2">
          <a
            href={disPromo.appStoreUrl}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-[#0b0d12] shadow-[0_1px_0_0_rgba(255,255,255,0.6)_inset,0_4px_14px_-6px_rgba(0,0,0,0.5)] transition-colors hover:bg-white/90"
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

        <div className="relative mt-2.5 flex justify-end">
          <button
            type="button"
            onClick={close}
            className="shrink-0 text-[10.5px] text-faint underline underline-offset-2 transition-colors hover:text-muted"
          >
            {t('不再提示')}
          </button>
        </div>
      </section>
    </div>
  );
}
