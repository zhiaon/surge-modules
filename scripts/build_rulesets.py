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
OUT = os.path.join(ROOT, 'dist', 'data', 'rulesets.json')

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ruleset_desc import describe  # noqa: E402


def main():
    if not os.path.exists(STATE):
        print('! 缺少 state/rulesets.json — 先跑 scripts/sync_rulesets.py', file=sys.stderr)
        return 1
    src = json.load(open(STATE))
    items = []
    for x in src.get('items', []):
        row = {k: v for k, v in x.items() if k != 'sha'}
        note = describe(x.get('id', ''))
        if note:
            row['desc'] = note
        items.append(row)
    payload = {
        'generatedAt': src.get('generatedAt'),
        'sources': src.get('sources', []),
        'items': items,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(payload, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'规则集 {len(items)} 条 · {os.path.getsize(OUT) // 1024} KB')
    return 0


if __name__ == '__main__':
    sys.exit(main())
