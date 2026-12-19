/** Shared domain types. Nothing here may be redefined inside pages. */

export type ThemeMode = 'dark' | 'light' | 'system';

export type ResolvedTheme = 'dark' | 'light';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  /** key into the icon registry (src/lib/icons.ts) */
  icon?: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface Module {
  id: string;
  slug: string;
  name: string;
  description: string;
  author: string;
  categoryId: string;
  tags: string[];
  version: string;
  updatedAt: string;
  rawUrl: string;
  repositoryUrl?: string;
  isFeatured: boolean;
  isPublished: boolean;
}

export interface SectionDelta {
  added: number;
  removed: number;
}

/** What one release changed, computed from the module file itself. */
export interface ReleaseChange {
  version: string;
  fromVersion?: string;
  /** content | version-only | no-visible-change | added (first listing) */
  kind?: string;
  type?: string;
  added: number;
  removed: number;
  /** upstream section name -> line delta, e.g. { Rule: { added: 2, removed: 0 } } */
  sections: Record<string, SectionDelta>;
  /** referenced scripts whose bytes changed (module file stayed the same) */
  scripts?: Array<{
    name: string;
    url: string;
    added?: number;
    removed?: number;
    /** a few changed lines, old -> new */
    samples?: Array<{ op: '+' | '-'; text: string }>;
  }>;
}

export interface ModuleVersion {
  id: string;
  moduleId: string;
  version: string;
  changelog: string;
  releasedAt: string;
  /** release diff, present for versions recorded after the changelog feature */
  kind?: string;
  type?: string;
  fromVersion?: string;
  added?: number;
  removed?: number;
  sections?: Record<string, SectionDelta>;
  /** one human sentence: publisher's commit message or an owner note */
  note?: string;
  scripts?: Array<{
    name: string;
    url: string;
    added?: number;
    removed?: number;
    samples?: Array<{ op: '+' | '-'; text: string }>;
  }>;
}

/** A module joined with the display data its card / detail view needs. */
export interface ModuleWithMeta extends Module {
  category: Category;
  latestVersion?: ModuleVersion;
  /** stable identity of where the record came from */
  source: 'api' | 'sample' | 'github';
  /**
   * Script health, checked at build time: 'broken' means at least one
   * script-path the module references no longer resolves upstream.
   */
  health?: 'ok' | 'broken' | 'unknown';
  /** for broken modules: why the referenced script cannot be loaded */
  healthReason?: 'file-removed' | 'repo-removed' | 'external-host' | 'relative-path' | 'mixed' | null;
  /** pinyin index for search */
  py?: { full: string; initials: string } | null;
  /** how many other modules share this title */
  dupe?: number;
  /** true when the module file declares a [Panel] section */
  hasPanel?: boolean;
  /** what the latest release changed (from the build-time diff) */
  lastChange?: ReleaseChange | null;
}

export interface ModuleStats {
  modules: number;
  categories: number;
  authors: number;
  versions: number;
  lastUpdatedAt: string | null;
}

/**
 * The landing page's whole payload, shipped as /data/home.json.
 *
 * The home page only needs three counters, five update rows and six cards, but
 * it used to read them out of the full catalogue — ~125 KB gzipped for what is
 * a couple of kilobytes of actual content.
 */
export interface RuleSetStats {
  count: number;
  sources: number;
}

export interface HomePayload {
  stats: ModuleStats;
  /** synced rule sets (state/rulesets.json) — shown as a home stat card */
  rulesets: RuleSetStats;
  /** newest 5, for the update rows */
  recent: ModuleWithMeta[];
  /** newest 6, for the library rail */
  preview: ModuleWithMeta[];
  total: number;
}

/** Where a rule set comes from. */
export interface RuleSetSource {
  id: string;
  name: string;
  url: string;
  count: number;
}

export interface RuleSetItem {
  id: string;
  name: string;
  source: string;
  /** `domainset` is referenced with DOMAIN-SET; everything else with RULE-SET. */
  kind: 'domainset' | 'non_ip' | 'ip' | 'ruleset';
  url: string;
  count: number;
  updatedAt: string | null;
  file: string;
  /** Chinese one-liner saying what the set is for (scripts/ruleset_desc.py). */
  desc?: string;
  /** Category id assigned at build time (scripts/ruleset_category.py). */
  category?: string;
}

export interface RuleSetsPayload {
  generatedAt: string | null;
  sources: RuleSetSource[];
  items: RuleSetItem[];
}

/** One rule set touched by a sync batch, as stored in ruleset-history.json. */
export interface RuleSetUpdateRow {
  id: string;
  name: string | null;
  source: string;
  file?: string | null;
  count?: number;
  /** Previous line count, only present on updated rows. */
  old_count?: number;
}

/** One sync batch: changes that landed together at `at`. */
export interface RuleSetUpdateEvent {
  at: string;
  added: RuleSetUpdateRow[];
  updated: RuleSetUpdateRow[];
  removed: RuleSetUpdateRow[];
}

export interface RuleSetUpdatesPayload {
  events: RuleSetUpdateEvent[];
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
  pinned: boolean;
}

export type ModuleSort = 'recommended' | 'updated' | 'name' | 'added';

export interface ModuleQuery {
  search?: string;
  categorySlug?: string;
  tag?: string;
  /** only modules that declare a [Panel] section */
  panelOnly?: boolean;
  featuredOnly?: boolean;
  sort?: ModuleSort;
  limit?: number;
}

/** Result envelope — mirrors what the future Worker API will return. */
export interface ListResult<T> {
  items: T[];
  total: number;
}

export interface AnalyticsEvent {
  name:
    | 'page_view'
    | 'module_view'
    | 'install_click'
    | 'copy_click'
    | 'search'
    | 'favorite_add'
    | 'favorite_remove';
  payload?: Record<string, string | number | boolean | undefined>;
  at: number;
}
