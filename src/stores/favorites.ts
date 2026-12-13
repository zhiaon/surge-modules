import { useSyncExternalStore } from 'react';
import { parseFavoriteBackup, serializeFavoriteBackup } from '@/lib/favoriteBackup';

/** Local favorites shared by cards, the favorites page and the navigation badge. */
export interface FavoriteRecord {
  moduleId: string;
  addedAt: string;
  moduleName?: string;
}

/** Separates the in-memory toggle from whether the browser saved it. */
export interface FavoriteToggleResult {
  active: boolean;
  persisted: boolean;
}

export type FavoriteImportResult =
  | { persisted: true; added: number; duplicates: number }
  | { persisted: false };

const STORAGE_KEY = 'surge-modules:favorites:v1';

type Listener = () => void;
const listeners = new Set<Listener>();

let cache: FavoriteRecord[] | null = null;
let lastSaved: FavoriteRecord[] | null = null;

function readStorage(strict = false): FavoriteRecord[] {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('Invalid local favorites');
  return parsed.flatMap((entry) => {
    if (typeof entry !== 'object' || entry === null || typeof entry.moduleId !== 'string'
      || (strict && (typeof entry.addedAt !== 'string'
        || (entry.moduleName !== undefined && typeof entry.moduleName !== 'string')))) {
      if (strict) throw new Error('Invalid local favorite');
      return [];
    }
    return [favoriteRecord(entry.moduleId,
      typeof entry.addedAt === 'string' ? entry.addedAt : new Date().toISOString(),
      entry.moduleName)];
  });
}

function favoriteRecord(moduleId: string, addedAt: string, name: unknown): FavoriteRecord {
  return typeof name === 'string' && name.trim()
    ? { moduleId, addedAt, moduleName: name }
    : { moduleId, addedAt };
}

function getSnapshot(): FavoriteRecord[] {
  if (cache === null) {
    try {
      cache = lastSaved = readStorage();
    } catch {
      cache = [];
    }
  }
  return cache;
}

function publish(next: FavoriteRecord[]): void {
  cache = next;
  listeners.forEach((listener) => listener());
}

function persist(next: FavoriteRecord[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    lastSaved = next;
    return true;
  } catch {
    return false;
  }
}

function commit(next: FavoriteRecord[]): boolean {
  const persisted = persist(next);
  publish(next);
  return persisted;
}

function withMissingNames(
  records: FavoriteRecord[], names: ReadonlyMap<string, string>,
): FavoriteRecord[] {
  return records.map((record) => {
    if (record.moduleName) return record;
    const name = names.get(record.moduleId);
    return name?.trim() ? { ...record, moduleName: name } : record;
  });
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const EMPTY: FavoriteRecord[] = [];

export const favoritesStore = {
  subscribe,
  getSnapshot,
  /** Whether memory changed, not whether localStorage accepted the write. */
  add(moduleId: string, moduleName?: string): boolean {
    const current = getSnapshot();
    if (current.some((f) => f.moduleId === moduleId)) return false;
    commit([favoriteRecord(moduleId, new Date().toISOString(), moduleName), ...current]);
    return true;
  },
  /** Whether memory changed, not whether localStorage accepted the write. */
  remove(moduleId: string): boolean {
    const current = getSnapshot();
    const next = current.filter((f) => f.moduleId !== moduleId);
    if (next.length === current.length) return false;
    commit(next);
    return true;
  },
  /** Legacy return value describes only the current in-memory state. */
  toggle(moduleId: string, moduleName?: string): boolean {
    return favoritesStore.toggleWithResult(moduleId, moduleName).active;
  },
  /** Use this result when feedback must distinguish a saved change from memory only. */
  toggleWithResult(moduleId: string, moduleName?: string): FavoriteToggleResult {
    const current = getSnapshot();
    const active = !current.some((f) => f.moduleId === moduleId);
    const next = active
      ? [favoriteRecord(moduleId, new Date().toISOString(), moduleName), ...current]
      : current.filter((f) => f.moduleId !== moduleId);
    return { active, persisted: commit(next) };
  },
  isFavorite(moduleId: string): boolean {
    return getSnapshot().some((f) => f.moduleId === moduleId);
  },
  clear(): void {
    commit([]);
  },
  /** Backfill only known names without persisting unrelated memory-only toggles. */
  rememberNames(names: ReadonlyMap<string, string>): boolean {
    const current = getSnapshot();
    const next = withMissingNames(current, names);
    if (next.every((record, i) => record === current[i])) return true;
    let saved: FavoriteRecord[];
    try {
      saved = readStorage(true);
    } catch {
      return false;
    }
    const named = withMissingNames(saved, names);
    if (named.some((record, i) => record !== saved[i]) && !persist(named)) return false;
    publish(next);
    return true;
  },
  exportBackup(): string {
    const current = getSnapshot();
    // Do not silently generate an empty backup if the initial read failed.
    if (!current.length && lastSaved === null) return serializeFavoriteBackup(readStorage(true));
    return serializeFavoriteBackup(current);
  },
  importBackup(text: string): FavoriteImportResult {
    const incoming = parseFavoriteBackup(text);
    const current = getSnapshot();
    let saved: FavoriteRecord[];
    try {
      // Merge against the latest saved copy, not a stale or unreadable snapshot.
      saved = readStorage(true);
    } catch {
      return { persisted: false };
    }
    const seen = new Set(saved.map((record) => record.moduleId));
    const knownSaved = new Set(lastSaved?.map((record) => record.moduleId));
    const next = [...saved];
    for (const record of current) {
      // Retain unsaved additions, but do not resurrect records removed in another tab.
      if (!seen.has(record.moduleId) && !knownSaved.has(record.moduleId)) {
        seen.add(record.moduleId);
        next.push(record);
      }
    }
    let added = 0;
    for (const record of incoming) {
      if (seen.has(record.moduleId)) continue;
      seen.add(record.moduleId);
      next.push(record);
      added++;
    }
    if (next.length !== saved.length) {
      // Validate the merged size too, so a successful import can still be backed up.
      serializeFavoriteBackup(next);
      if (!persist(next)) return { persisted: false };
      publish(next);
    }
    return { persisted: true, added, duplicates: incoming.length - added };
  },
};

/** React binding. Re-renders on every change, granular by component. */
export function useFavorites(): FavoriteRecord[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

export function useIsFavorite(moduleId: string | undefined): boolean {
  const favorites = useFavorites();
  if (!moduleId) return false;
  return favorites.some((f) => f.moduleId === moduleId);
}
