import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Send, X } from 'lucide-react';
import { disPromo } from '@/config/site';
import { AppPromoGallery } from '@/components/ads/AppPromoGallery';
import { useI18n } from '@/i18n';
import { useModuleSheet } from '@/stores/moduleSheet';

const DISMISS_KEY = 'surge-modules:dis-promo:v1';
const LEAVE_MS = 180;

/**
 * Site-wide promo for the site owner's NodeSeek client.
 *
 * Centered dark-glass modal. It appears on the first visit (or after site
 * data/cache is cleared) and on an explicit page reload, even if previously
 * dismissed. A normal reopen/navigation or client-side tab switch stays hidden
 * after dismissal via X or 不再提示; that choice is persisted in localStorage.
 * No auto-close timer; hidden while a module detail sheet is open.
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
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef<number | null>(null);
  const open = !dismissed && !sheetSlug;
  const visible = !sheetSlug && (open || leaving);

  const close = useCallback(() => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, 'never');
    } catch {
      /* private mode / storage disabled: still close for this page view */
    }
    setLeaving(true);
    if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => {
      leaveTimer.current = null;
      setLeaving(false);
    }, LEAVE_MS);
  }, []);

  useEffect(
    () => () => {
      if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!visible) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  if (!visible) return null;
  const leavingNow = !open && leaving;

  return (
    <div
      className={[
        'app-promo-overlay fixed inset-0 z-[85] flex items-center justify-center px-4',
        leavingNow ? 'app-promo-leaving pointer-events-none' : '',
      ].join(' ')}
    >
      <div
        aria-hidden="true"
        className="app-promo-backdrop absolute inset-0 bg-[#05070d]/65 backdrop-blur-[3px]"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-promo-title"
        data-app-promo
        className={[
          'app-promo-card app-promo-pop relative z-10 w-full max-w-[368px] overflow-y-auto overscroll-contain rounded-[26px] p-4',
          'border border-white/[0.11] text-white backdrop-blur-2xl',
          'bg-[linear-gradient(138deg,rgba(17,21,36,0.93)_0%,rgba(20,24,42,0.9)_46%,rgba(25,22,44,0.93)_100%)]',
          'shadow-[0_30px_80px_-34px_rgba(2,4,12,0.9),0_10px_28px_-16px_rgba(8,10,28,0.65),inset_0_1px_0_rgba(255,255,255,0.08)]',
          'sm:p-5',
        ].join(' ')}
      >
        {/* Restrained ambient light + hairline highlight, no strong glow */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_55%_at_10%_0%,rgba(92,116,235,0.12),transparent_68%),radial-gradient(55%_45%_at_100%_100%,rgba(129,96,235,0.08),transparent_72%)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />

        <button
          type="button"
          onClick={close}
          aria-label={t('关闭推广')}
          className="absolute right-3 top-3 z-20 flex size-9 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.06] text-white/60 backdrop-blur-md transition-colors hover:bg-white/[0.12] hover:text-white"
        >
          <X className="size-4" strokeWidth={2} aria-hidden="true" />
        </button>

        <div className="relative flex items-start gap-3">
          <img
            src={disPromo.iconUrl}
            alt=""
            width={52}
            height={52}
            decoding="async"
            className="size-[52px] shrink-0 rounded-[13px] border border-white/[0.14] bg-white/[0.06] object-cover shadow-[0_10px_24px_-12px_rgba(0,0,0,0.8)]"
          />
          <div className="min-w-0 flex-1 pr-9">
            <span className="inline-flex items-center rounded-full border border-white/[0.12] bg-white/[0.06] px-2 py-0.5 text-[9.5px] font-medium tracking-[0.12em] text-white/65 backdrop-blur-md">
              {t('站长推荐')}
            </span>
            <h2
              id="app-promo-title"
              className="mt-1.5 text-[17px] font-semibold leading-none tracking-[-0.015em] text-white"
            >
              {disPromo.name}
            </h2>
            <p className="mt-1 text-[11.5px] leading-none text-white/50">
              {t(disPromo.tagline)}
            </p>
          </div>
        </div>

        <p className="relative mt-3 text-[12px] leading-[1.65] text-white/65">
          {t(disPromo.description)}
        </p>

        <AppPromoGallery className="relative -mx-1 mt-3 px-1" />

        <div className="relative mt-4 flex gap-2.5">
          <a
            href={disPromo.appStoreUrl}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-white/[0.94] px-4 text-[12.5px] font-semibold text-[#0c0f18] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.75)] transition-[background-color,transform] duration-200 hover:bg-white active:scale-[0.99]"
          >
            {t('App Store 下载')}
            <ArrowUpRight className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
          </a>
          <a
            href={disPromo.telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.07] px-4 text-[12.5px] font-medium text-white/85 backdrop-blur-md transition-colors duration-200 hover:border-white/20 hover:bg-white/[0.11]"
          >
            <Send className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
            {t('加入 TG 群')}
          </a>
        </div>

        <div className="relative mt-1.5 flex justify-end">
          <button
            type="button"
            onClick={close}
            className="inline-flex min-h-8 items-center rounded-full px-2 text-[11px] text-white/55 underline decoration-white/20 underline-offset-4 transition-colors hover:text-white/80"
          >
            {t('不再提示')}
          </button>
        </div>
      </section>
    </div>
  );
}
