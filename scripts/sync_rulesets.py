#!/usr/bin/env python3
"""Sync Surge rule sets from three upstream repositories into state/rulesets.json.

Upstreams:
  Matrix-io      Centralmatrix3/Matrix-io         Ruleset/Surge/*.list      (RULE-SET)
  Loyalsoldier   Loyalsoldier/surge-rules         release: *.txt            (DOMAIN-SET)
                                                  release: ruleset/*.txt    (RULE-SET)
  Sukka          SukkaLab/ruleset.skk.moe         List/{domainset,non_ip,ip}/*.conf

Matrix and Sukka files carry their name and count in the first header lines, so
only a range request is needed for those. Loyalsoldier has no header: those
files are downloaded and counted, but only when their blob sha changes.

Usage:
  python3 scripts/sync_rulesets.py
  python3 scripts/sync_rulesets.py --dry-run
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.request
import urllib.error
import urllib.parse

from site_status import record_ruleset_scan

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'state', 'rulesets.json')
HISTORY = os.path.join(ROOT, 'state', 'ruleset-history.json')
REPORT = '/tmp/ruleset-report.json'
MAX_HISTORY = 100

TOKEN = os.environ.get('GITHUB_TOKEN', '').strip()
API = 'https://api.github.com'
UA = 'surge-modules-rulesets'


def get(url, accept='*/*', extra=None, timeout=40):
    headers = {'User-Agent': UA, 'Accept': accept}
    if TOKEN:
        headers['Authorization'] = f'Bearer {TOKEN}'
    if extra:
        headers.update(extra)
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return res.read()


def gh_list(owner, repo, path, ref):
    enc = urllib.parse.quote(path, safe='/')
    url = f'{API}/repos/{owner}/{repo}/contents/{enc}?ref={ref}'
    data = json.loads(get(url, accept='application/vnd.github+json'))
    if not isinstance(data, list):
        raise RuntimeError(f'unexpected contents payload for {owner}/{repo}/{path}')
    return [x for x in data if x.get('type') == 'file']


def head_text(url, size=700):
    """First bytes of a file — enough for the comment header."""
    try:
        raw = get(url, extra={'Range': f'bytes=0-{size - 1}'})
        return raw.decode('utf-8', errors='ignore')
    except Exception:
        return ''


# Loyalsoldier file → short Chinese name (taken from its own README).
LOYAL_NAMES = {
    'direct': '直连域名',
    'proxy': '代理域名',
    'reject': '广告域名',
    'private': '私有网络域名',
    'apple': 'Apple 直连',
    'icloud': 'iCloud',
    'google': 'Google 直连',
    'gfw': 'GFWList 域名',
    'greatfire': 'GreatFire 域名',
    'tld-not-cn': '非中国 TLD',
    'telegramcidr': 'Telegram IP',
    'cncidr': '中国大陆 IP',
}

KIND_LABEL = {'domainset': 'DOMAIN-SET', 'non_ip': 'RULE-SET', 'ip': 'RULE-SET', 'ruleset': 'RULE-SET'}


def parse_domain_count(text):
    lines = 0
    for line in text.splitlines():
        s = line.strip()
        if s and not s.startswith('#'):
            lines += 1
    return lines


def sync_matrix(previous):
    owner, repo, ref, path = 'Centralmatrix3', 'Matrix-io', 'master', 'Ruleset/Surge'
    items = []
    for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
        name = f['name']
        item_id = f'matrix:{name}'
        url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}/{name}'
        old = previous.get(item_id)
        if old and old.get('sha') == f['sha']:
            items.append(old)
            continue
        head = head_text(url)
        m_name = re.search(r'规则名称[:：]\s*(\S+)', head)
        m_count = re.search(r'规则统计[:：]\s*(\d+)', head)
        items.append({
            'id': item_id,
            'name': (m_name.group(1) if m_name else name[:-5]),
            'source': 'matrix',
            'kind': 'ruleset',
            'url': url,
            'count': int(m_count.group(1)) if m_count else 0,
            'updatedAt': None,
            'file': name,
            'sha': f['sha'],
        })
    return items


def sync_loyalsoldier(previous):
    owner, repo, ref = 'Loyalsoldier', 'surge-rules', 'release'
    items = []
    # DOMAIN-SET: bare domain list at the branch root
    for f in sorted(gh_list(owner, repo, '', ref), key=lambda x: x['name']):
        if not f['name'].endswith('.txt'):
            continue
        stem = f['name'][:-4]
        item_id = f'loyalsoldier:domainset:{stem}'
        url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{f["name"]}'
        old = previous.get(item_id)
        if old and old.get('sha') == f['sha']:
            items.append(old)
            continue
        text = get(url).decode('utf-8', errors='ignore')
        items.append({
            'id': item_id,
            'name': LOYAL_NAMES.get(stem, stem),
            'source': 'loyalsoldier',
            'kind': 'domainset',
            'url': url,
            'count': parse_domain_count(text),
            'updatedAt': None,
            'file': f['name'],
            'sha': f['sha'],
        })
    # RULE-SET: same data in Surge rule syntax under ruleset/
    for f in sorted(gh_list(owner, repo, 'ruleset', ref), key=lambda x: x['name']):
        if not f['name'].endswith('.txt'):
            continue
        stem = f['name'][:-4]
        item_id = f'loyalsoldier:ruleset:{stem}'
        url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/ruleset/{f["name"]}'
        old = previous.get(item_id)
        if old and old.get('sha') == f['sha']:
            items.append(old)
            continue
        text = get(url).decode('utf-8', errors='ignore')
        items.append({
            'id': item_id,
            'name': LOYAL_NAMES.get(stem, stem),
            'source': 'loyalsoldier',
            'kind': 'ruleset',
            'url': url,
            'count': parse_domain_count(text),
            'updatedAt': None,
            'file': f['name'],
            'sha': f['sha'],
        })
    return items


def sync_sukka(previous):
    owner, repo, ref = 'SukkaLab', 'ruleset.skk.moe', 'master'
    items = []
    for kind in ('domainset', 'non_ip', 'ip'):
        for f in sorted(gh_list(owner, repo, f'List/{kind}', ref), key=lambda x: x['name']):
            if not f['name'].endswith('.conf'):
                continue
            name = f['name']
            item_id = f'sukka:{kind}:{name}'
            url = f'https://ruleset.skk.moe/List/{kind}/{name}'
            old = previous.get(item_id)
            if old and old.get('sha') == f['sha']:
                # 旧状态里已经收进来的 Deprecated 空壳也要剔掉（之前没过滤）
                if (old.get('name') or '').strip() == 'Deprecated' or not old.get('count'):
                    continue
                items.append(old)
                continue
            head = head_text(url)
            if not head.strip():
                # Empty reply = the range request failed; keep the old row
                # rather than dropping a healthy file for one bad fetch.
                if old:
                    items.append(old)
                continue
            # Sukka 把并入其他文件的规则集留下一个空壳：旧格式头部写着
            # Deprecated，新格式只写 `# Size: 0`。两种都要跳过 —— 只在
            # 「缓存的旧行」里剔除会让下一轮冷启动又把它加回来，
            # 结果就是每小时新增、下一小时移除的反复横跳。
            if re.search(r'^#.*Deprecated', head, re.M):
                continue
            m_size = re.search(r'^#\s*Size:\s*(\d+)', head, re.M)
            count = int(m_size.group(1)) if m_size else 0
            if count <= 0:
                continue
            m_title = re.search(r'^#\s*Sukka[^\n]*?-\s*(.+?)\s*$', head, re.M)
            m_updated = re.search(r'^#\s*Last Updated:\s*(\S+)', head, re.M)
            title = m_title.group(1) if m_title else name[:-5]
            items.append({
                'id': item_id,
                'name': title,
                'source': 'sukka',
                'kind': kind,
                'url': url,
                'count': count,
                'updatedAt': m_updated.group(1) if m_updated else None,
                'file': name,
                'sha': f['sha'],
            })
    return items


def count_rules(text):
    """Lines that are not blank and not a comment."""
    return sum(1 for line in text.splitlines() if line.strip() and not line.lstrip().startswith('#'))


def sync_aegis(previous):
    owner, repo, ref, path = 'Thoseyearsbrian', 'Aegis', 'main', 'rules'
    items = []
    for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
        if not f['name'].endswith('.list'):
            continue
        item_id = f"aegis:{f['name']}"
        url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}/{f["name"]}'
        old = previous.get(item_id)
        if old and old.get('sha') == f['sha']:
            items.append(old)
            continue
        text = get(url).decode('utf-8', errors='ignore')
        m_name = re.search(r'（(.+?)）', text.splitlines()[0] if text else '')
        m_upd = re.search(r'更新时间[:：]\s*(\d{4}-\d{2}-\d{2})', text)
        items.append({
            'id': item_id,
            'name': m_name.group(1).strip() if m_name else f['name'][:-5],
            'source': 'aegis',
            'kind': 'ruleset',
            'url': url,
            'count': count_rules(text),
            'updatedAt': m_upd.group(1) if m_upd else None,
            'file': f['name'],
            'sha': f['sha'],
        })
    return items


def sync_vpsdance(previous):
    owner, repo, ref, path = 'VPSDance', 'ai-proxy-rules', 'main', 'rules/surge'
    items = []
    for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
        if not f['name'].endswith('.list'):
            continue
        item_id = f"vpsdance:{f['name']}"
        url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}/{f["name"]}'
        old = previous.get(item_id)
        if old and old.get('sha') == f['sha']:
            items.append(old)
            continue
        text = get(url).decode('utf-8', errors='ignore')
        first = text.splitlines()[0] if text else ''
        name = first.split(' - ', 1)[1].strip() if ' - ' in first else f['name'][:-5]
        items.append({
            'id': item_id,
            'name': name,
            'source': 'vpsdance',
            'kind': 'ruleset',
            'url': url,
            'count': count_rules(text),
            'updatedAt': None,
            'file': f['name'],
            'sha': f['sha'],
        })
    return items


def sync_tickmao(previous):
    owner, repo, ref, path = 'tickmao', 'Rules', 'master', 'Surge/Rules'
    items = []
    for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
        if not f['name'].endswith('.list'):
            continue
        item_id = f"tickmao:{f['name']}"
        url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}/{f["name"]}'
        old = previous.get(item_id)
        if old and old.get('sha') == f['sha']:
            items.append(old)
            continue
        text = get(url).decode('utf-8', errors='ignore')
        m_time = re.search(r'@SyncTime\s+(\d{4}-\d{2}-\d{2})', text)
        items.append({
            'id': item_id,
            'name': f['name'][:-5],
            'source': 'tickmao',
            'kind': 'ruleset',
            'url': url,
            'count': count_rules(text),
            'updatedAt': m_time.group(1) if m_time else None,
            'file': f['name'],
            'sha': f['sha'],
        })
    return items



def sync_repcz(previous):
    owner, repo, ref = 'Repcz', 'Tool', 'X'
    items = []
    for sub in ('Rules', 'Custom'):
        path = f'Surge/{sub}'
        for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
            if not f['name'].endswith('.list'):
                continue
            item_id = f"repcz:{sub.lower()}:{f['name']}"
            url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}/{f["name"]}'
            old = previous.get(item_id)
            if old and old.get('sha') == f['sha']:
                items.append(old)
                continue
            head = head_text(url)
            m_name = re.search(r'规则名称[:：]\s*(\S+)', head)
            m_count = re.search(r'规则统计[:：]\s*(\d+)', head)
            if m_count:
                count = int(m_count.group(1))
            else:
                text = get(url).decode('utf-8', errors='ignore')
                count = count_rules(text)
            items.append({
                'id': item_id,
                'name': m_name.group(1) if m_name else f['name'][:-5],
                'source': 'repcz',
                'kind': 'ruleset',
                'url': url,
                'count': count,
                'updatedAt': None,
                'file': f['name'],
                'sha': f['sha'],
            })
    return items


def sync_hotkids(previous):
    owner, repo, ref = 'HotKids', 'Rules', 'master'
    items = []
    for path, prefix in (('Surge/RULE-SET', 'hotkids'), ('Surge/RULE-SET/Apple', 'hotkids:apple')):
        for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
            if not f['name'].endswith('.list'):
                continue
            item_id = f"{prefix}:{f['name']}"
            url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}/{urllib.parse.quote(f["name"])}'
            old = previous.get(item_id)
            if old and old.get('sha') == f['sha']:
                items.append(old)
                continue
            text = get(url).decode('utf-8', errors='ignore')
            items.append({
                'id': item_id,
                'name': f['name'][:-5],
                'source': 'hotkids',
                'kind': 'ruleset',
                'url': url,
                'count': count_rules(text),
                'updatedAt': None,
                'file': f['name'],
                'sha': f['sha'],
            })
    return items


def sync_geekdada(previous):
    owner, repo, ref = 'geekdada', 'surge-list', 'master'
    items = []
    for path, kind, prefix in (('', 'ruleset', 'geekdada'), ('domain-set', 'domainset', 'geekdada:domainset')):
        for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
            name = f['name']
            if kind == 'ruleset' and not name.endswith('.list'):
                continue
            if kind == 'domainset' and not name.endswith('.txt'):
                continue
            item_id = f"{prefix}:{name}"
            url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/' + (f'{path}/{name}' if path else name)
            old = previous.get(item_id)
            if old and old.get('sha') == f['sha']:
                items.append(old)
                continue
            text = get(url).decode('utf-8', errors='ignore')
            items.append({
                'id': item_id,
                'name': name.rsplit('.', 1)[0],
                'source': 'geekdada',
                'kind': kind,
                'url': url,
                'count': count_rules(text),
                'updatedAt': None,
                'file': name,
                'sha': f['sha'],
            })
    return items


def sync_nyora(previous):
    owner, repo, ref = 'Vaerios', 'Nyora', 'Surge'
    items = []
    groups = (('Rules', 'ruleset', 'rules'), ('Rules/domainset', 'domainset', 'domainset'),
              ('Rules/non_ip', 'non_ip', 'non_ip'), ('Rules/ip', 'ip', 'ip'))
    for path, kind, group in groups:
        for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
            if not f['name'].endswith('.list'):
                continue
            item_id = f"nyora:{group}:{f['name']}"
            url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}/{f["name"]}'
            old = previous.get(item_id)
            if old and old.get('sha') == f['sha']:
                items.append(old)
                continue
            text = get(url).decode('utf-8', errors='ignore')
            items.append({
                'id': item_id,
                'name': f['name'][:-5],
                'source': 'nyora',
                'kind': kind,
                'url': url,
                'count': count_rules(text),
                'updatedAt': None,
                'file': f['name'],
                'sha': f['sha'],
            })
    return items


def sync_deezertidal(previous):
    owner, repo, ref, path = 'deezertidal', 'Surge_Module', 'master', 'rule'
    items = []
    for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
        if not f['name'].endswith('.list'):
            continue
        item_id = f"deezertidal:{f['name']}"
        url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}/{f["name"]}'
        old = previous.get(item_id)
        if old and old.get('sha') == f['sha']:
            items.append(old)
            continue
        text = get(url).decode('utf-8', errors='ignore')
        m_dt = re.search(r'自动维护\s*(\d{4})(\d{2})(\d{2})', text[:400])
        items.append({
            'id': item_id,
            'name': f['name'][:-5],
            'source': 'deezertidal',
            'kind': 'ruleset',
            'url': url,
            'count': count_rules(text),
            'updatedAt': f'{m_dt.group(1)}-{m_dt.group(2)}-{m_dt.group(3)}' if m_dt else None,
            'file': f['name'],
            'sha': f['sha'],
        })
    return items



def sync_flat_lists(previous, source, owner, repo, ref, targets):
    """Sync plain .list rule sets from one repo's fixed directories.

    `targets` is a list of (path, allowed_names); a None allow-list takes every
    .list file in that directory. Files whose header carries 规则名称/规则统计
    are read with a range request; the rest are downloaded to count lines.
    """
    items = []
    for path, allowed in targets:
        for f in sorted(gh_list(owner, repo, path, ref), key=lambda x: x['name']):
            name = f['name']
            if allowed is not None and name not in allowed:
                continue
            if not name.lower().endswith('.list'):
                continue
            item_id = f'{source}:{name}'
            rel = f'{path}/{name}' if path else name
            url = f'https://raw.githubusercontent.com/{owner}/{repo}/{ref}/' + urllib.parse.quote(rel, safe='/')
            old = previous.get(item_id)
            if old and old.get('sha') == f['sha']:
                items.append(old)
                continue
            head = head_text(url, 1024)
            m_name = re.search(r'规则名称[:：]\s*(\S+)', head)
            m_count = re.search(r'规则统计[:：]\s*(\d+)', head)
            m_updated = re.search(r'更新时间[:：]\s*(\d{4}-\d{2}-\d{2})', head)
            if m_count:
                count = int(m_count.group(1))
            else:
                try:
                    full = get(url)
                except Exception:
                    if old:
                        items.append(old)
                    continue
                text = full.decode('utf-8', errors='ignore')
                count = count_rules(text)
                if not m_name:
                    m_named = re.search(r'^#\s*NAME:\s*(.+?)\s*$', text, re.M)
                    if m_named:
                        m_name = m_named
            if count <= 0:
                continue
            items.append({
                'id': item_id,
                'name': (m_name.group(1).strip() if m_name else name[:-5]),
                'source': source,
                'kind': 'ruleset',
                'url': url,
                'count': count,
                'updatedAt': m_updated.group(1) if m_updated else None,
                'file': name,
                'sha': f['sha'],
            })
    return items


def sync_servant9527(previous):
    return sync_flat_lists(previous, 'servant9527', 'Servant9527', 'Surge', 'main', [
        ('JS folder', {'adultraplus-ad.list', 'tieba-ad.list', 'zhihu-ad.list'}),
    ])


def sync_stobhk(previous):
    return sync_flat_lists(previous, 'stobhk', 'stobhk', 'rule_script', 'main', [
        ('rule/surge/final', None),
        ('rule/surge/nytimes', None),
        ('rule/loon/ad', {'Adself02Loon.list'}),
    ])


def sync_kefat(previous):
    return sync_flat_lists(previous, 'kefat', 'Kefat', 'Scripts', 'main', [
        ('QuantumultX', {'SoftwareUpdate.list'}),
    ])


def sync_wenjuanduan(previous):
    return sync_flat_lists(previous, 'wenjuanduan', 'WenJunDuan', 'Rlues', 'main', [
        ('rule', None),
        ('surge/rule', None),
    ])


def sync_masamisuki(previous):
    return sync_flat_lists(previous, 'masamisuki', 'Masamisuki', 'Tool', 'main', [
        ('Rules', None),
    ])

def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--record-site-status', action='store_true')
    args = ap.parse_args(argv)

    previous = {}
    if os.path.exists(STATE):
        try:
            old = json.load(open(STATE))
            previous = {x['id']: x for x in old.get('items', [])}
        except Exception:
            previous = {}

    items = []
    errors = []
    for name, fn in (('matrix', sync_matrix), ('loyalsoldier', sync_loyalsoldier), ('sukka', sync_sukka), ('aegis', sync_aegis), ('vpsdance', sync_vpsdance), ('tickmao', sync_tickmao), ('repcz', sync_repcz), ('hotkids', sync_hotkids), ('geekdada', sync_geekdada), ('nyora', sync_nyora), ('deezertidal', sync_deezertidal), ('servant9527', sync_servant9527), ('stobhk', sync_stobhk), ('kefat', sync_kefat), ('wenjuanduan', sync_wenjuanduan), ('masamisuki', sync_masamisuki)):
        try:
            items.extend(fn(previous))
        except Exception as exc:  # one broken source must not lose the others
            errors.append(f'{name}: {exc}')
            # keep last known items of the failed source so the page stays whole
            items.extend(x for x in previous.values() if x.get('source') == name)

    sources = [
        {'id': 'matrix', 'name': 'Matrix-io', 'url': 'https://github.com/Centralmatrix3/Matrix-io', 'count': sum(1 for x in items if x['source'] == 'matrix')},
        {'id': 'loyalsoldier', 'name': 'Loyalsoldier', 'url': 'https://github.com/Loyalsoldier/surge-rules', 'count': sum(1 for x in items if x['source'] == 'loyalsoldier')},
        {'id': 'sukka', 'name': 'Sukka', 'url': 'https://github.com/SukkaW/Surge', 'count': sum(1 for x in items if x['source'] == 'sukka')},
        {'id': 'aegis', 'name': 'Aegis', 'url': 'https://github.com/Thoseyearsbrian/Aegis', 'count': sum(1 for x in items if x['source'] == 'aegis')},
        {'id': 'vpsdance', 'name': 'VPSDance AI', 'url': 'https://github.com/VPSDance/ai-proxy-rules', 'count': sum(1 for x in items if x['source'] == 'vpsdance')},
        {'id': 'tickmao', 'name': 'tickmao', 'url': 'https://github.com/tickmao/Rules', 'count': sum(1 for x in items if x['source'] == 'tickmao')},
        {'id': 'repcz', 'name': 'Repcz', 'url': 'https://github.com/Repcz/Tool', 'count': sum(1 for x in items if x['source'] == 'repcz')},
        {'id': 'hotkids', 'name': 'HotKids', 'url': 'https://github.com/HotKids/Rules', 'count': sum(1 for x in items if x['source'] == 'hotkids')},
        {'id': 'geekdada', 'name': 'geekdada', 'url': 'https://github.com/geekdada/surge-list', 'count': sum(1 for x in items if x['source'] == 'geekdada')},
        {'id': 'nyora', 'name': 'Vaerios Nyora', 'url': 'https://github.com/Vaerios/Nyora', 'count': sum(1 for x in items if x['source'] == 'nyora')},
        {'id': 'deezertidal', 'name': 'deezertidal', 'url': 'https://github.com/deezertidal/Surge_Module', 'count': sum(1 for x in items if x['source'] == 'deezertidal')},
        {'id': 'servant9527', 'name': 'Servant9527', 'url': 'https://github.com/Servant9527/Surge', 'count': sum(1 for x in items if x['source'] == 'servant9527')},
        {'id': 'stobhk', 'name': 'stobhk', 'url': 'https://github.com/stobhk/rule_script', 'count': sum(1 for x in items if x['source'] == 'stobhk')},
        {'id': 'kefat', 'name': 'Kefat', 'url': 'https://github.com/Kefat/Scripts', 'count': sum(1 for x in items if x['source'] == 'kefat')},
        {'id': 'wenjuanduan', 'name': 'WenJunDuan', 'url': 'https://github.com/WenJunDuan/Rlues', 'count': sum(1 for x in items if x['source'] == 'wenjuanduan')},
        {'id': 'masamisuki', 'name': 'Masamisuki', 'url': 'https://github.com/Masamisuki/Tool', 'count': sum(1 for x in items if x['source'] == 'masamisuki')},
    ]

    payload = {'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'sources': sources, 'items': items}

    added, updated, removed = [], [], []
    seen = set()
    for x in items:
        seen.add(x['id'])
        old = previous.get(x['id'])
        row = {
            'id': x['id'], 'name': x.get('name'), 'source': x.get('source'),
            'file': x.get('file'), 'count': x.get('count', 0),
        }
        if old is None:
            added.append(row)
        elif old.get('sha') != x.get('sha'):
            row['old_count'] = old.get('count', 0)
            updated.append(row)
    for old_id, old in previous.items():
        if old_id not in seen:
            removed.append({
                'id': old_id, 'name': old.get('name'),
                'source': old.get('source'), 'file': old.get('file'),
                'count': old.get('count', 0),
            })

    changed = len(added) + len(updated) + len(removed)
    if not args.dry_run:
        json.dump(payload, open(STATE, 'w'), ensure_ascii=False, separators=(',', ':'))
    report = {
        'changed': changed,
        'added': added,
        'updated': updated,
        'removed': removed,
        'total': len(items),
        'errors': errors,
    }
    if not args.dry_run:
        json.dump(report, open(REPORT, 'w'), ensure_ascii=False)
        if args.record_site_status:
            record_ruleset_scan(os.path.dirname(STATE), report, payload['generatedAt'],
                                total=len(items), sources=len(sources))
        if changed:
            history = []
            try:
                loaded = json.load(open(HISTORY))
                if isinstance(loaded, list):
                    history = loaded
            except Exception:
                history = []
            history.insert(0, {
                'at': payload['generatedAt'],
                'added': added,
                'updated': updated,
                'removed': removed,
            })
            json.dump(history[:MAX_HISTORY], open(HISTORY, 'w'),
                      ensure_ascii=False, separators=(',', ':'))
    print(f'规则集 {len(items)} 条（新增 {len(added)} · 更新 {len(updated)} · 移除 {len(removed)}，错误 {len(errors)}）')
    return 0


if __name__ == '__main__':
    sys.exit(main())
