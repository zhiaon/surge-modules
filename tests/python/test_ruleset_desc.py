"""Every rule set has a curated Chinese note, with no generic suffix."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
import ruleset_desc  # noqa: E402

NEW_SOURCES = {'repcz', 'hotkids', 'geekdada', 'nyora', 'deezertidal'}


class RuleSetDescTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.items = json.loads((ROOT / 'state' / 'rulesets.json').read_text(encoding='utf-8'))['items']

    def test_every_rule_set_has_a_curated_note(self):
        missing = [x['id'] for x in self.items if x['id'] not in ruleset_desc.CURATED]
        self.assertEqual(missing, [], f'{len(missing)} sets have no curated note: {missing[:5]}')

    def test_notes_never_use_the_generic_rule_set_suffix(self):
        bad = [x['id'] for x in self.items if '规则集' in (ruleset_desc.describe(x['id']) or '')]
        self.assertEqual(bad, [], f'{len(bad)} notes still say 规则集: {bad[:5]}')

    def test_new_sources_do_not_fall_back_to_placeholders(self):
        bad = [x['id'] for x in self.items
               if x['source'] in NEW_SOURCES and ruleset_desc.note_for(x) != ruleset_desc.describe(x['id'])]
        self.assertEqual(bad, [], f'{len(bad)} new-source notes are placeholders: {bad[:5]}')


if __name__ == '__main__':
    unittest.main()
