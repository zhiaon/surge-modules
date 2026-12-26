/**
 * Single source of truth for anything that identifies the platform.
 *
 * Empty string = "not configured". Components must degrade gracefully
 * (render the element as plain text, or omit the link) instead of inventing
 * a placeholder URL.
 */

export interface NavItem {
  label: string;
  /** Optional shorter label for the footer navigation. */
  footerLabel?: string;
  to: string;
  /** show in the mobile bottom tab bar */
  primary?: boolean;
  /**
   * Show in the mobile drawer menu. Defaults to true — set false for entries
   * that are redundant on a phone (e.g. 分类, which the discover page already
   * exposes as a filter rail). The desktop nav reads the same list, so this
   * flag keeps the two from drifting apart.
   */
  inMenu?: boolean;
}

export interface CustomAdConfig {
  /** Optional eyebrow shown above the title (e.g. 站长推荐). */
  label?: string;
  title: string;
  description?: string;
  href: string;
  imageUrl?: string;
  cta?: string;
}

/** Site-owner app recommendation shown in the home popup and footer. */
export interface AppPromoConfig {
  id: string;
  /** Proper app name — same in every language. */
  name: string;
  tagline: string;
  description: string;
  appStoreUrl: string;
  telegramUrl: string;
  iconUrl: string;
  screenshots: Array<{ src: string; alt: string }>;
}

export interface SiteConfig {
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  keywords: string[];
  locale: string;
  logo: {
    /** path under /public */
    src: string;
    alt: string;
  };
  /** empty until the repository is actually public */
  githubUrl: string;
  issuesUrl: string;
  /** Support page (爱发电). Empty hides the button entirely. */
  donateUrl: string;
  /**
   * Advertising. `null` means "no ads": every ad slot renders nothing, and no
   * third-party script is ever requested. Fill in provider + id to turn them on.
   *
   *   ads: { provider: 'adsense', id: 'ca-pub-0000000000000000', slot: '1234567890',
   *          placements: ['list', 'footer'] }
   *
   * For a direct sponsor (`provider: 'custom'`) fill `custom` with its title,
   * link, optional description/image/CTA. Custom slots never load a third-party
   * ad script; they render a normal marked link.
   */
  ads: {
    provider: 'adsense' | 'carbon' | 'custom';
    id: string;
    slot?: string;
    placements: Array<'home' | 'list' | 'content' | 'footer'>;
    custom?: CustomAdConfig;
  } | null;
  footer: {
    tagline: string;
    /** Affiliation disclaimer. Copyright notices live in the two fields below
        so the same fact is never stated twice. */
    disclaimer: string;
    /** Who owns the module content — the upstream authors, not this site. */
    contentLicense: string;
  };
  seo: {
    titleTemplate: string;
    ogImage: string;
  };
  defaultTheme: 'dark' | 'light' | 'system';
  nav: NavItem[];
  /** shown in the "更新日志" page header */
  version: string;
  /** true only when the services are backed by fixtures instead of the API */
  usesSampleData: boolean;
}

export const siteConfig: SiteConfig = {
  name: 'Surge Modules',
  shortName: 'Modules',
  tagline: '让 Surge 模块发现更简单。',
  description:
    '一个独立的 Surge 模块索引平台：浏览、搜索、收藏与分发模块，查看版本记录与更新说明。',
  keywords: ['Surge', 'Surge 模块', 'sgmodule', '模块索引', '网络工具', '代理规则'],
  locale: 'zh-CN',
  logo: {
    src: '/favicon.svg',
    alt: 'Surge Modules',
  },
  githubUrl: '',
  issuesUrl: 'https://github.com/zhiaon/surge-modules/issues',
  // 追踪参数（utm_*）去掉了：页面里只保留干净的主页地址。
  donateUrl: 'https://afdian.com/a/Son_777',
  // 首页首屏推荐位（Hero 按钮下方）：站内直投赞助商，不走广告联盟。
  // 想换赞助商只改这里的 title / description / href / cta；想暂时关闭广告
  // 把 ads 改回 null 或清空 placements。
  ads: {
    provider: 'custom',
    id: 'sponsor-slot',
    placements: ['home'],
    custom: {
      label: '站长推荐用的机场',
      title: '吹雪云 · 网络加速服务',
      description: '点击注册，查看套餐与线路说明。',
      href: 'https://xn--9kqs1lo79d.com/#/register?code=CDFolnoJ',
      cta: '立即注册',
    },
  },
  footer: {
    tagline: '独立维护的 Surge 模块索引，非 Surge 官方产品。',
    // 三段式：关系澄清 → 模块内容归属 → 使用提示。用分号连成两句，
    // 比原来一句到底的长句好读。
    disclaimer:
      '本站与 Surge 官方无隶属关系；模块由各作者独立提供与维护，本站仅做索引与格式规范化，不对模块内容主张权利。使用前请自行确认模块内容与来源。',
    contentLicense: '模块内容版权归原作者所有',
  },
  seo: {
    titleTemplate: '%s · Surge Modules',
    ogImage: 'https://son.zhiaon.top/og-cover.png',
  },
  // Dark is the product default: a first-time visitor on a light-mode device
  // still lands on the dark UI. All three modes exist ('system' included) and
  // an explicit choice always wins and persists.
  // Must match the pre-paint script in index.html, or the first frame flashes.
  defaultTheme: 'dark',
  version: '2.0.0',
  nav: [
    { label: '首页', to: '/', primary: true },
    { label: '发现模块', footerLabel: '模块', to: '/discover', primary: true },
    { label: '分类', to: '/discover#categories', inMenu: false },
    { label: '合集', to: '/collection', primary: true },
    { label: '规则集', to: '/rules', primary: true },
    { label: '更新日志', to: '/updates', primary: true },
  ],
  usesSampleData: false,
};

export const disPromo: AppPromoConfig = {
  id: 'dis',
  name: 'Dis 看帖',
  tagline: 'NodeSeek 第三方客户端',
  description:
    '将 NodeSeek、V2EX、Linux.do 等 8 个社区整合到一个 App，随时浏览新帖、追更和消息。',
  appStoreUrl: 'https://apps.apple.com/cn/app/id6821816100',
  telegramUrl: 'https://t.me/disqun',
  iconUrl: '/promo/dis-app.png',
  screenshots: [
    { src: '/promo/dis-ui-1.webp', alt: '全部论坛新帖按时间汇成一列' },
    { src: '/promo/dis-ui-2.webp', alt: '列表、图文与大图样式随心切换' },
    { src: '/promo/dis-ui-3.webp', alt: '原生排版查看帖子，代码块与引用清晰' },
    { src: '/promo/dis-ui-4.webp', alt: '精致深色主题，夜间阅读更护眼' },
    { src: '/promo/dis-ui-6.webp', alt: '提醒、私信与订阅跨论坛集中查看' },
  ],
};

/** Links that are allowed to render as anchors — everything else is text. */
export const hasLink = (value: string | undefined): value is string =>
  typeof value === 'string' && value.trim().length > 0;
