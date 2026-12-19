/**
 * Direct avatar URLs.
 *
 * `https://github.com/<owner>.png` answers with a 302 to
 * avatars.githubusercontent.com, so every avatar cost two round trips — and on
 * a phone in China both hops are slow enough to watch. The owners are few and
 * their avatar URLs are stable, so the build resolves them once
 * (scripts/fetch_avatars.py → /data/avatars.json) and this module hands the CDN
 * URL straight to the <img>.
 *
 * Until the map arrives the component draws a placeholder instead of starting a
 * request it would only have to throw away.
 */
type AvatarMap = Record<string, string>;

declare global {
  interface Window {
    __SURGE_AVATAR_MAP__?: AvatarMap;
  }
}

// The build inlines the map into index.html (scripts/fetch_avatars.py), so the
// first render can start image requests immediately instead of waiting for a
// second JSON round trip. The fetch path below stays as the dev/fallback path.
let map: AvatarMap | null =
  typeof window !== 'undefined' && window.__SURGE_AVATAR_MAP__ && typeof window.__SURGE_AVATAR_MAP__ === 'object'
    ? window.__SURGE_AVATAR_MAP__
    : null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function avatarMapReady(): boolean {
  return map !== null;
}

export function loadAvatarMap(): Promise<void> {
  if (map) return Promise.resolve();
  if (!loading) {
    loading = fetch('/data/avatars.json', { cache: 'force-cache' })
      .then((response) => (response.ok ? response.json() : {}))
      .catch(() => ({}))
      .then((data: unknown) => {
        map = data && typeof data === 'object' ? (data as AvatarMap) : {};
      })
      .then(() => {
        listeners.forEach((listener) => listener());
      });
  }
  return loading;
}

export function subscribeAvatarMap(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The CDN URL when the build resolved one, otherwise the github.com redirect. */
export function avatarUrl(owner: string, size: number): string {
  const px = size * 2;
  const direct = map?.[owner];
  if (direct) return direct.replace(/([?&])s=\d+/, `$1s=${px}`);
  return `https://github.com/${owner}.png?size=${px}`;
}
