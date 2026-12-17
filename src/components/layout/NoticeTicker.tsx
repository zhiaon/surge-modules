import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { Container } from '@/components/common/Container';
import { siteConfig, hasLink } from '@/config/site';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/cn';

/**
 * Slim announcement ticker under the header: a bell badge and one box that
 * rotates short notices vertically every few seconds.
 *
 * The list is duplicated with its first item so the wrap-around slides
 * upward into the copy, then snaps back to index 0 without a transition.
 * The rotation never stops: a mouse hovering (or keyboard focus) pauses it,
 * touch never does, and readers who asked for reduced motion still get every
 * notice — just switched without the slide animation.
 */

interface Notice {
  text: string;
  /** in-app route */
  to?: string;
  /** external link */
  href?: string;
}

/** The box height in px; also the per-row height the translate uses. */
const ROW = 36;
/** Must match the transform transition below. */
const SLIDE_MS = 500;

export function NoticeTicker({ interval = 3600 }: { interval?: number }) {
  const { t } = useI18n();
  const notices = useMemo<Notice[]>(() => {
    const feedback = t('如发现失效链接或其他问题，欢迎前往 作者GitHub 仓库反馈。');
    return [
      { text: t('欢迎访问 {name}。', { name: siteConfig.name }), to: '/' },
      { text: t('支持按名称、作者或标签搜索，快速查找资源。'), to: '/discover' },
      { text: t('复制安装链接，即可在 Surge 中直接安装。') },
      hasLink(siteConfig.issuesUrl)
        ? { text: feedback, href: siteConfig.issuesUrl }
        : { text: feedback },
    ];
  }, [t]);

  const count = notices.length;
  // 0..count-1 are real notices; count is the duplicated first row.
  const [pos, setPos] = useState(0);
  const [sliding, setSliding] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [canHover] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover)').matches,
  );

  useEffect(() => {
    if (count <= 1 || paused || interval <= 0) return;
    const id = window.setInterval(() => {
      setPos((prev) => (prev < count ? prev + 1 : 0));
    }, interval);
    return () => window.clearInterval(id);
  }, [count, paused, interval]);

  // After sliding onto the duplicated first row, snap back to the real one.
  useEffect(() => {
    if (pos !== count) return;
    const id = window.setTimeout(() => {
      setSliding(false);
      setPos(0);
    }, SLIDE_MS + 60);
    return () => window.clearTimeout(id);
  }, [pos, count]);

  // Re-enable the transition one frame after the silent snap.
  useEffect(() => {
    if (sliding) return;
    const id = window.requestAnimationFrame(() => setSliding(true));
    return () => window.cancelAnimationFrame(id);
  }, [sliding]);

  if (count === 0) return null;

  return (
    <Container size="wide" className="pt-5 sm:pt-6">
      <div
        role="region"
        aria-label={t('站点公告')}
        onMouseOver={
          canHover
            ? (e) => {
                // Only hover-capable pointers (a real mouse) pause the loop:
                // iOS turns taps into hover events that may never "leave".
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(true);
              }
            : undefined
        }
        onMouseOut={
          canHover
            ? (e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
              }
            : undefined
        }
        onFocusCapture={(e) => {
          // Keyboard focus pauses; a tap that merely focuses a link does not.
          try {
            if ((e.target as HTMLElement).matches(':focus-visible')) setPaused(true);
          } catch {
            /* :focus-visible unsupported — keep cycling */
          }
        }}
        onBlurCapture={() => setPaused(false)}
        className={cn(
          'flex h-9 items-center gap-2 rounded-full px-3',
          'border border-[var(--line-soft)] bg-[var(--glass-bg)] text-muted',
          'backdrop-blur-[16px] backdrop-saturate-150',
          'shadow-[0_1px_0_0_var(--glass-highlight)_inset]',
        )}
      >
        <Bell className="notice-bell size-3.5 shrink-0 text-accent" strokeWidth={2} aria-hidden="true" />
        <div className="relative h-full min-w-0 flex-1 overflow-hidden">
          <ul
            className={cn(
              'absolute inset-x-0 top-0 will-change-transform',
              sliding && !reduced && 'transition-transform duration-[500ms] ease-[cubic-bezier(0.4,0,0.2,1)]',
            )}
            style={{ transform: `translateY(-${pos * ROW}px)` }}
          >
            {[...notices, notices[0]].map((notice, i) => {
              const active = i === pos;
              return (
                <li key={i} aria-hidden={!active} className="flex h-9 items-center">
                  <NoticeLink notice={notice} active={active} />
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Container>
  );
}

function NoticeLink({ notice, active }: { notice: Notice; active: boolean }) {
  const tabIndex = active ? 0 : -1;
  // leading must leave room for descenders: `truncate` clips to the line box,
  // and leading-none cut the bottom off "g" / "y" in the notices.
  const cls = 'block w-full truncate text-[12.5px] leading-[1.45] transition-colors hover:text-fg';
  if (notice.to) {
    return (
      <Link to={notice.to} tabIndex={tabIndex} className={cls}>
        {notice.text}
      </Link>
    );
  }
  if (notice.href) {
    return (
      <a
        href={notice.href}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={tabIndex}
        className={cls}
      >
        {notice.text}
      </a>
    );
  }
  return <span className={cls}>{notice.text}</span>;
}
