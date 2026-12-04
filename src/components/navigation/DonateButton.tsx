import { Heart } from 'lucide-react';
import { siteConfig, hasLink } from '@/config/site';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/cn';

/**
 * 爱发电 entry.
 *
 * Two placements: a compact pill in the header (desktop only — a phone bar has
 * no room next to search/theme) and a text link in the footer, which is where
 * someone who has been using the site actually looks for it.
 *
 * The link is a plain anchor with noreferrer: the support page is a third party
 * and nothing about the visitor should travel with them beyond the click.
 */
export function DonateButton({ variant = 'header' }: { variant?: 'header' | 'footer' }) {
  const { t } = useI18n();
  if (!hasLink(siteConfig.donateUrl)) return null;

  const label = t('爱发电');

  if (variant === 'footer') {
    return (
      <a
        href={siteConfig.donateUrl}
        target="_blank"
        rel="noreferrer noopener"
        className="tap-target inline-flex items-center gap-1.5 text-[12.5px] text-muted transition-colors hover:text-fg"
      >
        <Heart className="size-3.5" strokeWidth={2} aria-hidden="true" />
        <span className="border-b border-transparent pb-0.5 transition-colors hover:border-line-strong">
          {t('在爱发电支持本站')}
        </span>
      </a>
    );
  }

  return (
    <a
      href={siteConfig.donateUrl}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={t('在爱发电支持本站')}
      className={cn(
        'hidden h-8 items-center gap-1.5 rounded-full border px-3 lg:inline-flex',
        'border-line bg-raised text-[12px] text-muted',
        'transition-colors hover:border-line-strong hover:text-fg',
      )}
    >
      <Heart className="size-3.5 text-[#ff5a7a]" strokeWidth={2.2} aria-hidden="true" />
      <span className="whitespace-nowrap">{label}</span>
    </a>
  );
}
