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
};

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
