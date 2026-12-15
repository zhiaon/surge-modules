import { Link } from 'react-router-dom';
import { ArrowRight, Layers, ListTree, Sparkles, Users } from 'lucide-react';
import { Container } from '@/components/common/Container';
import { ButtonLink } from '@/components/common/Button';
import { useEnter } from '@/hooks/useEnter';
import { cn } from '@/lib/cn';
import { openStatSheet, type StatSheetKind } from '@/stores/statSheet';
import { DonateButton } from '@/components/navigation/DonateButton';
import type { ModuleStats, RuleSetStats } from '@/types';
import { useI18n } from '@/i18n';

export interface HeroProps {
  stats: ModuleStats | undefined;
  rulesets?: RuleSetStats | undefined;
  topCategory?: { name: string; slug: string } | undefined;
}

/**
 * Hero.
 *
 * Type does the work, one soft accent bloom behind it, and four stat cards fed
 * only by real counts from the static data (nothing is invented — when a value has not
 * loaded it renders an em dash instead of 0).
 *
 * Phones keep the original centred stack. From lg up the block turns into a
 * two-column desktop spread: intro + actions on the left (5/12), the stat grid
 * on the right (7/12), so the wide canvas is actually used instead of leaving
 * empty gutters. DOM order stays intro → actions → stats, which is also the
 * keyboard (tab) order at every breakpoint.
 *
 * Cards are interactive: each opens a stat sheet over the homepage; the whole
 * surface of a card is the tap target.
 */
export function Hero({ stats, rulesets, topCategory }: HeroProps) {
  const enter = useEnter();
  const { t } = useI18n();

  const cards: Array<{
    label: string;
    value: string;
    hint: string;
    icon: typeof Layers;
    /** opens a stat sheet */
    kind?: StatSheetKind;
    /** or navigates (the rule set card has no sheet — it goes to /rules) */
    to?: string;
  }> = [
    {
      label: t('模块总数'),
      value: stats ? String(stats.modules) : '—',
      hint: t('已收录并公开'),
      icon: Layers,
      kind: 'modules',
    },
    {
      label: t('分类'),
      value: stats ? String(stats.categories) : '—',
      hint: topCategory ? t('最多：{name}', { name: topCategory.name }) : t('按用途划分'),
      icon: Sparkles,
      kind: 'categories',
    },
    {
      label: t('模块来源'),
      value: stats ? String(stats.authors) : '—',
      hint: t('已接入的上游仓库'),
      icon: Users,
      kind: 'sources',
    },
    {
      label: t('规则总数'),
      value: rulesets ? String(rulesets.count) : '—',
      hint: rulesets ? t('来自 {n} 个上游仓库', { n: rulesets.sources }) : t('分流规则集'),
      icon: ListTree,
      to: '/rules',
    },
  ];

  return (
    <section className="relative overflow-hidden">
      {/* one accent bloom, rasterised once — no blur filter on a huge element */}
      <div className="glow-field pointer-events-none absolute inset-x-0 top-0 h-[520px]" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: 'linear-gradient(to right, transparent, var(--color-line-strong), transparent)' }}
        aria-hidden="true"
      />

      <Container size="wide" className="relative">
        {/* lg+: 12-col desktop spread; below lg this is a plain stacked block */}
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-center lg:gap-x-10 lg:py-16 xl:gap-x-16 xl:py-20">
          {/* intro + actions */}
          <div className="flex flex-col items-center pb-14 pt-14 text-center sm:pb-16 sm:pt-20 lg:col-span-5 lg:items-start lg:pb-0 lg:pt-0 lg:text-left">
            <div className={cn(enter.cls(0), 'flex items-center gap-2.5')} style={enter.style(0)}>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-raised/70 px-3 py-1.5 text-[11.5px] text-muted">
                <span className="size-1.5 rounded-full bg-ok" aria-hidden="true" />
                {t('独立 Surge 模块索引')}
              </span>
            </div>

            <h1
              className={cn(
                enter.cls(0.05),
                'mt-6 max-w-[19ch] text-balance text-[2.3rem] font-semibold leading-[1.05] tracking-[-0.032em] sm:text-[3.2rem] lg:text-[3.4rem] xl:text-[3.9rem]',
              )}
              style={enter.style(0.05)}
            >
              {t('让 Surge 模块')}
              <span className="block bg-[linear-gradient(180deg,var(--color-fg),var(--color-accent-soft))] bg-clip-text text-transparent">
                {t('发现更简单')}
              </span>
            </h1>

            <p
              className={cn(
                enter.cls(0.12),
                'mt-5 max-w-[46ch] text-pretty text-[15px] leading-[1.72] text-muted sm:text-[16px] lg:max-w-[44ch]',
              )}
              style={enter.style(0.12)}
            >
              {t('浏览、搜索与收藏优质 Surge 模块，查看版本记录、复制安装链接，一次找到需要的规则与脚本。')}
            </p>

            <div
              className={cn(
                enter.cls(0.18),
                'mt-8 flex w-full flex-col items-stretch gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center lg:mt-9 lg:justify-start',
              )}
              style={enter.style(0.18)}
            >
              <ButtonLink to="/discover" variant="primary" size="lg" fullWidth className="sm:w-auto">
                {t('探索模块')}
                <ArrowRight className="size-4" strokeWidth={1.9} aria-hidden="true" />
              </ButtonLink>
              <ButtonLink to="/discover#categories" variant="secondary" size="lg" fullWidth className="sm:w-auto">
                {t('浏览分类')}
              </ButtonLink>
              {/* Support sits in the first screen: after this row the visitor is
                  already scrolling into the catalogue. */}
              <DonateButton variant="hero" />
            </div>
          </div>

          {/* stats */}
          <div className="lg:col-span-7">
            {/* 2 cols on phones, 4 on tablets, 2 on lg (each card stays readable),
                4 again once there is room for it. Never a horizontal scroll. */}
            <div
              className={cn(
                enter.cls(0.28),
                'grid grid-cols-2 gap-2.5 pb-12 sm:gap-3 md:grid-cols-4 lg:grid-cols-2 lg:content-center lg:gap-3 lg:pb-0 lg:pt-0 xl:gap-4 2xl:grid-cols-4',
              )}
              style={enter.style(0.28)}
            >
              {cards.map((card) => {
                const Icon = card.icon;
                const body = (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] uppercase tracking-[0.1em] text-faint">{card.label}</p>
                      <Icon
                        className="size-3.5 shrink-0 text-faint transition-colors duration-200 group-hover:text-accent"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2.5 truncate font-mono text-[1.35rem] font-medium leading-none tabular-nums tracking-tight text-fg lg:text-[1.6rem]">
                      {card.value}
                    </p>
                    <p className="mt-1.5 truncate text-[10.5px] text-faint">{card.hint}</p>
                  </>
                );
                const className = cn(
                  'group text-left rounded-[var(--radius-lg)] border border-line bg-raised card-spotlight p-4',
                  'shadow-[var(--shadow-card)]',
                  'transition-[transform,box-shadow,border-color] duration-200 ease-out',
                  'hover:-translate-y-0.5 hover:border-[var(--line-accent-32)] hover:shadow-[var(--shadow-raised)]',
                  'active:scale-[0.98] active:translate-y-0',
                  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]',
                  'lg:p-5',
                );
                const ariaLabel = t('查看{label}', { label: card.label });
                if (card.to) {
                  return (
                    <Link key={card.label} to={card.to} aria-label={ariaLabel} className={className}>
                      {body}
                    </Link>
                  );
                }
                return (
                  <button
                    key={card.label}
                    type="button"
                    onClick={() => card.kind && openStatSheet(card.kind)}
                    aria-label={ariaLabel}
                    className={className}
                  >
                    {body}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <p className="pb-8 text-center text-[10.5px] text-faint lg:pb-10">
          模块数据构建时生成，
          共 {stats?.modules ?? '—'} 个模块
        </p>
      </Container>
    </section>
  );
}
