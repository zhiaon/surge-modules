import { useEffect, useState } from 'react';
import type { ModuleWithMeta } from '@/types';
import { avatarMapReady, avatarUrl, loadAvatarMap } from '@/lib/avatars';
const shownAvatars = new Set<string>();
function rememberAvatar(src: string) {
  shownAvatars.delete(src);
  shownAvatars.add(src);
  if (shownAvatars.size > 128) shownAvatars.delete(shownAvatars.values().next().value!);
}

/** The author's first letter, shown until the image lands or if it never does. */
function AvatarFallback({ owner, size, className }: { owner: string; size: number; className?: string }) {
  const letter = (owner.trim()[0] || '?').toUpperCase();
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border border-line bg-inset',
        'font-medium text-muted',
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      aria-hidden="true"
    >
      {letter}
    </span>
  );
}

/**
 * GitHub avatar with a graceful fallback to the identicon-style default when
 * the avatar URL fails. Cached by the browser; nothing is re-fetched per open.
 */
export function GithubAvatar({
  owner,
  size = 36,
  priority = false,
  className,
}: {
  owner: string;
  size?: number;
  priority?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(avatarMapReady);

  // Resolve the direct CDN URL first: the github.com form answers with a 302,
  // which is a second round trip per avatar on a slow network.
  useEffect(() => {
    if (ready) return;
    let alive = true;
    void loadAvatarMap().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [ready]);

  const src = avatarUrl(owner, size);

  if (failed) {
    return <AvatarFallback owner={owner} size={size} className={className} />;
  }

  if (!ready) {
    return <AvatarFallback owner={owner} size={size} className={className} />;
  }

  return (
    <img
      src={src}
      alt=""
      decoding="async"
      loading={priority || shownAvatars.has(src) ? 'eager' : 'lazy'}
      onLoad={() => rememberAvatar(src)}
      onError={() => setFailed(true)}
      className={cn('shrink-0 rounded-full border border-line bg-inset object-cover', className)}
      style={{ width: size, height: size }}
    />
  );
}

// cn helper needs an import at the top — handled by the bundler's hoisting? No:
import { cn } from '@/lib/cn';

interface RepoSource {
  owner: string;
  repo: string;
  count: number;
  modules: ModuleWithMeta[];
}

/** Group the catalogue by repositoryUrl — one row per upstream repo. */
export function groupBySource(modules: ModuleWithMeta[]): RepoSource[] {
  const map = new Map<string, RepoSource>();
  for (const m of modules) {
    const url = m.repositoryUrl;
    if (!url || !url.includes('github.com')) continue;
    const clean = url.replace(/\/$/, '').replace(/\.git$/, '');
    const parts = clean.replace(/^https?:\/\/github\.com\//i, '').split('/');
    if (parts.length < 2) continue;
    const [owner, repo] = parts;
    const key = `${owner}/${repo}`.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      existing.modules.push(m);
    } else {
      map.set(key, { owner, repo, count: 1, modules: [m] });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}
