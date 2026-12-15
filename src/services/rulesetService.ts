import type { RuleSetsPayload } from '@/types';
import { api } from './apiClient';

/** Rule sets synced at build time from the three upstream repositories. */
export const rulesetService = {
  getRuleSets(): Promise<RuleSetsPayload> {
    return api.getRuleSets();
  },
};
