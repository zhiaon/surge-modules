import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { disPromo } from '@/config/site';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/cn';

/**
 * Horizontal UI screenshot strip shared by the home popup and the Updates-page
 * promo panel. Tapping a thumbnail opens a full-screen preview (portal to body,
 * so it is not trapped by a transformed/overflow-hidden card) with arrows and
 * keyboard support; the App Store buttons remain separate.
 */
export function AppPromoGallery({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { t } = useI18n();
  const shots = disPromo.screenshots;
  const [active, setActive] = useState<number | null>(null);

  const close = useCallback(() => setActive(null), []);
  const step = useCallback(
    (delta: number) => {
      setActive((current) =>
        current === null ? null : (current + delta + shots.length) % shots.length,
      );
    },
    [shots.length],
  );

  useEffect(() => {
    if (active === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        event.stopImmediatePropagation();
        step(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        event.stopImmediatePropagation();
        step(1);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [active, close, step]);

  const current = active === null ? null : shots[active];

  return (
    <>
      <div
        className={cn(
          'no-scrollbar flex shrink-0 snap-x gap-2 overflow-x-auto pb-0.5',
          className,
        )}
      >
        {shots.map((shot, index) => (
          <button
            key={shot.src}
            type="button"
            onClick={() => setActive(index)}
            aria-haspopup="dialog"
            aria-label={`${t('放大查看图片')}：${t(shot.alt)}`}
            className={cn(
              'shrink-0 cursor-zoom-in snap-start overflow-hidden border transition-transform duration-200 hover:-translate-y-0.5',
              compact
                ? 'w-[80px] rounded-[10px] border-white/[0.12] bg-white/[0.05]'
                : 'w-[96px] rounded-[12px] border-white/[0.12] bg-white/[0.05]',
            )}
          >
            <img
              src={shot.src}
              alt={t(shot.alt)}
              width={compact ? 80 : 96}
              height={compact ? 156 : 187}
              decoding="async"
              className="aspect-[395/770] h-auto w-full object-cover"
            />
          </button>
        ))}
      </div>

      {active !== null &&
        current &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('图片预览')}
            data-app-promo-lightbox
            onClick={close}
            className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-black/90 p-4"
          >
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                close();
              }}
              aria-label={t('关闭图片预览')}
              className="absolute right-4 top-4 z-10 flex size-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <X className="size-4" strokeWidth={2} aria-hidden="true" />
            </button>

            {shots.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    step(-1);
                  }}
                  aria-label={t('上一张图片')}
                  className="absolute left-2 top-1/2 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white transition-colors hover:bg-white/20 sm:left-5"
                >
                  <ChevronLeft className="size-5" strokeWidth={2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    step(1);
                  }}
                  aria-label={t('下一张图片')}
                  className="absolute right-2 top-1/2 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white transition-colors hover:bg-white/20 sm:right-5"
                >
                  <ChevronRight className="size-5" strokeWidth={2} aria-hidden="true" />
                </button>
              </>
            )}

            <img
              key={current.src}
              src={current.src}
              alt={t(current.alt)}
              onClick={(event) => event.stopPropagation()}
              className="app-promo-pop max-h-[calc(100svh-6rem)] max-w-[min(92vw,440px)] rounded-2xl border border-white/15 object-contain shadow-2xl"
            />

            <div
              onClick={(event) => event.stopPropagation()}
              className="mt-3 max-w-[92vw] text-center text-[11.5px] leading-relaxed text-white/80"
            >
              <span className="mr-2 tabular-nums text-white/60">
                {active + 1} / {shots.length}
              </span>
              {t(current.alt)}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
