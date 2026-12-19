#!/usr/bin/env python3
"""Category labels and classification for rule sets.

The rule set index has its own taxonomy (a rule set is not an app module), so
the categories live here and are attached at build time in build_rulesets.py.
Every rule set gets one of the ids below; unknown/leftover sets fall back to
`other`. Keep the ids and order in sync with src/lib/ruleset.ts.
"""
import re

CATEGORIES = [
    {'id': 'adblock', 'name': '广告拦截'},
    {'id': 'media', 'name': '流媒体'},
    {'id': 'social', 'name': '社交社区'},
    {'id': 'ai', 'name': 'AI 服务'},
    {'id': 'apple', 'name': 'Apple 服务'},
    {'id': 'game', 'name': '游戏平台'},
    {'id': 'crypto', 'name': '加密与支付'},
    {'id': 'direct', 'name': '国内与直连'},
    {'id': 'proxy', 'name': '代理与海外'},
    {'id': 'services', 'name': '服务与工具'},
    {'id': 'other', 'name': '其他'},
]
CATEGORY_IDS = {c['id'] for c in CATEGORIES}


def _has(text, *patterns):
    return any(re.search(p, text, re.I) for p in patterns)


def category_for(item, desc=None):
    """Return a category id for one state/rulesets.json item."""
    if desc is None:
        try:
            from ruleset_desc import note_for
            desc = note_for(item)
        except Exception:
            desc = item.get('desc') or ''
    text = ' '.join(str(item.get(k) or '') for k in ('id', 'name', 'file')) + ' ' + (desc or '')
    text = text.lower()

    if _has(text,
            r'生成式|人工智能|\bai\b|aigc|openai|chatgpt|claude|anthropic|gemini|\bxai\b|grok|cursor|deepseek|perplexity|copilot|大模型|智能体|模型|llm|flux|dify|hugging ?face|langchain|modelscope|replicate|stepfun|inflection|black forest|deepinfra|ppio|siliconflow|推理云|api 云|图像生成|视频生成|音乐生成|模型托管|模型社区|开源模型'):
        return 'ai'
    if _has(text, r'apple|icloud|appstore|app store|apns|testflight|siri|fitnessplus|苹果'):
        return 'apple'
    if _has(text,
            r'广告|拦截|追踪|隐私|过滤|adblock|adguard|antiad|adlite|easylist|easyprivacy|adaway|neohosts|annoyances|tracking|phishing|钓鱼|恶意|pcdn|去广告|ads_|reject|净化|adultraplus|adself|dns泄漏|dns leaks|遥测|数据采集|行为遥测'):
        return 'adblock'
    if _has(text, r'steam|epic games|\bepic\b|blizzard|暴雪|nintendo|任天堂|xbox|playstation|育碧|ubisoft|\bubi\b|taptap|tap tap|游戏|game'):
        return 'game'
    if _has(text, r'geoloc|地区检测|节点检测'):
        return 'services'
    if _has(text,
            r'netflix|youtube|disney|hbo|hulu|prime[_ ]?video|paramount|bilibili|哔哩|iqiyi|爱奇艺|youku|优酷|douyin|抖音|tiktok|douyu|斗鱼|huya|虎牙|twitch|acfun|abema|all4|discovery|encoretvb|globalmedia|hmtmedia|kktv|mytvsuper|niconico|nivodtv|olevod|ppvideo|viutv|5itv|deezer|joox|kkbox|网易云|netease ?music|qobuz|soundcloud|spotify|tidal|ximalaya|喜马拉雅|emby|视频|影视|影院|电视台|电视|直播|音乐|流媒体|动漫|stream|影音|动画站|google tv|friday'):
        return 'media'
    if _has(text, r'微信|wechat|weibo|微博|贴吧|知乎|zhihu|小红书|redbook|facebook|instagram|twitter|reddit|discord|telegram|whatsapp|quora|豆瓣|douban|酷安|coolapk'):
        return 'social'
    if _has(text, r'crypto|加密|区块链|钱包|tronlink|trust wallet|binance|bybit|okx|coinbase|paypal|alipay|支付宝|银行|金融|支付'):
        return 'crypto'
    if _has(text, r'dns直连|dns 直连|dns代理|dns 代理'):
        return 'direct' if '直连' in text else 'proxy'
    if _has(text, r'tld-not-cn|非中国 tld|非中国tld'):
        return 'proxy'
    if _has(text,
            r'直连|direct|国内|中国|大陆|china|cncidr|\bcn\b|geoip|domestic|\blan\b|局域网|私有|private|\bcdn\b|下载|download|filter_region'):
        return 'direct'
    if _has(text, r'代理|proxy|gfw|被墙|非中国|海外|global|oversea|tld-not-cn|reroute|修复分流|unbreak|区域路由|路由规则'):
        return 'proxy'
    if _has(text,
            r'工具|检测|测速|speedtest|\bdns\b|docker|github|gitlab|heroku|vercel|cloudflare|oracle|google|microsoft|amazon|aws|onedrive|dropbox|pikpak|quark|baidu|alibaba|tencent|netease|百度|阿里|腾讯|网易|微软|谷歌|亚马逊|云|网盘|维基|wikimedia|notion|yandex|z-library|电子书|输入法|sogou|mozilla|firefox|地图|高德|amap|\bgit\b|talkatone|网络电话|spark|邮件|appgallery|应用市场|nytimes|纽约时报|新闻|资讯'):
        return 'services'
    return 'other'
