import { Heart } from 'lucide-react';
import { siteConfig, hasLink } from '@/config/site';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/cn';

/**
 * 爱发电 entry.
 *
 * Three placements, because "支持本站" is only useful if it is seen before the
 * visitor leaves: the hero action row (first screen), a header pill (every page),
 * and a footer link (where people look once they have used the site).
 *
 * The link is a plain anchor with noreferrer: the support page is a third party
 * and nothing about the visitor should travel with them beyond the click.
 */
export function DonateButton({
  variant = 'header',
}: {
  variant?: 'header' | 'footer' | 'hero';
}) {
  const { t } = useI18n();
  if (!hasLink(siteConfig.donateUrl)) return null;

  const label = t('爱发电');
  const href = siteConfig.donateUrl;

  if (variant === 'footer') {
    return (
      <a
        href={href}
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

  if (variant === 'hero') {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
        className={cn(
          'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-md)]',
          'h-12 px-6 text-[15px] font-medium',
          'border border-[#ff5a7a]/35 bg-[#ff5a7a]/10 text-fg',
          'transition-[background-color,border-color,transform] duration-200',
          'hover:border-[#ff5a7a]/60 hover:bg-[#ff5a7a]/16 active:scale-[0.97]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5a7a]',
        )}
      >
        <Heart className="size-4 text-[#ff5a7a]" strokeWidth={2.2} aria-hidden="true" />
        {t('赞助作者爱发电')}
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={t('在爱发电支持本站')}
      title={label}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5',
        'border-line bg-raised text-[12px] text-muted',
        'transition-colors hover:border-[#ff5a7a]/45 hover:text-fg',
        'sm:px-3',
      )}
    >
      <Heart className="size-3.5 text-[#ff5a7a]" strokeWidth={2.2} aria-hidden="true" />
      <span className="hidden whitespace-nowrap sm:inline">{label}</span>
    </a>
  );
}
