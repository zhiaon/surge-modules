#!/usr/bin/env python3
"""Fill missing rule set Chinese notes with Cloudflare Workers AI.

The hourly sync calls this after check_ruleset_desc.py reports gaps: for each
rule set that has no curated note yet, ask a small model for a one-line
Chinese description (the rule file's own header is passed as context) and keep
the result in state/ruleset_desc_auto.json. ruleset_desc.py merges that file
into DESC, so a new rule set never ships with a placeholder note.

Creds: CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_KEY + CLOUDFLARE_EMAIL (or the
CF_* aliases used on the dev box). Missing creds -> exits 0 with a warning so
the sync still proceeds with the placeholder line.

Usage:
  python3 scripts/fill_ruleset_desc.py
  python3 scripts/fill_ruleset_desc.py --dry-run   # print, do not write
"""
import json
import os
import re
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'state', 'rulesets.json')
AUTO = os.path.join(ROOT, 'state', 'ruleset_desc_auto.json')
MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
API = 'https://api.cloudflare.com/client/v4/accounts/{acct}/ai/run/{model}'

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ruleset_desc import SOURCE_LABELS, describe  # noqa: E402

SYSTEM = (
    '你在给一个 Surge 规则集索引站写中文说明，帮读者知道这个规则集是干什么用的。'
    '要求：一句中文短语，不超过 20 字；直接说它是什么，比如「高德地图」「Netflix」'
    '「Cursor：AI 代码编辑器」「中国大陆 IPv4 段」「广告与追踪，命中拦截」。'
    '不要写「域名」二字，不要引号，不要解释，只输出这一句。'
)

CJK = re.compile(r'[\u4e00-\u9fff]')


def _creds():
    acct = os.environ.get('CLOUDFLARE_ACCOUNT_ID') or os.environ.get('CF_ACCOUNT_ID')
    key = os.environ.get('CLOUDFLARE_API_KEY') or os.environ.get('CF_API_KEY')
    email = os.environ.get('CLOUDFLARE_EMAIL') or os.environ.get('CF_EMAIL')
    token = os.environ.get('CLOUDFLARE_API_TOKEN') or os.environ.get('CF_API_TOKEN')
    headers = {}
    if key and email:
        headers['X-Auth-Email'] = email
        headers['X-Auth-Key'] = key
    elif token:
        headers['Authorization'] = f'Bearer {token}'
    else:
        return None, None
    if not acct and headers.get('X-Auth-Key'):
        req = urllib.request.Request('https://api.cloudflare.com/client/v4/accounts', headers=headers)
        with urllib.request.urlopen(req, timeout=20) as r:
            data = json.load(r)
        if data.get('result'):
            acct = data['result'][0]['id']
    if not acct:
        return None, None
    return acct, headers


def _fetch_head(url, limit=1200):
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Range': f'bytes=0-{limit}'})
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.read(limit).decode('utf-8', 'ignore')
    except Exception:
        return ''


def _clean(text):
    if not text:
        return ''
    line = text.strip().splitlines()[0].strip()
    line = line.strip('「」"\'“”`*# ')
    line = re.sub(r'^(说明|注释|描述|中文说明)[:：]\s*', '', line)
    line = line.rstrip('。.，,')
    line = re.sub(r'\s+', ' ', line)
    if len(line) > 24:
        line = line[:24]
    if not line or not CJK.search(line) or '域名' in line:
        return ''
    return line


def _ask(acct, headers, prompt):
    body = json.dumps({
        'messages': [
            {'role': 'system', 'content': SYSTEM},
            {'role': 'user', 'content': prompt},
        ],
        'max_tokens': 64,
        'temperature': 0.2,
    }).encode()
    req = urllib.request.Request(API.format(acct=acct, model=MODEL), data=body,
                                 headers={**headers, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.load(r)
    content = (((data.get('result') or {}).get('choices') or [{}])[0].get('message') or {}).get('content')
    return _clean(content or '')


def main():
    dry = '--dry-run' in sys.argv
    items = json.load(open(STATE)).get('items', [])
    missing = [x for x in items if not describe(x.get('id', ''))]
    if not missing:
        print('没有缺中文说明的规则集')
        return 0

    acct, headers = _creds()
    if not acct:
        print('::warning::缺少 Cloudflare 凭证，跳过自动生成中文说明')
        return 0

    auto = {}
    if os.path.exists(AUTO):
        try:
            auto = json.load(open(AUTO))
        except Exception:
            auto = {}

    filled, failed = 0, 0
    for x in missing:
        head = _fetch_head(x.get('url', ''))
        sample = ' / '.join(
            ln.strip() for ln in head.splitlines()[:12]
            if ln.strip() and not ln.strip().startswith('#')
        )[:160]
        prompt = (
            f"名称：{x.get('name')}\n"
            f"来源：{SOURCE_LABELS.get(x.get('source'), x.get('source'))}\n"
            f"文件名：{x.get('file')}\n"
            f"条数：{x.get('count')}\n"
            f"文件开头：{head[:300].replace(chr(10), ' | ')}\n"
            f"规则示例：{sample}"
        )
        try:
            note = _ask(acct, headers, prompt)
        except Exception as exc:  # network / API error
            print(f'  ✗ {x.get("id")}: {exc}')
            failed += 1
            continue
        if note:
            auto[x['id']] = note
            filled += 1
            print(f'  ✓ {x.get("id")} → {note}')
        else:
            failed += 1
            print(f'  ✗ {x.get("id")}: 模型没给出可用说明')

    if not dry and filled:
        json.dump(auto, open(AUTO, 'w'), ensure_ascii=False, indent=1, sort_keys=True)
        print(f'自动补了 {filled} 条中文说明 → state/ruleset_desc_auto.json')
    if failed:
        print(f'::warning::{failed} 个规则集没自动生成成功，卡片暂用占位说明')
    return 0


if __name__ == '__main__':
    sys.exit(main())
