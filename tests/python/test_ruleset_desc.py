"""Every rule set has a Chinese note; curated notes win, and the hourly sync's
template note (state/ruleset_desc_auto.json) keeps a fresh upstream rule set
from blocking the deploy. Missing curated notes are reported by
scripts/check_ruleset_desc.py as CI warnings, not as a test failure."""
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

    def test_every_rule_set_has_a_note(self):
        # describe() 同时包含精选说明和同步生成的模板说明，两者都没有才算缺。
        missing = [x['id'] for x in self.items if not ruleset_desc.describe(x['id'])]
        self.assertEqual(missing, [], f'{len(missing)} sets have no note at all: {missing[:5]}')

    def test_notes_never_use_the_generic_rule_set_suffix(self):
        # 只约束人工精选的说明；模板说明取自上游名称，可能本来就带「规则集」。
        bad = [x['id'] for x in self.items
               if x['id'] in ruleset_desc.CURATED and '规则集' in (ruleset_desc.describe(x['id']) or '')]
        self.assertEqual(bad, [], f'{len(bad)} curated notes still say 规则集: {bad[:5]}')

    def test_new_sources_do_not_fall_back_to_placeholders(self):
        bad = [x['id'] for x in self.items
               if x['source'] in NEW_SOURCES and ruleset_desc.note_for(x) != ruleset_desc.describe(x['id'])]
        self.assertEqual(bad, [], f'{len(bad)} new-source notes are placeholders: {bad[:5]}')


if __name__ == '__main__':
    unittest.main()
