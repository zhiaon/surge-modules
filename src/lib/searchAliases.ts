import { tokenize } from './format';

/**
 * Chinese nicknames people actually type → the English words that appear in
 * module names and descriptions. Searching 「网飞」 should reach Netflix modules
 * even when no description says 网飞.
 *
 * Keys are matched as substrings of a token (「网飞会员」 still picks up
 * netflix), so keep keys at least 2 characters long.
 */
export const SEARCH_ALIASES: Record<string, string[]> = {
  '网飞': ['netflix'],
  '奈飞': ['netflix'],
  '油管': ['youtube'],
  '推特': ['twitter'],
  '电报': ['telegram'],
  '纸飞机': ['telegram'],
  '脸书': ['facebook'],
  '谷歌': ['google'],
  '迪士尼': ['disney'],
  '苹果': ['apple'],
  '微软': ['microsoft'],
  '亚马逊': ['amazon'],
  '抖音': ['douyin'],
  '哔哩哔哩': ['bilibili'],
  'b站': ['bilibili'],
  '优酷': ['youku'],
  '爱奇艺': ['iqiyi'],
  '小红书': ['xiaohongshu'],
  '微信': ['wechat'],
  '支付宝': ['alipay'],
  '淘宝': ['taobao'],
  '百度': ['baidu'],
  '高德': ['amap'],
  '豆瓣': ['douban'],
  '网易云': ['netease'],
  '知乎': ['zhihu'],
  '京东': ['jd'],
  '微博': ['weibo'],
  '腾讯': ['tencent'],
  '网易': ['netease'],
  '小米': ['xiaomi'],
  '华为': ['huawei'],
  '任天堂': ['nintendo'],
  '暴雪': ['blizzard'],
  '我的世界': ['minecraft'],
  '今日头条': ['toutiao'],
  '芒果': ['mgtv'],
  '大模型': ['ai'],
  '人工智能': ['ai'],
};

/** Expand one token with any alias it contains (「网飞」 → 网飞 + netflix). */
export function expandSearchToken(token: string): string[] {
  const out = [token];
  const lower = token.toLowerCase();
  for (const [key, aliases] of Object.entries(SEARCH_ALIASES)) {
    if (lower === key || lower.includes(key)) {
      for (const alias of aliases) if (!out.includes(alias)) out.push(alias);
    }
  }
  return out;
}

export function expandSearchTokens(tokens: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    for (const term of expandSearchToken(token)) {
      if (seen.has(term)) continue;
      seen.add(term);
      out.push(term);
    }
  }
  return out;
}

/** tokenize() + Chinese alias expansion — what every module search should use. */
export function searchTokens(query: string): string[] {
  return expandSearchTokens(tokenize(query));
}
