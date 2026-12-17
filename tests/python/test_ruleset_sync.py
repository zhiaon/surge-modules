"""Regression: Sukka zero-size shells must not flap in and out of the ruleset list."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
import sync_rulesets as sr

FILE = {'name': 'stream_eu.conf', 'sha': 'zero-sha', 'type': 'file'}

ZERO = (
    '#########################################\n'
    "# Sukka's Ruleset - Stream Services IPs: Europe\n"
    '# Last Updated: 2026-12-17T15:29:00.182Z\n'
    '# Size: 0\n'
    '#########################################\n'
)
VALID = (
    '#########################################\n'
    "# Sukka's Ruleset - Stream Services IPs: Europe\n"
    '# Last Updated: 2026-12-17T15:29:00.182Z\n'
    '# Size: 42\n'
    '#########################################\n'
)
DEPRECATED = (
    '#########################################\n'
    "# Sukka's Ruleset - Deprecated\n"
    '# Size: 0\n'
    '#########################################\n'
)


def listing(path):
    return [FILE] if path.endswith('/ip') else []


class SukkaZeroShellTests(unittest.TestCase):
    def sync(self, head, previous=None):
        with patch.object(sr, 'gh_list', side_effect=lambda owner, repo, path, ref: listing(path)), \
             patch.object(sr, 'head_text', return_value=head) as head_mock:
            return sr.sync_sukka(previous or {}), head_mock

    def test_zero_size_file_is_never_added(self):
        items, _ = self.sync(ZERO)
        self.assertEqual(items, [])

    def test_valid_file_is_kept_with_its_count(self):
        items, _ = self.sync(VALID)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['id'], 'sukka:ip:stream_eu.conf')
        self.assertEqual(items[0]['name'], 'Stream Services IPs: Europe')
        self.assertEqual(items[0]['count'], 42)

    def test_deprecated_shell_is_never_added(self):
        items, _ = self.sync(DEPRECATED)
        self.assertEqual(items, [])

    def test_cached_zero_count_row_is_dropped(self):
        old = {'id': 'sukka:ip:stream_eu.conf', 'name': 'Stream Services IPs: Europe',
               'source': 'sukka', 'file': 'stream_eu.conf', 'count': 0, 'sha': 'zero-sha'}
        items, head_mock = self.sync(ZERO, {old['id']: old})
        self.assertEqual(items, [])
        head_mock.assert_not_called()

    def test_failed_header_fetch_keeps_the_previous_row(self):
        old = {'id': 'sukka:ip:stream_eu.conf', 'name': 'Stream Services IPs: Europe',
               'source': 'sukka', 'file': 'stream_eu.conf', 'count': 42, 'sha': 'old-sha'}
        items, _ = self.sync('', {old['id']: old})
        self.assertEqual(items, [old])

    def test_failed_header_fetch_without_previous_row_adds_nothing(self):
        items, _ = self.sync('')
        self.assertEqual(items, [])


if __name__ == '__main__':
    unittest.main()
