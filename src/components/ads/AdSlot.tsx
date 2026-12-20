/**
 * Ad slot.
 *
 * One component, three placements, and no script tag unless the operator has
 * actually configured an ad. Until `siteConfig.ads` has an id, every call
 * renders nothing — a placeholder box on a live site is worse than no ad.
 *
 * How the third-party script is loaded matters on a site like this one:
 *   - it is injected from the client only, never in index.html, so the first
 *     paint and the app bundle stay untouched;
 *   - the script is loaded once per page view, not once per slot;
 *   - the slot keeps a fixed height, so an ad that arrives late cannot push the
 *     content down (no layout shift on a phone);
 *   - a blocked or failed request leaves the slot empty instead of broken.
 */
import { useEffect, useRef } from 'react';
import { ArrowUpRight, Megaphone } from 'lucide-react';
import { siteConfig, type CustomAdConfig } from '@/config/site';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/cn';

export type AdPlacement = 'home' | 'list' | 'content' | 'footer';

type AdProvider = 'carbon' | 'adsense' | 'custom';

interface AdConfig {
  provider: AdProvider;
  /** provider-specific id: Adsense client (ca-pub-…), Carbon serve id, etc. */
  id: string;
  /** slot id for Adsense; optional elsewhere */
  slot?: string;
  /** placements that are allowed to show an ad */
  placements: AdPlacement[];
  /** Sponsor details for provider: 'custom'. */
  custom?: CustomAdConfig;
}

/** Height reserves keep the page from jumping when the ad paints. */
const HEIGHTS: Record<AdPlacement, string> = {
  home: 'h-[112px] sm:h-[104px]',
  list: 'h-[128px] sm:h-[96px]',
  content: 'h-[110px]',
  footer: 'h-[96px]',
};

let scriptPromise: Promise<void> | null = null;

/** The verification snippet in index.html already loads the same script. */
function alreadyLoaded(): boolean {
  return Boolean(
    (window as unknown as { adsbygoogle?: unknown }).adsbygoogle ||
      document.querySelector('script[src*="adsbygoogle.js"]'),
  );
}

function loadScript(src: string): Promise<void> {
  if (alreadyLoaded()) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const el = document.createElement('script');
    el.async = true;
    el.src = src;
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve();
    el.onerror = () => reject(new Error('ad script failed'));
    document.head.appendChild(el);
  });
  return scriptPromise;
}

const ads = (siteConfig as unknown as { ads?: AdConfig | null }).ads ?? null;

export function AdSlot({ placement, className }: { placement: AdPlacement; className?: string }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);

  const config = ads;
  const enabled = Boolean(config && config.id && config.placements.includes(placement));

  useEffect(() => {
    if (!enabled || !config || mounted.current) return;
    mounted.current = true;
    if (config.provider !== 'adsense') return;

    if (config.provider === 'adsense') {
      loadScript(
        `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(config.id)}`,
      )
        .then(() => {
          const el = ref.current;
          if (!el) return;
          const ins = document.createElement('ins');
          ins.className = 'adsbygoogle';
          ins.style.display = 'block';
          ins.style.width = '100%';
          ins.style.height = '100%';
          ins.setAttribute('data-ad-client', config.id);
          if (config.slot) ins.setAttribute('data-ad-slot', config.slot);
          ins.setAttribute('data-ad-format', 'auto');
          ins.setAttribute('data-full-width-responsive', 'true');
          el.replaceChildren(ins);
          try {
            (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle =
              (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle ?? [];
            (window as unknown as { adsbygoogle: unknown[] }).adsbygoogle.push({});
          } catch {
            /* an unfilled slot is not an error worth surfacing */
          }
        })
        .catch(() => undefined);
    }
  }, [enabled, config]);

  // Nothing configured: render nothing at all, not an empty bordered box.
  if (!enabled) return null;
  if (!config) return null;

  if (config.provider === 'custom' && config.custom) {
    const ad = config.custom;
    return (
      <aside
        aria-label={t('赞助内容')}
        className={cn(
          'relative overflow-hidden rounded-[var(--radius-lg)] border border-line bg-raised card-spotlight',
          'transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:shadow-[var(--shadow-card)]',
          HEIGHTS[placement],
          className,
        )}
      >
        <span className="sponsor-breath" aria-hidden="true" />
        <a
          href={ad.href}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="group relative z-10 flex h-full w-full items-center gap-3 p-3.5"
        >
          {ad.imageUrl ? (
            <img
              src={ad.imageUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-11 shrink-0 rounded-[var(--radius-sm)] border border-line bg-inset object-cover"
            />
          ) : (
            <span
              className="flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-inset text-accent-soft"
              aria-hidden="true"
            >
              <Megaphone className="size-[18px]" strokeWidth={1.8} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            {ad.label && (
              <span className="block truncate text-[9.5px] font-medium tracking-[0.08em] text-accent-soft">
                {t(ad.label)}
              </span>
            )}
            <span className={cn(
              'block truncate text-[13.5px] font-semibold leading-snug text-fg',
              ad.label && 'mt-0.5',
            )}>
              {ad.title}
            </span>
            {ad.description && (
              <span className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-muted">
                {ad.description}
              </span>
            )}
          </span>
          {ad.cta && (
            <span className="hidden shrink-0 items-center rounded-full border border-line bg-inset px-2.5 py-1 text-[11px] font-medium text-muted transition-colors group-hover:border-line-strong group-hover:text-fg sm:inline-flex">
              {ad.cta}
            </span>
          )}
          <ArrowUpRight className="size-4 shrink-0 text-faint transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg" strokeWidth={1.8} aria-hidden="true" />
        </a>
      </aside>
    );
  }

  return (
    <aside
      aria-label={t('赞助内容')}
      className={cn(
        'relative overflow-hidden rounded-[var(--radius-lg)] border border-line bg-raised/40',
        HEIGHTS[placement],
        className,
      )}
    >
      <span className="absolute right-2 top-1.5 text-[9px] uppercase tracking-[0.12em] text-faint/60">
        {t('广告')}
      </span>
      <div ref={ref} className="flex h-full w-full items-center justify-center" />
    </aside>
  );
}
