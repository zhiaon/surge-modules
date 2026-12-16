"""Telegram only announces brand-new modules and newly added rule sets."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('notify_telegram', ROOT / 'scripts' / 'notify_telegram.py')
notify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(notify)

EMPTY = {'new': [], 'updated': [], 'removed': [], 'errors': []}
UPDATED_MODULE = {'name': '旧更新模块', 'repo': 'owner/repo', 'from_version': '1', 'version': '2'}
REMOVED_MODULE = {'name': '旧下架模块', 'slug': 'old', 'reason': 'upstream-removed'}
RULESET_WITH_CHANGES = {
    'changed': 3,
    'added': [{'name': 'AI 规则集', 'source': 'repcz'}],
    'updated': [{'name': 'Apple', 'source': 'matrix', 'old_count': 1, 'count': 2}],
    'removed': [{'name': 'Old Set', 'source': 'sukka'}],
}


class NotifyRuleSetTest(unittest.TestCase):
    def test_only_module_updates_or_removals_do_not_post(self):
        report = {'new': [], 'updated': [UPDATED_MODULE], 'removed': [REMOVED_MODULE], 'errors': []}
        self.assertIsNone(notify.build_message(report, total_modules=10, total_rulesets=618))

    def test_only_ruleset_updates_or_removals_do_not_post(self):
        ruleset = {'added': [], 'updated': RULESET_WITH_CHANGES['updated'],
                   'removed': RULESET_WITH_CHANGES['removed']}
        self.assertIsNone(notify.build_message(EMPTY, total_modules=10, ruleset=ruleset, total_rulesets=618))

    def test_new_ruleset_posts_but_lists_no_updates_or_removals(self):
        message = notify.build_message(EMPTY, total_modules=10, ruleset=RULESET_WITH_CHANGES, total_rulesets=618)
        self.assertIsNotNone(message)
        self.assertIn('新增规则集 1 个', message)
        self.assertIn('AI 规则集', message)
        self.assertNotIn('规则集更新', message)
        self.assertNotIn('规则集移除', message)
        self.assertNotIn('Apple', message)
        self.assertNotIn('Old Set', message)

    def test_new_module_and_new_ruleset_post_together_without_updates_or_removals(self):
        report = {'new': [{'name': '新模块', 'repo': 'owner/repo', 'version': '1.0.0'}],
                  'updated': [UPDATED_MODULE], 'removed': [REMOVED_MODULE], 'errors': []}
        message = notify.build_message(report, total_modules=10, ruleset=RULESET_WITH_CHANGES, total_rulesets=618)
        self.assertIsNotNone(message)
        self.assertIn('新增模块 1 个', message)
        self.assertIn('新增规则集 1 个', message)
        self.assertIn('新模块', message)
        self.assertIn('AI 规则集', message)
        self.assertNotIn('模块更新', message)
        self.assertNotIn('已下架', message)
        self.assertNotIn('旧更新模块', message)
        self.assertNotIn('旧下架模块', message)
        self.assertNotIn('规则集更新', message)
        self.assertNotIn('规则集移除', message)


if __name__ == '__main__':
    unittest.main()
