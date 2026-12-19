import type { RuleSetItem } from '@/types';

export const RULESET_SOURCE_LABEL: Record<string, string> = {
  matrix: 'Matrix-io',
  loyalsoldier: 'Loyalsoldier',
  sukka: 'Sukka',
  aegis: 'Aegis',
  vpsdance: 'VPSDance AI',
  tickmao: 'tickmao',
  repcz: 'Repcz',
  hotkids: 'HotKids',
  geekdada: 'geekdada',
  nyora: 'Vaerios Nyora',
  deezertidal: 'deezertidal',
  servant9527: 'Servant9527',
  stobhk: 'stobhk',
  kefat: 'Kefat',
  wenjuanduan: 'WenJunDuan',
  masamisuki: 'Masamisuki',
};

/** Rule set categories, same ids/order as scripts/ruleset_category.py. */
export const RULESET_CATEGORIES = [
  { id: 'adblock', name: '广告拦截' },
  { id: 'media', name: '流媒体' },
  { id: 'social', name: '社交社区' },
  { id: 'ai', name: 'AI 服务' },
  { id: 'apple', name: 'Apple 服务' },
  { id: 'game', name: '游戏平台' },
  { id: 'crypto', name: '加密与支付' },
  { id: 'direct', name: '国内与直连' },
  { id: 'proxy', name: '代理与海外' },
  { id: 'services', name: '服务与工具' },
  { id: 'other', name: '其他' },
] as const;

export const RULESET_CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  RULESET_CATEGORIES.map((category) => [category.id, category.name]),
);

export const RULESET_KIND_LABEL: Record<RuleSetItem['kind'], string> = {
  domainset: 'DOMAIN-SET',
  non_ip: 'RULE-SET',
  ip: 'RULE-SET',
  ruleset: 'RULE-SET',
};

/** The line a Surge config needs in [Rule] to use this set. */
export function rulesetStatement(item: RuleSetItem): string {
  return `${RULESET_KIND_LABEL[item.kind]},${item.url},策略组`;
}

/** Favourites share the module store; rule set keys carry a namespace prefix. */
export const RULESET_FAVORITE_PREFIX = 'ruleset:';

export function rulesetFavoriteId(itemId: string): string {
  return `${RULESET_FAVORITE_PREFIX}${itemId}`;
}

export function isRulesetFavoriteId(id: string): boolean {
  return id.startsWith(RULESET_FAVORITE_PREFIX);
}
