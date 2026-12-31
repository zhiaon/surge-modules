#!/usr/bin/env python3
"""
Build dist/data/* from state/catalogue.json — no database involved.

This replaces build_static.py's D1 dump path so the whole pipeline can run in
CI from the repo alone:

  state/catalogue.json   →  dist/data/modules.json
                            dist/data/details/<slug>.json
                            dist/data/categories.json
                            dist/data/settings.json

Run: python3 scripts/build_data.py
"""
import json
import os
import sys

from site_status import write_public_status

# Repo root: works both in the sandbox and on a GitHub runner.
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'state', 'catalogue.json')
DIST = os.path.join(ROOT, 'dist')
OUT = os.path.join(DIST, 'data')
RAW_DIR = os.path.join(ROOT, 'raw')
DIST_RAW = os.path.join(DIST, 'm')
PROXY_BASE = 'https://son.zhiaon.top/m'

# The site's fixed taxonomy. Upstream files rarely carry a usable category, so
# everything defaults here; the slug must match an entry to be counted.
CATEGORIES = [
    {'id': 'cat-adblock', 'name': '广告拦截', 'slug': 'adblock',
     'description': '在请求层拦截网页与 App 内的广告、统计与追踪域名。', 'icon': 'shield', 'sortOrder': 1},
    {'id': 'cat-clean', 'name': '应用净化', 'slug': 'clean',
     'description': '移除开屏广告、信息流推荐与多余的运营弹窗。', 'icon': 'sparkles', 'sortOrder': 2},
    {'id': 'cat-unlock', 'name': '应用解锁', 'slug': 'unlock',
     'description': '解锁会员功能、去除功能限制。', 'icon': 'key', 'sortOrder': 3},
    {'id': 'cat-media', 'name': '流媒体', 'slug': 'media',
     'description': '流媒体平台的解锁、增强与广告清理。', 'icon': 'play', 'sortOrder': 4},
    {'id': 'cat-scripts', 'name': '脚本增强', 'slug': 'scripts',
     'description': '定时任务、自动签到与基于 HTTP 的轻量自动化。', 'icon': 'terminal', 'sortOrder': 5},
    {'id': 'cat-apple', 'name': 'Apple 服务', 'slug': 'apple',
     'description': '改写 Apple 网络请求：Siri、地图、天气、News、TestFlight 等区域与功能开放。', 'icon': 'apple', 'sortOrder': 6},
    {'id': 'cat-subs', 'name': '字幕翻译', 'slug': 'subs',
     'description': '为流媒体自动挂载双语字幕，或翻译页面内容。', 'icon': 'subtitles', 'sortOrder': 7},
    {'id': 'cat-rules', 'name': '规则分流', 'slug': 'rules',
     'description': '补充域名规则、策略组与更细粒度的分流判断。', 'icon': 'waypoints', 'sortOrder': 6},
    {'id': 'cat-privacy', 'name': '隐私防护', 'slug': 'privacy',
     'description': '阻断设备指纹、追踪像素与遥测上报。', 'icon': 'eyeoff', 'sortOrder': 7},
    {'id': 'cat-tools', 'name': '网络工具', 'slug': 'tools',
     'description': 'IP 信息、流媒体解锁与网络诊断类模块。', 'icon': 'globe', 'sortOrder': 8},
]

# Modules that are clearly more than ad blocking, keyed by slug. Kept small on
# purpose: guessing from the file name produced more noise than signal.
TOOL_SLUGS = {'dns', 'dns-lite', 'ipinfo', 'jichang', 'streaming', 'netcheck',
              'cloudflare-speedtest', 'speedtest'}

SETTINGS = {
    'contactTelegram': 'https://t.me/Xzhou_Xz',
    'siteName': 'Surge Modules',
    'tagline': '让 Surge 模块发现更简单',
    'description': '一个独立的 Surge 模块索引平台：浏览、搜索、收藏与分发模块，查看原始配置与版本记录。',
    'locale': 'zh-CN',
    'version': '2.0.0',
    'perPageDefault': 24,
    'perPageMax': 60,
    'proxyBase': PROXY_BASE,
}


def name_key(name):
    """Same normalisation as src/lib/sameName.ts — keep the two in sync."""
    import re as _re
    n = (name or '').lower()
    n = _re.sub(r'[（(][^）)]*[）)]', '', n)
    n = _re.sub(r'[\s·・,，.。:：\-—_/\\|]+', '', n)
    return n.strip()


def category_for(rec, auto=None):
    # Auto-classification (content-derived) wins over the stored value, which
    # was a single coarse bucket for almost everything.
    if auto and rec['slug'] in auto:
        return auto[rec['slug']]
    cat = (rec.get('category') or '').lower()
    if not cat and rec['slug'] in TOOL_SLUGS:
        return 'tools'
    if not cat:
        return 'adblock'
    valid = {c['slug'] for c in CATEGORIES}
    return cat if cat in valid else 'adblock'


MAX_VERSIONS = 8

# How much a recorded change actually tells the reader.
KIND_RANK = {'': 0, 'no-visible-change': 1, 'version-only': 2,
             'script-updated': 3, 'content': 4}



def recent_events(events, limit=8):
    """Newest-first history rows, without repeats of the same day+kind.

    A module imported twice or synced twice records two identical events; the
    detail sheet would then show the same line twice, which reads like two
    separate updates.
    """
    out = []
    for event in reversed(events):
        change = event.get('change') or {}
        key = (str(event.get('at') or '')[:10],
               event.get('note') or change.get('kind') or event.get('type'))
        if out and key == out[-1][0]:
            continue
        out.append((key, event))
        if len(out) >= limit:
            break
    return [e for _, e in out]


def version_rows(slug, rec, history, notes=None):
    """History events -> the version list the changelog page renders.

    Only facts we actually recorded: when the change happened, the version the
    file declared, and the per-section line diff computed against the previous
    file. Older events predate that tracking, so they are emitted without a
    diff rather than with an invented summary.
    """
    events = [e for e in (history.get(slug) or [])
              if e.get('at') and e.get('type') != 'removed']
    rows = []
    for event in reversed(events[-MAX_VERSIONS:]):
        change = event.get('change') or {}
        rows.append({
            'version': event.get('version') or '',
            'releasedAt': event['at'],
            'type': event.get('type', 'content'),
            'fromVersion': change.get('fromVersion') or '',
            'kind': change.get('kind') or ('added' if event.get('type') == 'added' else ''),
            'added': change.get('added', 0),
            'removed': change.get('removed', 0),
            'sections': change.get('sections') or {},
            'scripts': change.get('scripts') or [],
            # A human sentence: the publisher's commit message, or a note the
            # site owner wrote for this exact version.
            'note': ((notes or {}).get(slug, {}).get(event.get('version') or '')
                     or event.get('note') or change.get('note') or ''),
            'changelog': '',
        })
    # A row with neither a version nor a diff only carries a timestamp; the
    # same release is already represented by the row beside it.
    informative = [r for r in rows
                   if r['version'] or r['kind'] or r['sections'] or r.get('scripts')]
    if informative:
        rows = informative

    # The same release can be recorded twice: once by the sync run that saw the
    # new blob and once by a backfill that read the same commit upstream. Keep
    # the newer timestamp, but never lose the only diff we have.
    collapsed = []
    for row in rows:
        prev = collapsed[-1] if collapsed else None
        # An event without a parsed version is the same release as the next row
        # whenever that row carries the catalogue version (the sync copy and the
        # backfilled copy of one commit).
        same = bool(prev) and (
            (row['version'] and row['version'] == prev['version'])
            or (not prev['version'] and row['version'] == rec['version'])
        )
        if same:
            if not prev['sections'] and row['sections']:
                for key in ('sections', 'added', 'removed'):
                    prev[key] = row[key]
            if not prev.get('scripts') and row.get('scripts'):
                prev['scripts'] = row['scripts']
            if not prev.get('note') and row.get('note'):
                prev['note'] = row['note']
            # Both copies describe the same release; keep the more specific
            # label ("version changed, body identical" beats "nothing seen").
            if KIND_RANK.get(row.get('kind'), 0) > KIND_RANK.get(prev.get('kind'), 0):
                prev['kind'] = row['kind']
                prev['fromVersion'] = prev['fromVersion'] or row.get('fromVersion', '')
            if not prev['version']:
                prev['version'] = row['version']
            continue
        collapsed.append(row)
    rows = collapsed

    # The catalogue row is the authority for the current version and its date:
    # history can lag when a module was touched outside the sync run. A module
    # with no #!version= header parses as the same default both sides, so an
    # empty recorded version is filled in rather than becoming a second row.
    if not rows:
        rows = [{
            'version': rec['version'], 'releasedAt': rec['updatedAt'],
            'type': 'content', 'fromVersion': '', 'kind': '',
            'added': 0, 'removed': 0, 'sections': {}, 'scripts': [],
            'note': '', 'changelog': '',
        }]
    elif not rows[0]['version']:
        rows[0]['version'] = rec['version']
        rows[0]['releasedAt'] = rec['updatedAt']
    elif rows[0]['version'] == rec['version']:
        rows[0]['releasedAt'] = rec['updatedAt']
    return rows[:MAX_VERSIONS]


def ruleset_stats(state_dir):
    """Count of synced rule sets — the home page shows it instead of last update."""
    try:
        rs = json.load(open(os.path.join(state_dir, 'rulesets.json')))
        return {'count': len(rs.get('items', [])), 'sources': len(rs.get('sources', []))}
    except Exception:
        return {'count': 0, 'sources': 0}


def main():
    if not os.path.exists(STATE):
        print(f'! 缺少 {STATE}', file=sys.stderr)
        return 1
    catalogue = json.load(open(STATE))
    # Auto-classification output (scripts/classify.py); falls back to the
    # stored category when a module has not been classified yet.
    enrich = {}
    enrich_path = os.path.join(os.path.dirname(STATE), 'enrich.json')
    if os.path.exists(enrich_path):
        enrich = json.load(open(enrich_path))

    notes = {}
    notes_path = os.path.join(os.path.dirname(STATE), 'notes.json')
    if os.path.exists(notes_path):
        notes = json.load(open(notes_path))

    history = {}
    history_path = os.path.join(os.path.dirname(STATE), 'history.json')
    if os.path.exists(history_path):
        history = json.load(open(history_path))

    health = {}
    health_path = os.path.join(os.path.dirname(STATE), 'health.json')
    if os.path.exists(health_path):
        health = json.load(open(health_path))

    auto_cat = {}
    auto_path = os.path.join(os.path.dirname(STATE), 'categories.json')
    if os.path.exists(auto_path):
        auto_cat = json.load(open(auto_path))

    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.join(OUT, 'details'), exist_ok=True)
    os.makedirs(DIST_RAW, exist_ok=True)

    # Copy only modules that are still in the catalogue: an upstream removal
    # must actually disappear from the site, not linger as an orphan file.
    # Hidden (broken) modules must not keep a working /m/ URL either: an old
    # bookmark would still install a module that silently does nothing.
    keep_slugs = set(catalogue.keys()) - {
        slug for slug, rec in health.items() if rec.get('status') == 'broken'}
    # Stale copies from earlier builds have to go too, otherwise a hidden
    # module keeps answering 200 on /m/<slug>.sgmodule forever.
    for f in os.listdir(DIST_RAW):
        if f.endswith('.sgmodule') and f[:-9] not in keep_slugs:
            os.remove(os.path.join(DIST_RAW, f))
    for f in os.listdir(RAW_DIR):
        if not f.endswith('.sgmodule'):
            continue
        if f[:-9] not in keep_slugs:
            continue
        src = os.path.join(RAW_DIR, f)
        dst = os.path.join(DIST_RAW, f)
        if not os.path.exists(dst) or os.path.getmtime(src) > os.path.getmtime(dst):
            with open(src, 'rb') as fi, open(dst, 'wb') as fo:
                fo.write(fi.read())

    cat_by_slug = {c['slug']: c for c in CATEGORIES}
    counts = {}

    missing_raw = [rec['slug'] for rec in catalogue.values()
                   if not os.path.exists(os.path.join(RAW_DIR, f"{rec['slug']}.sgmodule"))]
    if missing_raw:
        # A module without its file produces a 404 install link and (worse) an
        # HTML fallback page — drop it from the catalogue feed instead.
        print(f'! 缺少 raw 文件 {len(missing_raw)} 个，已跳过：{missing_raw[:5]}')

    # Prune raw files whose module is gone (they would never be served).
    for f in os.listdir(RAW_DIR):
        if f.endswith('.sgmodule') and f[:-9] not in set(catalogue.keys()):
            os.remove(os.path.join(RAW_DIR, f))

    modules = []
    # Broken modules stay in the catalogue (so the daily probe keeps watching
    # them) but are not published: a module that installs and silently does
    # nothing is worse than one that is simply absent. When upstream fixes the
    # script, the next health run flips it back to ok and it reappears.
    # `streak` is how many consecutive nightly runs found the script gone. It is
    # a second fence on top of check_health.py: an old health.json, a hand edit
    # or a single bad probe must never hide a module on its own.
    HIDE_AFTER_RUNS = 2
    hidden = {slug for slug, rec in health.items()
              if rec.get('status') == 'broken'
              and (rec.get('streak') if rec.get('streak') is not None else HIDE_AFTER_RUNS) >= HIDE_AFTER_RUNS}
    versions_by_slug = {}
    for rec in catalogue.values():
        if rec['slug'] in set(missing_raw) or rec['slug'] in hidden:
            continue
        cslug = category_for(rec, auto_cat)
        vers = version_rows(rec['slug'], rec, history, notes)
        versions_by_slug[rec['slug']] = vers
        cat = cat_by_slug[cslug]
        counts[cslug] = counts.get(cslug, 0) + 1
        modules.append({
            'id': f"mod-{rec['slug']}",
            'slug': rec['slug'],
            'name': rec['name'],
            # The summary always holds the display text: either the upstream
            # description with its leading "v1.30：" changelog marker stripped, or
            # a generated line for the ~880 modules whose upstream description is
            # just "某些APP要清除缓存…" boilerplate.
            'description': ((enrich.get(rec['slug']) or {}).get('summary')
                            or rec['description']),
            'author': rec['author'],
            'category': {'id': cat['id'], 'name': cat['name'], 'slug': cat['slug']},
            'tags': (enrich.get(rec['slug']) or {}).get('tags', []),
            'version': rec['version'],
            'updatedAt': rec['updatedAt'],
            # latest release change lives in /data/changes.json so the full
            # catalogue stays small; the client joins it only on /updates.
            # rawUrl is derived from slug in the client (same PROXY_BASE).
            'repositoryUrl': f"https://github.com/{rec['repo']}",
            'isFeatured': False,
            # 'ok' | 'broken' | 'unknown' — 'broken' means at least one
            # script-path in the module no longer resolves.
            'health': (health.get(rec['slug']) or {}).get('status', 'unknown'),
            # why a broken script is gone: upstream deleted the file, the whole
            # repo disappeared, or it is hosted outside GitHub.
            'healthReason': (health.get(rec['slug']) or {}).get('reason'),
            # pinyin index for the search box (jingdong → 京东)
            'py': (enrich.get(rec['slug']) or {}).get('pinyin') or None,
            # true when the module declares a [Panel] section (Surge renders it
            # as a dashboard card). Parsed from the file, not from the name.
            'hasPanel': bool((enrich.get(rec['slug']) or {}).get('panel')),
        })

    modules.sort(key=lambda m: m['updatedAt'], reverse=True)

    # Same-title modules across repos (jd / jd-2 / jd-3 …). Computed here so the
    # client never has to group 1200 records on every render.
    groups = {}
    for mod in modules:
        groups.setdefault(name_key(mod['name']), []).append(mod['slug'])
    for mod in modules:
        siblings = groups.get(name_key(mod['name']), [])
        mod['dupe'] = max(0, len(siblings) - 1)

    # Empty categories would render as dead chips — hide them.
    categories = [{
        'id': c['id'], 'name': c['name'], 'slug': c['slug'],
        'description': c['description'], 'icon': c['icon'],
        'sortOrder': c['sortOrder'], 'moduleCount': counts.get(c['slug'], 0),
    } for c in CATEGORIES if counts.get(c['slug'], 0) > 0]

    settings = dict(SETTINGS)
    settings['totalVersions'] = len(modules)
    settings['sourceCount'] = len({r['repo'] for r in catalogue.values()})

    json.dump(modules, open(f'{OUT}/modules.json', 'w'), ensure_ascii=False, separators=(',', ':'))

    # Release change details are only needed by /updates; keeping them out of
    # modules.json cuts ~26% off the catalogue every page has to download.
    changes = {}
    for mod in modules:
        vers = versions_by_slug.get(mod['slug']) or []
        if vers:
            changes[mod['slug']] = vers[0]
    json.dump(changes, open(f'{OUT}/changes.json', 'w'), ensure_ascii=False, separators=(',', ':'))

    # The landing page reads three counters, five update rows and six cards.
    # Serving that as its own file keeps the first screen from downloading the
    # whole catalogue (~125 KB gzipped) to show six cards.
    home = {
        'stats': {
            'modules': len(modules),
            'categories': len(categories),
            'authors': settings['sourceCount'],
            'versions': settings['totalVersions'],
            'lastUpdatedAt': modules[0]['updatedAt'] if modules else None,
        },
        'recent': modules[:5],
        'preview': modules[:6],
        'total': len(modules),
        'rulesets': ruleset_stats(os.path.dirname(STATE)),
    }
    json.dump(home, open(f'{OUT}/home.json', 'w'), ensure_ascii=False, separators=(',', ':'))

    json.dump(categories, open(f'{OUT}/categories.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(settings, open(f'{OUT}/settings.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump([], open(f'{OUT}/announcements.json', 'w'))
    write_public_status(os.path.dirname(STATE), f'{OUT}/status.json')


    # detail files: one per module, versions come from the state if present
    for rec, mod in zip(catalogue.values(), [m for m in modules]):
        pass
    for mod in modules:
        rec = catalogue[mod['slug']]
        detail = dict(mod)
        detail['rawUrl'] = f"{PROXY_BASE}/{mod['slug']}.sgmodule"
        vers = versions_by_slug.get(mod['slug']) or []
        detail['lastChange'] = vers[0] if vers else None
        # Every recorded revision with its own diff, newest first. The list used
        # to hold a single row with an empty changelog, which is why the update
        # feed could only repeat the module description.
        detail['versions'] = versions_by_slug.get(mod['slug']) or []
        detail['createdAt'] = rec['updatedAt']
        info = enrich.get(mod['slug']) or {}
        detail['tech'] = info.get('tech') or None
        detail['sameAs'] = [x for x in groups.get(name_key(mod['name']), []) if x != mod['slug']]
        detail['history'] = recent_events(history.get(mod['slug']) or [])
        json.dump(detail, open(f'{OUT}/details/{mod["slug"]}.json', 'w'),
                  ensure_ascii=False, separators=(',', ':'))

    # prune orphan detail files (removed modules)
    keep = {m['slug'] for m in modules}
    for f in os.listdir(os.path.join(OUT, 'details')):
        if f.endswith('.json') and f[:-5] not in keep:
            os.remove(os.path.join(OUT, 'details', f))

    print(f'模块 {len(modules)} · 分类 {len(categories)} · 来源 {settings["sourceCount"]}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
