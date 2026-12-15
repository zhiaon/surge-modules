#!/usr/bin/env python3
"""List rule sets that still have no Chinese note in scripts/ruleset_desc.py.

Every card on /rules shows a Chinese one-liner saying what the set is for.
The build falls back to a placeholder when a note is missing (a sync can bring
in a new rule set at any hour), so this check is the reminder that a real note
is still owed. CI runs it after each sync as a warning; exit status is 1 when
something is missing unless --warn is given.

Usage:
  python3 scripts/check_ruleset_desc.py
  python3 scripts/check_ruleset_desc.py --warn --out /tmp/ruleset-missing-desc.json
"""
import argparse
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ruleset_desc import describe  # noqa: E402

DEFAULT_STATE = os.path.join(ROOT, 'state', 'rulesets.json')


def missing(items):
    return [x for x in items if not describe(x.get('id', ''))]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--state', default=DEFAULT_STATE)
    ap.add_argument('--warn', action='store_true', help='always exit 0')
    ap.add_argument('--out', help='write the missing ids to this JSON file')
    args = ap.parse_args()

    items = json.load(open(args.state)).get('items', [])
    miss = missing(items)
    print(f'规则集中文说明：{len(items) - len(miss)}/{len(items)}')
    for x in miss[:50]:
        print(f"  - {x.get('id')}  {x.get('name')}")
    if len(miss) > 50:
        print(f'  …另有 {len(miss) - 50} 个')
    if args.out:
        json.dump(
            [{'id': x.get('id'), 'name': x.get('name'), 'source': x.get('source'), 'file': x.get('file')} for x in miss],
            open(args.out, 'w'),
            ensure_ascii=False,
        )
    if miss and not args.warn:
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
