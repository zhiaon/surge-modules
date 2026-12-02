import type { SectionDelta } from '@/types';

/** The subset of a release record the UI needs, from either the list or detail payload. */
export interface ChangeLike {
  kind?: string;
  type?: string;
  /** one human sentence: publisher's commit message or an owner note */
  note?: string;
  sections?: Record<string, SectionDelta>;
  scripts?: Array<{
    name: string;
    url?: string;
    added?: number;
    removed?: number;
    samples?: Array<{ op: '+' | '-'; text: string }>;
  }>;
}

/**
 * Upstream section names stay as-is in the data; the UI renders them through
 * i18n with these Chinese source strings.
 *
 * Order matches the order a module file is actually read in, so "+2 rules"
 * comes before "+1 script" even when the diff object does not.
 */
export const SECTION_LABELS: Record<string, string> = {
  General: '通用',
  Rule: '规则',
  'URL Rewrite': 'URL 重写',
  'Map Local': '本地映射',
  Host: 'DNS 映射',
  'Header Rewrite': '请求头改写',
  'Body Rewrite': '响应体改写',
  Script: '脚本',
  MITM: 'MITM 主机',
  Panel: '面板',
};

const ORDER = Object.keys(SECTION_LABELS);

/** "1.2.0" and "v1.2.0" both render as "v1.2.0". */
export function versionLabel(version: string): string {
  if (!version) return '';
  return /^v/i.test(version) ? `v${version.slice(1)}` : `v${version}`;
}

export type ChangeKind =
  | 'added'
  | 'version-only'
  | 'meta-only'
  | 'script-updated'
  | 'content'
  | 'none';

/** What a release row should say, independent of how it is styled. */
export function changeKind(change: ChangeLike | null | undefined): ChangeKind {
  if (!change) return 'none';
  if (change.kind === 'added' || change.type === 'added') return 'added';
  if (change.kind === 'version-only') return 'version-only';
  if (change.kind === 'script-updated') return 'script-updated';
  if (parts(change).length === 0) {
    return change.kind === 'no-visible-change' ? 'meta-only' : 'none';
  }
  return 'content';
}

/** Non-empty section deltas in reading order. */
export function parts(change: ChangeLike | null | undefined): Array<{
  name: string;
  label: string;
  added: number;
  removed: number;
}> {
  const sections = change?.sections ?? {};
  return Object.entries(sections)
    .filter(([, d]) => d && (d.added > 0 || d.removed > 0))
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([name, d]) => ({
      name,
      label: SECTION_LABELS[name] ?? name,
      added: d.added,
      removed: d.removed,
    }));
}

function rank(name: string): number {
  const i = ORDER.indexOf(name);
  return i === -1 ? ORDER.length : i;
}

/** One-line summary used where chips would be too heavy (detail sheet rows). */
export function describeChange(
  change: ChangeLike | null | undefined,
  t: (key: string) => string,
): string {
  const kind = changeKind(change);
  if (kind === 'added') return t('首次收录');
  if (kind === 'version-only') return t('仅版本号变化');
  if (kind === 'meta-only') return t('仅说明信息变化');
  if (kind === 'script-updated') {
    const names = (change?.scripts ?? []).map((s) => s.name);
    return names.length > 0 ? `${t('脚本更新')}：${names.join('、')}` : t('脚本更新');
  }
  if (kind === 'none') return t('无差异记录');
  return parts(change)
    .map((p) => `${t(p.label)} +${p.added} −${p.removed}`)
    .join(' · ');
}
