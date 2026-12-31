"""Chinese one-line notes for every rule set, keyed by the item ids that
scripts/sync_rulesets.py produces.

The build step (scripts/build_rulesets.py) attaches `desc` from here so each
card can say what a rule set is for, not just its name. A missing key falls
back to a placeholder line; scripts/check_ruleset_desc.py lists those.

Keep the notes short and concrete — name what the set covers ("高德地图",
"Netflix") instead of tacking "域名" onto every line.
"""

# ---------------------------------------------------------------- Matrix-io
# id: matrix:<file>
_MATRIX = {
    '5iTV.list': '5iTV 网络电视',
    'ABC.list': '美国 ABC 电视台',
    'AMAP.list': '高德地图',
    'Abema.list': 'AbemaTV（日本流媒体）',
    'AcFun.list': 'AcFun 弹幕视频',
    'AdBlock.list': '广告拦截',
    'Advertising.list': '广告与追踪（大列表）',
    'Akamai.list': 'Akamai CDN',
    'AliPay.list': '支付宝',
    'Alibaba.list': '阿里巴巴 / 阿里云',
    'All4.list': '英国 Channel 4 流媒体（All 4）',
    'Amazon.list': '亚马逊',
    'Android.list': 'Android 与谷歌移动服务',
    'AppStore.list': 'App Store',
    'Apple.list': '苹果服务',
    'AppleTV.list': 'Apple TV+',
    'Baidu.list': '百度',
    'BiliBili.list': '哔哩哔哩（B站）',
    'Blizzard.list': '暴雪游戏',
    'ByteDance.list': '字节跳动（抖音、今日头条等）',
    'ChinaASN.list': '中国大陆运营商 ASN',
    'ChinaBGP.list': '中国大陆 BGP 前缀',
    'ChinaIP.list': '中国大陆 IP 段',
    'ChinaIPv4.list': '中国大陆 IPv4 段',
    'ChinaIPv6.list': '中国大陆 IPv6 段',
    'ChinaMedia.list': '国内流媒体平台',
    'Claude.list': 'Anthropic Claude',
    'Coolapk.list': '酷安',
    'DIRECT.list': '直连名单',
    'Deezer.list': 'Deezer 音乐',
    'Discord.list': 'Discord',
    'Discovery.list': 'Discovery 探索频道',
    'Disney.list': 'Disney+（迪士尼）',
    'Docker.list': 'Docker Hub / Registry',
    'DouBan.list': '豆瓣',
    'DouYin.list': '抖音',
    'DouYu.list': '斗鱼直播',
    'Dropbox.list': 'Dropbox',
    'EncoreTVB.list': 'TVB Encore 流媒体',
    'Facebook.list': 'Facebook、Instagram（脸书）',
    'GEOIPCN.list': '中国大陆 GeoIP（GEOIP,CN）',
    'Gemini.list': 'Google Gemini',
    'GitHub.list': 'GitHub',
    'GitLab.list': 'GitLab',
    'Global.list': '海外常用服务名单',
    'GlobalMedia.list': '海外流媒体',
    'Google.list': 'Google 服务（谷歌）',
    'GoogleCN.list': '谷歌中国（google.cn 等）',
    'HBO.list': 'HBO',
    'HBOAsia.list': 'HBO Asia',
    'HMTMedia.list': '港台流媒体',
    'Heroku.list': 'Heroku',
    'HuYa.list': '虎牙直播',
    'Hulu.list': 'Hulu',
    'HuluJP.list': 'Hulu 日本站',
    'IQiYi.list': '爱奇艺',
    'JOOX.list': 'JOOX 音乐',
    'KKBOX.list': 'KKBOX 音乐',
    'KKTV.list': 'KKTV 流媒体',
    'LAN.list': '局域网地址',
    'Microsoft.list': '微软服务',
    'Mozilla.list': 'Mozilla / Firefox',
    'MyTVSuper.list': 'myTV SUPER（香港）',
    'NetEase.list': '网易',
    'NetEaseMusic.list': '网易云音乐',
    'Netflix.list': 'Netflix（网飞）',
    'Niconico.list': 'niconico（日本视频站）',
    'NivodTV.list': 'NivodTV 流媒体',
    'Notion.list': 'Notion',
    'Olevod.list': '欧乐影院',
    'OneDrive.list': 'OneDrive',
    'OpenAI.list': 'OpenAI / ChatGPT',
    'Oracle.list': 'Oracle 云服务',
    'PPVideo.list': 'PP视频',
    'PROXY.list': '代理名单',
    'PayPal.list': 'PayPal',
    'PikPak.list': 'PikPak 网盘',
    'PornHub.list': 'Pornhub 成人站',
    'PrimeVideo.list': 'Amazon Prime Video',
    'Qobuz.list': 'Qobuz 音乐',
    'Quark.list': '夸克网盘 / 浏览器',
    'Quora.list': 'Quora',
    'REJECT.list': '广告拦截（大列表）',
    'RedBook.list': '小红书',
    'SoundCloud.list': 'SoundCloud 音乐',
    'Speedtest.list': '测速站点',
    'Spotify.list': 'Spotify',
    'Steam.list': 'Steam',
    'SteamCN.list': '蒸汽平台（Steam 中国）',
    'TIDAL.list': 'TIDAL 音乐',
    'TapTap.list': 'TapTap 游戏社区',
    'Telegram.list': 'Telegram（电报）',
    'Tencent.list': '腾讯',
    'TeraBox.list': 'TeraBox 网盘',
    'TikTok.list': 'TikTok',
    'Twitch.list': 'Twitch',
    'Twitter.list': 'Twitter / X（推特）',
    'Unbreak.list': '修复分流误判的补充',
    'Vercel.list': 'Vercel',
    'ViuTV.list': 'ViuTV（香港）',
    'WeChat.list': '微信',
    'WeiBo.list': '微博',
    'WhatsApp.list': 'WhatsApp',
    'Wikimedia.list': '维基百科 / Wikimedia',
    'Ximalaya.list': '喜马拉雅',
    'Yandex.list': 'Yandex',
    'YouTube.list': 'YouTube（油管）',
    'Youku.list': '优酷',
    'Z-Library.list': 'Z-Library 电子书站',
    'iCloud.list': 'iCloud',
}

# ------------------------------------------------------------ Loyalsoldier
# Same 12 sets published twice: DOMAIN-SET (root *.txt) and RULE-SET (ruleset/*.txt).
_LOYAL = {
    'apple': '苹果大陆直连',
    'cncidr': '中国大陆 IP 段',
    'direct': '直连名单',
    'gfw': 'GFWList 被墙名单',
    'google': 'Google 直连',
    'greatfire': 'GreatFire 被墙名单',
    'icloud': 'iCloud',
    'private': '私有 / 局域网',
    'proxy': '代理名单',
    'reject': '广告拦截',
    'telegramcidr': 'Telegram IP 段',
    'tld-not-cn': '非中国 TLD',
}
_LOYAL_SUFFIX = {
    'domainset': '（DOMAIN-SET 版，同 RULE-SET）',
    'ruleset': '（RULE-SET 版，同 DOMAIN-SET）',
}

# -------------------------------------------------------------------- Sukka
# id: sukka:<kind>:<file>; key below is "<kind>:<file>"
_SUKKA = {
    # domainset
    'domainset:apple_cdn.conf': '苹果 CDN（适合直连）',
    'domainset:cdn.conf': '常见 CDN（适合直连）',
    'domainset:download.conf': '网盘、大文件下载站',
    'domainset:game-download.conf': '游戏下载平台',
    'domainset:icloud_private_relay.conf': 'iCloud 专用代理',
    'domainset:reject.conf': '广告与追踪（基础库，命中拦截）',
    'domainset:reject_extra.conf': '广告与追踪（扩展库，命中拦截）',
    'domainset:reject_phishing.conf': '钓鱼网站（命中拦截）',
    'domainset:speedtest.conf': '测速站点（适合直连）',
    # non_ip
    'non_ip:ai.conf': '生成式 AI 服务',
    'non_ip:apple_cn.conf': '苹果中国区',
    'non_ip:apple_intelligence.conf': 'Apple Intelligence',
    'non_ip:apple_services.conf': '苹果服务',
    'non_ip:cdn.conf': '常见 CDN',
    'non_ip:cloudmounter.conf': 'CloudMounter / RaiDrive 网盘挂载工具',
    'non_ip:direct.conf': '直连规则（含 IP）',
    'non_ip:domestic.conf': '国内网站',
    'non_ip:domestic_cdn.conf': '国内 CDN',
    'non_ip:download.conf': '网盘、大文件下载站 IP',
    'non_ip:gitlab.conf': 'GitLab',
    'non_ip:global.conf': '海外常见服务',
    'non_ip:lan.conf': '局域网',
    'non_ip:microsoft.conf': '微软服务',
    'non_ip:microsoft_cdn.conf': '微软 CDN',
    'non_ip:my_direct.conf': '作者自用补充：直连',
    'non_ip:my_git.conf': '作者自用补充：Git',
    'non_ip:my_plus.conf': '作者自用补充：综合',
    'non_ip:my_proxy.conf': '作者自用补充：代理',
    'non_ip:my_reject.conf': '作者自用补充：拦截（REJECT-DROP）',
    'non_ip:my_tw.conf': '作者自用补充：台湾',
    'non_ip:my_us.conf': '作者自用补充：美国',
    'non_ip:neteasemusic.conf': '网易云音乐',
    'non_ip:reject-drop.conf': '拦截并丢包（REJECT-DROP）',
    'non_ip:reject-no-drop.conf': '拦截不丢包（REJECT）',
    'non_ip:reject-url-regex.conf': '按 URL 正则拦截',
    'non_ip:reject.conf': '非 IP 拦截（URL 关键词等）',
    'non_ip:sogouinput.conf': '搜狗输入法',
    'non_ip:stream.conf': '流媒体服务总表',
    'non_ip:stream_biliintl.conf': '哔哩哔哩国际版',
    'non_ip:stream_eu.conf': '流媒体：欧洲区',
    'non_ip:stream_hk.conf': '流媒体：香港区',
    'non_ip:stream_jp.conf': '流媒体：日本区',
    'non_ip:stream_kr.conf': '流媒体：韩国区',
    'non_ip:stream_tw.conf': '流媒体：台湾区',
    'non_ip:stream_us.conf': '流媒体：北美区',
    'non_ip:telegram.conf': 'Telegram',
    # ip
    'ip:ai.conf': 'AI 服务 IP 段',
    'ip:apple_services.conf': '苹果服务 IP 段',
    'ip:cdn.conf': 'CDN IP 段',
    'ip:china_ip.conf': '中国大陆 IPv4 段',
    'ip:china_ip_ipv6.conf': '中国大陆 IPv6 段',
    'ip:domestic.conf': '中国大陆补充 IP 段',
    'ip:download.conf': '网盘、大文件站 IP 段',
    'ip:lan.conf': '局域网 IP 段',
    'ip:neteasemusic.conf': '网易云音乐 IP 段',
    'ip:reject.conf': '防 DNS 污染的占位 IP 段',
    'ip:stream.conf': '流媒体 IP 段总表',
    'ip:stream_biliintl.conf': '流媒体 IP：哔哩哔哩国际版',
    'ip:stream_eu.conf': '流媒体 IP：欧洲区',
    'ip:stream_hk.conf': '流媒体 IP：香港区',
    'ip:stream_jp.conf': '流媒体 IP：日本区',
    'ip:stream_kr.conf': '流媒体 IP：韩国区',
    'ip:stream_tw.conf': '流媒体 IP：台湾区',
    'ip:stream_us.conf': '流媒体 IP：北美区',
    'ip:telegram.conf': 'Telegram IP 段',
    'ip:telegram_asn.conf': 'Telegram ASN 对应的 IP 段',
    'ip:teleproto.conf': 'Telegram 协议 IP 段',
}

# -------------------------------------------------------------------- Aegis
# id: aegis:<file>
_AEGIS = {
    'AdDomain.list': '广告与追踪，可拦截',
    'AdultDomain.list': '成人内容，可拦截或分流',
    'Apple.list': '苹果服务，便于分流',
    'Backdoor_Block.list': '后门与恶意活动，建议拦截',
    'BehaviorDomain.list': '数据采集 / 行为遥测',
    'Botnet_Block.list': '僵尸网络与控制节点，建议拦截',
    'China.list': '中国大陆常见服务',
    'ChinaMedia.list': '国内流媒体平台',
    'Crypto.list': '加密资产与区块链服务',
    'GamePlatforms.list': '游戏平台',
    'GitHub.list': 'GitHub 平台',
    'GlobalMedia.list': '海外流媒体平台',
    'Google.list': 'Google 服务（谷歌）',
    'Malware_IOC_Block.list': '恶意软件通信 IOC，建议拦截',
    'Microsoft.list': '微软服务',
    'OpenAI.list': '生成式 AI 平台',
    'PCDNDomain.list': 'PCDN 节点',
    'Pegasus_Block.list': '飞马间谍软件高风险，建议拦截',
    'Phishing_Block.list': '网络钓鱼，建议拦截',
    'Proxy.list': '海外常用服务，适合走代理',
    'Quarantine_Block.list': '风险通信观察名单，建议拦截',
    'RegionalRouting.list': '按地区分流',
    'Scam_Block.list': '网络欺诈，建议拦截',
    'Telegram.list': 'Telegram 服务',
    'WeChat.list': '微信相关',
}

# ----------------------------------------------------------------- VPSDance
# id: vpsdance:<file>
_VPSDANCE = {
    'adobe-firefly.list': 'Adobe Firefly：Adobe 的 AI 绘图工具',
    'alibaba-ai.list': '阿里巴巴 AI（通义千问等）',
    'all.list': '全部 AI 服务商汇总',
    'amazon-q.list': 'Amazon Q：亚马逊的 AI 助手',
    'anthropic.list': 'Anthropic（Claude）',
    'augment-code.list': 'Augment Code：AI 编程助手',
    'baidu-ai.list': '百度 AI（文心一言等）',
    'black-forest-labs.list': 'Black Forest Labs：FLUX 图像模型团队',
    'bolt.list': 'Bolt.new：AI 建站 / 编程平台',
    'bytedance-ai-cn.list': '字节跳动国内 AI（豆包等）',
    'bytedance-ai.list': '字节跳动海外 AI',
    'cerebras.list': 'Cerebras：AI 推理芯片与云服务',
    'character-ai.list': 'Character.AI：AI 角色聊天',
    'chutes.list': 'Chutes：去中心化 AI 推理',
    'civitai.list': 'Civitai：AI 模型分享社区',
    'cline.list': 'Cline：VS Code 的 AI 编程插件',
    'clipdrop.list': 'ClipDrop：AI 图片处理工具',
    'cloudflare-ai.list': 'Cloudflare Workers AI',
    'cn-coding.list': '国内 AI 编程工具汇总',
    'cn-media.list': '国内 AI 媒体生成工具汇总',
    'cn-model.list': '国内 AI 模型 API 服务汇总',
    'cn.list': '国内 AI 服务商汇总',
    'coderabbit.list': 'CodeRabbit：AI 代码审查',
    'coding.list': 'AI 编程工具汇总',
    'cohere.list': 'Cohere：企业级大模型 API',
    'comfyui.list': 'ComfyUI：节点式 AI 绘图界面',
    'command-code.list': 'Command Code：AI 编程工具',
    'continue.list': 'Continue：开源 AI 编程助手',
    'copilot.list': 'GitHub Copilot',
    'crewai.list': 'CrewAI：多智能体框架',
    'cursor.list': 'Cursor：AI 代码编辑器',
    'deepinfra.list': 'DeepInfra：模型推理云',
    'deepseek.list': 'DeepSeek（深度求索大模型）',
    'descript.list': 'Descript：AI 音视频编辑',
    'devin.list': 'Devin：Cognition 的 AI 软件工程师',
    'dia-browser.list': 'Dia Browser：AI 浏览器',
    'dify.list': 'Dify：开源 LLM 应用开发平台',
    'duck-ai.list': 'DuckDuckGo AI 聊天',
    'eigent.list': 'Eigent：AI 智能体平台',
    'elevenlabs.list': 'ElevenLabs：AI 语音合成',
    'factory.list': 'Factory：AI 编程智能体',
    'fireworks-ai.list': 'Fireworks AI：模型推理服务',
    'gamma.list': 'Gamma：AI 生成演示文稿',
    'genspark.list': 'Genspark：AI 搜索与智能体',
    'global-coding.list': '海外 AI 编程工具汇总',
    'global-media.list': '海外 AI 媒体生成工具汇总',
    'global-model.list': '海外 AI 模型 API 服务汇总',
    'global.list': '海外 AI 服务商汇总',
    'google-ai.list': 'Google 的 AI 服务（Gemini 等）',
    'grammarly.list': 'Grammarly：AI 写作助手',
    'groq.list': 'Groq：高速大模型推理',
    'h2o-ai.list': 'H2O.ai：企业 AI 平台',
    'hermes-agent.list': 'Hermes Agent：AI 智能体',
    'heygen.list': 'HeyGen：AI 数字人视频',
    'huggingface.list': 'Hugging Face：开源模型社区',
    'ideogram.list': 'Ideogram：AI 图像生成',
    'iflytek.list': '科大讯飞 AI',
    'inflection.list': 'Inflection / Pi 助手',
    'jasper.list': 'Jasper：AI 写作',
    'jetbrains-ai.list': 'JetBrains IDE 的 AI 助手',
    'kilo.list': 'Kilo：AI 编程工具',
    'kiro.list': 'Kiro：AWS 的 AI IDE',
    'langchain.list': 'LangChain：LLM 应用框架',
    'leonardo-ai.list': 'Leonardo AI：AI 图像生成',
    'lmarena.list': 'LMArena：大模型竞技场',
    'lmstudio.list': 'LM Studio：本地运行大模型',
    'lovable.list': 'Lovable：AI 建站',
    'lovart.list': 'Lovart：AI 设计智能体',
    'luma-ai.list': 'Luma AI：AI 视频生成',
    'manus.list': 'Manus：AI 智能体',
    'media.list': 'AI 媒体生成工具汇总',
    'meta-ai.list': 'Meta AI',
    'midjourney.list': 'Midjourney：AI 图像生成',
    'minimax.list': 'MiniMax（国产大模型）',
    'mistral-ai.list': 'Mistral AI（欧洲大模型）',
    'model.list': 'AI 模型 API 服务汇总',
    'modelscope.list': 'ModelScope（魔搭模型社区）',
    'moonshot-ai.list': 'Moonshot AI（Kimi）',
    'novita-ai.list': 'Novita AI：模型推理云',
    'ollama.list': 'Ollama：本地运行大模型',
    'openai.list': 'OpenAI / ChatGPT',
    'openart.list': 'OpenArt：AI 绘图',
    'openclaw.list': 'OpenClaw：开源 AI 智能体',
    'opencode.list': 'OpenCode：开源 AI 编程终端',
    'openrouter.list': 'OpenRouter：大模型 API 聚合',
    'otter-ai.list': 'Otter.ai：AI 会议记录',
    'perplexity.list': 'Perplexity：AI 搜索',
    'phind.list': 'Phind：面向开发者的 AI 搜索',
    'pika.list': 'Pika：AI 视频生成',
    'poe.list': 'Poe：AI 聊天聚合平台',
    'ppio.list': 'PPIO 派欧云：模型 API',
    'qoder.list': 'Qoder：AI 编程 IDE',
    'recraft.list': 'Recraft：AI 设计与矢量图',
    'replicate.list': 'Replicate：模型托管与推理',
    'replit.list': 'Replit：在线 IDE 与 AI',
    'runninghub-cn.list': 'RunningHub 国内版：云端 ComfyUI 工作流',
    'runninghub.list': 'RunningHub 国际版：云端 ComfyUI 工作流',
    'runway.list': 'Runway：AI 视频生成',
    'siliconflow.list': '硅基流动：模型 API 云',
    'sourcegraph.list': 'Sourcegraph：代码搜索与 AI',
    'stability-ai.list': 'Stability AI（Stable Diffusion）',
    'stepfun.list': '阶跃星辰（StepFun）',
    'suno.list': 'Suno：AI 音乐生成',
    'synthesia.list': 'Synthesia：AI 数字人视频',
    'tabnine.list': 'Tabnine：AI 代码补全',
    'tencent-ai.list': '腾讯 AI（混元等）',
    'together-ai.list': 'Together AI：开源模型推理云',
    'udio.list': 'Udio：AI 音乐生成',
    'updream.list': '哔哩哔哩 Updream：AI 视频创作',
    'v0.list': 'v0：Vercel 的 AI 前端生成',
    'volcengine-ai.list': '火山引擎（豆包大模型）',
    'windsurf.list': 'Windsurf：AI 代码编辑器',
    'x-ai.list': 'xAI（Grok）',
    'xiaomi-ai.list': '小米 AI',
    'you.list': 'You.com：AI 搜索',
    'youdao.list': '有道 AI',
    'youmind.list': 'YouMind：AI 知识管理',
    'zed.list': 'Zed：内置 AI 的代码编辑器',
    'zhipu-ai.list': '智谱 AI（GLM）',
}

# ------------------------------------------------------------------ tickmao
# id: tickmao:<file>
_TICKMAO = {
    'AI.list': 'AI 服务',
    'Ads_SukkaW.list': '广告拦截（取自 SukkaW 的规则）',
    'AppleCN.list': '苹果中国区',
    'AppleServers.list': '苹果服务',
    'Bahamut.list': '巴哈姆特动画站',
    'Direct.list': '直连名单',
    'Disney.list': 'Disney+（迪士尼）',
    'Emby.list': 'Emby 媒体服务器',
    'Epic.list': 'Epic Games',
    'Github.list': 'GitHub',
    'Google.list': 'Google 服务（谷歌）',
    'HBO.list': 'HBO',
    'Instagram.list': 'Instagram',
    'Microsoft.list': '微软服务',
    'Netflix.list': 'Netflix（网飞）',
    'OneDrive.list': 'OneDrive',
    'PayPal.list': 'PayPal',
    'PrimeVideo.list': 'Amazon Prime Video',
    'Proxy.list': '代理名单',
    'Reject.list': '广告拦截',
    'Spotify.list': 'Spotify',
    'Steam.list': 'Steam',
    'Telegram.list': 'Telegram（电报）',
    'TikTok.list': 'TikTok',
    'Twitter.list': 'Twitter / X（推特）',
    'YouTube.list': 'YouTube（油管）',
}

CURATED: dict[str, str] = {}
CURATED.update({f'matrix:{k}': v for k, v in _MATRIX.items()})
for _kind, _suffix in _LOYAL_SUFFIX.items():
    for _stem, _text in _LOYAL.items():
        CURATED[f'loyalsoldier:{_kind}:{_stem}'] = _text + _suffix
CURATED.update({f'sukka:{k}': v for k, v in _SUKKA.items()})
CURATED.update({f'aegis:{k}': v for k, v in _AEGIS.items()})
CURATED.update({f'vpsdance:{k}': v for k, v in _VPSDANCE.items()})
CURATED.update({f'tickmao:{k}': v for k, v in _TICKMAO.items()})

# Notes for the five sources added 2026-12-16 (Repcz, HotKids, geekdada,
# Vaerios Nyora, deezertidal). Kept in their own table to keep this file
# readable.
try:
    from ruleset_desc_extra import EXTRA_CURATED
except ImportError:  # imported as scripts.ruleset_desc in some contexts
    from .ruleset_desc_extra import EXTRA_CURATED
CURATED.update(EXTRA_CURATED)

DESC: dict[str, str] = dict(CURATED)

# Template notes the hourly sync writes for new rule sets
# (scripts/auto_annotate.py). Curated entries above always win.
try:
    import json as _json
    import os as _os

    _auto_path = _os.path.join(
        _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))),
        'state', 'ruleset_desc_auto.json',
    )
    if _os.path.exists(_auto_path):
        for _id, _note in _json.load(open(_auto_path, encoding='utf-8')).items():
            if _id not in DESC and isinstance(_note, str) and _note.strip():
                DESC[_id] = _note.strip()
except Exception:
    pass

SOURCE_LABELS = {
    'matrix': 'Matrix-io',
    'loyalsoldier': 'Loyalsoldier',
    'sukka': 'Sukka',
    'aegis': 'Aegis',
    'vpsdance': 'VPSDance AI',
    'tickmao': 'tickmao',
    'repcz': 'Repcz',
    'hotkids': 'HotKids',
    'geekdada': 'geekdada',
    'nyora': 'Vaerios Nyora',
    'deezertidal': 'deezertidal',
    'servant9527': 'Servant9527',
    'wenjuanduan': 'WenJunDuan',
    'masamisuki': 'Masamisuki',
}


def describe(item_id: str) -> str | None:
    """Chinese note for a rule set id, or None when we have nothing yet."""
    return DESC.get(item_id)


def note_for(item: dict) -> str:
    """Curated note when we have one, otherwise a placeholder that still tells
    the reader where the set comes from. check_ruleset_desc.py reports the
    placeholder cases so a real note can be written."""
    note = describe(item.get('id', ''))
    if note:
        return note
    label = SOURCE_LABELS.get(item.get('source'), item.get('source') or '')
    name = item.get('name') or item.get('file') or ''
    return f'{name}（来自 {label}，中文说明待补充）'
