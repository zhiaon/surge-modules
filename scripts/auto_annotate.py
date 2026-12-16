#!/usr/bin/env python3
"""Template-generated Chinese notes for rule sets that arrive without one.

Runs in the hourly sync right after sync_rulesets.py: any rule set whose id is
not in the curated table (scripts/ruleset_desc.py CURATED) gets a plain line
built from its own name, stored in state/ruleset_desc_auto.json.
ruleset_desc.py merges that file into DESC, curated notes still win.

No model involved — the template only uses the item's name:

    广告识别规则集        -> 广告识别规则集
    Perplexity           -> Perplexity

Usage:
  python3 scripts/auto_annotate.py
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'state', 'rulesets.json')
AUTO = os.path.join(ROOT, 'state', 'ruleset_desc_auto.json')

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ruleset_desc import CURATED  # noqa: E402

CJK = re.compile(r'[\u4e00-\u9fff]')


def template_note(item):
    name = (item.get('name') or item.get('file') or '').strip()
    if not name:
        return ''
    if CJK.search(name) or name.endswith('规则集'):
        return name
    return name


def main():
    items = json.load(open(STATE)).get('items', [])
    auto = {}
    if os.path.exists(AUTO):
        try:
            auto = json.load(open(AUTO))
        except Exception:
            auto = {}

    added = 0
    for x in items:
        item_id = x.get('id', '')
        if not item_id or item_id in CURATED:
            # A curated note always supersedes an earlier template line.
            auto.pop(item_id, None)
            continue
        if item_id in auto:
            continue
        note = template_note(x)
        if note:
            auto[item_id] = note
            added += 1
            print(f'  + {item_id} → {note}')

    # drop notes for rule sets that are gone
    ids = {x.get('id') for x in items}
    for stale in [k for k in auto if k not in ids]:
        del auto[stale]

    json.dump(auto, open(AUTO, 'w'), ensure_ascii=False, indent=1, sort_keys=True)
    print(f'规则集模板注释：新增 {added} 条，共 {len(auto)} 条自动注释')
    return 0


if __name__ == '__main__':
    sys.exit(main())
