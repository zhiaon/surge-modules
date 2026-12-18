const HOUR = 60 * 60 * 1000;
const CLOCK_SKEW = 5 * 60 * 1000;
export const SCAN_MAX_AGE = 3 * HOUR;
export const LINK_MAX_AGE = 36 * HOUR;

interface ScanSuccess {
  completedAt: string;
  added: number;
  updated: number;
  removed: number;
}

interface UpstreamScan {
  attemptedAt: string;
  hadErrors: boolean;
  lastSuccess: ScanSuccess | null;
}

interface RuleSetScanSuccess extends ScanSuccess {
  total: number;
  sources: number;
}

interface RuleSetScan {
  attemptedAt: string;
  hadErrors: boolean;
  lastSuccess: RuleSetScanSuccess | null;
}

interface ScriptLinkCheck {
  completedAt: string;
  checked: number;
  missing: number;
  inconclusive: number;
  relativeRefs: number;
  missingFiles: number;
  /** Dead scripts in modules already hidden from the site; absent in older snapshots. */
  hiddenMissing: number;
}

export interface UpdateStatus {
  upstream: UpstreamScan | null;
  rulesets: RuleSetScan | null;
  links: ScriptLinkCheck | null;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function timestamp(value: unknown, now: number): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && ms <= now + CLOCK_SKEW &&
    new Date(ms).toISOString() === value.replace('Z', '.000Z') ? value : null;
}

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function parseScan(value: unknown, now: number): UpstreamScan | null {
  const { attemptedAt: rawAttempt, hadErrors, lastSuccess: rawSuccess } = record(value);
  const attemptedAt = timestamp(rawAttempt, now);
  if (!attemptedAt || typeof hadErrors !== 'boolean') return null;
  const success = record(rawSuccess);
  const completedAt = timestamp(success.completedAt, now);
  const added = count(success.added);
  const updated = count(success.updated);
  const removed = count(success.removed);
  const lastSuccess = completedAt && completedAt <= attemptedAt && added !== null &&
    updated !== null && removed !== null ? { completedAt, added, updated, removed } : null;
  if (!hadErrors && lastSuccess?.completedAt !== attemptedAt) return null;
  return { attemptedAt, hadErrors, lastSuccess };
}

function parseRuleSets(value: unknown, now: number): RuleSetScan | null {
  if (!value || typeof value !== 'object') return null;
  const { attemptedAt: rawAttempt, hadErrors, lastSuccess: rawSuccess } = record(value);
  const attemptedAt = timestamp(rawAttempt, now);
  if (!attemptedAt || typeof hadErrors !== 'boolean') return null;
  let lastSuccess: RuleSetScanSuccess | null = null;
  const success = record(rawSuccess);
  const completedAt = timestamp(success.completedAt, now);
  const added = count(success.added);
  const updated = count(success.updated);
  const removed = count(success.removed);
  const total = count(success.total);
  const sources = count(success.sources);
  if (completedAt && completedAt <= attemptedAt && added !== null && updated !== null &&
    removed !== null && total !== null && sources !== null) {
    lastSuccess = { completedAt, added, updated, removed, total, sources };
  }
  if (!hadErrors && lastSuccess?.completedAt !== attemptedAt) return null;
  return { attemptedAt, hadErrors, lastSuccess };
}

function parseLinks(value: unknown, now: number): ScriptLinkCheck | null {
  const links = record(value);
  const completedAt = timestamp(links.completedAt, now);
  const checked = count(links.checked);
  const missing = count(links.missing);
  const inconclusive = count(links.inconclusive);
  const relativeRefs = count(links.relativeRefs);
  const missingFiles = count(links.missingFiles);
  const hiddenMissing = links.hiddenMissing === undefined ? 0 : count(links.hiddenMissing);
  if (!completedAt || checked === null || missing === null || inconclusive === null ||
    relativeRefs === null || missingFiles === null || hiddenMissing === null ||
    missing + inconclusive > checked) return null;
  return { completedAt, checked, missing, inconclusive, relativeRefs, missingFiles, hiddenMissing };
}

export function parseUpdateStatus(value: unknown, now = Date.now()): UpdateStatus {
  const payload = record(value);
  if (payload.schemaVersion !== 1) return { upstream: null, rulesets: null, links: null };
  return {
    upstream: parseScan(payload.upstream, now),
    rulesets: parseRuleSets(payload.rulesets, now),
    links: parseLinks(payload.links, now),
  };
}

export function isStatusStale(at: string, maxAge: number, now: number): boolean {
  return now - Date.parse(at) >= maxAge;
}

export async function loadUpdateStatus(): Promise<UpdateStatus> {
  // Optional asset: older deployments may serve a 404 or the SPA's HTML for it.
  const response = await fetch('/data/status.json', { cache: 'no-cache' });
  if (response.status === 404 || (response.ok && response.headers.get('content-type')?.includes('text/html'))) {
    return { upstream: null, rulesets: null, links: null };
  }
  if (!response.ok) throw new Error('Status snapshot unavailable');
  return parseUpdateStatus(await response.json());
}
