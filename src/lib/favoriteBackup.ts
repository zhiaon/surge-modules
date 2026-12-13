import type { FavoriteRecord } from '@/stores/favorites';

const FORMAT = 'surge-modules:favorites';
const VERSION = 1;
export const MAX_FAVORITE_BACKUP_BYTES = 2 * 1024 * 1024;
export const MAX_FAVORITE_BACKUP_RECORDS = 10_000;

export type FavoriteBackupErrorCode = 'too-large' | 'invalid' | 'unsupported-version';

export class FavoriteBackupError extends Error {
  constructor(readonly code: FavoriteBackupErrorCode) {
    super(code);
    this.name = 'FavoriteBackupError';
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.length <= limit && value.trim().length > 0;
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(value)) return false;
  const midnight = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(Date.parse(value)) && Number.isFinite(midnight.getTime())
    && midnight.toISOString().slice(0, 10) === value.slice(0, 10) && value.slice(11, 13) !== '24';
}

function validateRecords(value: unknown): FavoriteRecord[] {
  if (!Array.isArray(value)) throw new FavoriteBackupError('invalid');
  if (value.length > MAX_FAVORITE_BACKUP_RECORDS) throw new FavoriteBackupError('too-large');
  return value.map((rec: unknown): FavoriteRecord => {
    if (!isObject(rec) || !isText(rec.moduleId, 256) || !isTimestamp(rec.addedAt)
      || (rec.moduleName !== undefined && !isText(rec.moduleName, 512))) {
      throw new FavoriteBackupError('invalid');
    }
    const { moduleId, addedAt, moduleName } = rec;
    return typeof moduleName === 'string' ? { moduleId, addedAt, moduleName } : { moduleId, addedAt };
  });
}

function checkSize(text: string): void {
  if (text.length > MAX_FAVORITE_BACKUP_BYTES
    || new TextEncoder().encode(text).byteLength > MAX_FAVORITE_BACKUP_BYTES) {
    throw new FavoriteBackupError('too-large');
  }
}

export function parseFavoriteBackup(text: string): FavoriteRecord[] {
  checkSize(text);
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new FavoriteBackupError('invalid');
  }
  if (!isObject(data) || data.format !== FORMAT || !Number.isInteger(data.version)) {
    throw new FavoriteBackupError('invalid');
  }
  if (data.version !== VERSION) throw new FavoriteBackupError('unsupported-version');
  return validateRecords(data.favorites);
}

export function serializeFavoriteBackup(records: readonly FavoriteRecord[]): string {
  const favorites = validateRecords(records);
  const text = JSON.stringify({ format: FORMAT, version: VERSION, favorites });
  checkSize(text);
  return text;
}

export async function readFavoriteBackup(file: File): Promise<string> {
  if (file.size > MAX_FAVORITE_BACKUP_BYTES) throw new FavoriteBackupError('too-large');
  return file.text();
}

/** Called synchronously from the download button to keep Safari's user activation. */
export function downloadFavoriteBackup(text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  if ('download' in HTMLAnchorElement.prototype) {
    link.download = `surge-favorites-${new Date().toISOString().slice(0, 10)}.json`;
  } else {
    link.target = '_blank';
    link.rel = 'noopener';
  }
  link.hidden = true;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    // Mobile Safari can open the Blob after click() returns.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
