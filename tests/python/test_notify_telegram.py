"""Rule set syncs deploy and commit state, but never produce Telegram posts."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('notify_telegram', ROOT / 'scripts' / 'notify_telegram.py')
notify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(notify)

RULESET = {
    'changed': 2,
    'added': [{'name': 'AI', 'source': 'repcz'}],
    'updated': [{'name': 'Apple', 'source': 'matrix', 'old_count': 1, 'count': 2}],
    'removed': [],
}


class NotifyRuleSetTest(unittest.TestCase):
    def test_ruleset_only_changes_do_not_build_a_message(self):
        message = notify.build_message(
            {'new': [], 'updated': [], 'removed': [], 'errors': []},
            total_modules=10,
            ruleset=RULESET,
            total_rulesets=618,
        )
        self.assertIsNone(message)

    def test_module_change_message_omits_ruleset_change_lines(self):
        message = notify.build_message(
            {
                'new': [{'name': '示例模块', 'repo': 'owner/repo', 'version': '1.0.0'}],
                'updated': [],
                'removed': [],
                'errors': [],
            },
            total_modules=10,
            ruleset=RULESET,
            total_rulesets=618,
        )
        self.assertIsNotNone(message)
        self.assertIn('示例模块', message)
        self.assertNotIn('新增规则集', message)
        self.assertNotIn('规则集更新', message)
        self.assertNotIn('规则集移除', message)


if __name__ == '__main__':
    unittest.main()
