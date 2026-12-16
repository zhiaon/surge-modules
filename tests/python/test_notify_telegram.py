"""Telegram announces new and removed modules/rule sets; updates stay quiet."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('notify_telegram', ROOT / 'scripts' / 'notify_telegram.py')
notify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(notify)

EMPTY = {'new': [], 'updated': [], 'removed': [], 'errors': []}
UPDATED_MODULE = {'name': '旧更新模块', 'repo': 'owner/repo', 'from_version': '1', 'version': '2'}
REMOVED_MODULE = {'name': '旧下架模块', 'slug': 'old', 'repo': 'owner/old', 'reason': 'upstream-removed'}
REMOVED_RULESET = {'name': 'Old Set', 'source': 'sukka'}
ADDED_RULESET = {'name': 'AI 规则集', 'source': 'repcz'}
UPDATED_RULESET = {'name': 'Apple', 'source': 'matrix', 'old_count': 1, 'count': 2}


class NotifyRuleSetTest(unittest.TestCase):
    def test_module_and_ruleset_updates_do_not_post(self):
        report = {'new': [], 'updated': [UPDATED_MODULE], 'removed': [], 'errors': []}
        ruleset = {'added': [], 'updated': [UPDATED_RULESET], 'removed': []}
        self.assertIsNone(notify.build_message(report, total_modules=10, ruleset=ruleset, total_rulesets=618))

    def test_removed_module_posts_with_reason(self):
        report = {'new': [], 'updated': [UPDATED_MODULE], 'removed': [REMOVED_MODULE], 'errors': []}
        message = notify.build_message(report, total_modules=10, total_rulesets=618)
        self.assertIsNotNone(message)
        self.assertIn('已下架 1 个', message)
        self.assertIn('旧下架模块', message)
        self.assertIn('上游已删除', message)
        self.assertNotIn('旧更新模块', message)
        self.assertNotIn('模块更新', message)

    def test_removed_ruleset_posts_without_update_lines(self):
        ruleset = {'added': [], 'updated': [UPDATED_RULESET], 'removed': [REMOVED_RULESET]}
        message = notify.build_message(EMPTY, total_modules=10, ruleset=ruleset, total_rulesets=618)
        self.assertIsNotNone(message)
        self.assertIn('规则集移除 1 个', message)
        self.assertIn('Old Set', message)
        self.assertNotIn('规则集更新', message)
        self.assertNotIn('Apple', message)

    def test_new_and_removed_items_post_but_updates_are_omitted(self):
        report = {'new': [{'name': '新模块', 'repo': 'owner/repo', 'version': '1.0.0'}],
                  'updated': [UPDATED_MODULE], 'removed': [REMOVED_MODULE], 'errors': []}
        ruleset = {'added': [ADDED_RULESET], 'updated': [UPDATED_RULESET], 'removed': [REMOVED_RULESET]}
        message = notify.build_message(report, total_modules=10, ruleset=ruleset, total_rulesets=618)
        self.assertIsNotNone(message)
        self.assertIn('新增模块 1 个', message)
        self.assertIn('已下架 1 个', message)
        self.assertIn('新增规则集 1 个', message)
        self.assertIn('规则集移除 1 个', message)
        self.assertIn('新模块', message)
        self.assertIn('AI 规则集', message)
        self.assertIn('旧下架模块', message)
        self.assertIn('Old Set', message)
        self.assertNotIn('旧更新模块', message)
        self.assertNotIn('模块更新', message)
        self.assertNotIn('规则集更新', message)


if __name__ == '__main__':
    unittest.main()
