"""Every rule set gets a known category, and the obvious families stay put."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from ruleset_category import CATEGORY_IDS, category_for  # noqa: E402
from ruleset_desc import note_for  # noqa: E402


class RuleSetCategoryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.items = json.loads((ROOT / 'state' / 'rulesets.json').read_text(encoding='utf-8'))['items']
        cls.by_id = {x['id']: x for x in cls.items}

    def category(self, item_id):
        item = self.by_id[item_id]
        return category_for(item, note_for(item))

    def test_every_item_has_known_category(self):
        missing = [x['id'] for x in self.items if category_for(x, note_for(x)) not in CATEGORY_IDS]
        self.assertEqual(missing, [])

    def test_obvious_families_classify_consistently(self):
        cases = {
            'matrix:Netflix.list': 'media',
            'matrix:GitHub.list': 'services',
            'repcz:rules:AI.list': 'ai',
            'hotkids:Telegram.list': 'social',
            'hotkids:PayPal.list': 'crypto',
            'repcz:rules:Steam.list': 'game',
            'wenjuanduan:AppleProxy.list': 'apple',
            'loyalsoldier:domainset:direct': 'direct',
            'matrix:PROXY.list': 'proxy',
            'repcz:rules:Reject.list': 'adblock',
        }
        actual = {item_id: self.category(item_id) for item_id in cases}
        self.assertEqual(actual, cases)


if __name__ == '__main__':
    unittest.main()
