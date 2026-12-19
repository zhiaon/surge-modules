#!/usr/bin/env python3
"""state/rulesets.json → dist/data/rulesets.json.

The sync script keeps per-file blob SHAs for change detection; the browser
payload drops them. Run after vite build (which empties dist/).
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'state', 'rulesets.json')
HISTORY = os.path.join(ROOT, 'state', 'ruleset-history.json')
OUT = os.path.join(ROOT, 'dist', 'data', 'rulesets.json')
UPDATES_OUT = os.path.join(ROOT, 'dist', 'data', 'ruleset-updates.json')

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ruleset_desc import note_for  # noqa: E402
from ruleset_category import category_for  # noqa: E402


def main():
    if not os.path.exists(STATE):
        print('! 缺少 state/rulesets.json — 先跑 scripts/sync_rulesets.py', file=sys.stderr)
        return 1
    src = json.load(open(STATE))
    items = []
    for x in src.get('items', []):
        row = {k: v for k, v in x.items() if k != 'sha'}
        row['desc'] = note_for(x)
        row['category'] = category_for(x, row['desc'])
        items.append(row)
    payload = {
        'generatedAt': src.get('generatedAt'),
        'sources': src.get('sources', []),
        'items': items,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(payload, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))

    events = []
    if os.path.exists(HISTORY):
        try:
            loaded = json.load(open(HISTORY))
            if isinstance(loaded, list):
                events = loaded
        except Exception:
            events = []
    json.dump({'events': events}, open(UPDATES_OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'规则集 {len(items)} 条 · {os.path.getsize(OUT) // 1024} KB · {len(events)} 批更新')
    return 0


if __name__ == '__main__':
    sys.exit(main())
