/** Scroll offsets remembered for the current document visit, keyed by route. */
const positions = new Map<string, number>();
const MAX_KEYS = 60;

export function scrollKey(pathname: string, search: string): string {
  return `${pathname}${search}`;
}

export function readScroll(key: string): number | undefined {
  return positions.get(key);
}

export function rememberScroll(key: string, y: number): void {
  if (!key || !Number.isFinite(y) || y < 0) return;
  positions.delete(key);
  positions.set(key, Math.round(y));
  while (positions.size > MAX_KEYS) {
    const oldest = positions.keys().next().value;
    if (oldest === undefined) break;
    positions.delete(oldest);
  }
}

export function clearScrollMemory(): void {
  positions.clear();
}
