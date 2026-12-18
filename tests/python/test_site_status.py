import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
from site_status import (LINK_FILE, RULESET_SCAN_FILE, SCAN_FILE, record_links,
                         record_ruleset_scan, record_scan, write_public_status)

A = '2026-12-12T12:00:00Z'
B = '2026-12-12T13:00:00Z'
C = '2026-12-12T19:00:00Z'


def report(*, added=0, updated=0, removed=0, errors=()):
    return {'new': [{'private': 'do not publish'}] * added,
            'updated': [None] * updated, 'removed': [None] * removed,
            'errors': list(errors)}


class SiteStatusTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.state = Path(temp.name)

    def snapshot(self):
        output = self.state / 'status.json'
        write_public_status(self.state, output)
        return json.loads(output.read_text())

    def test_legacy_state_does_not_create_fake_times(self):
        (self.state / 'health.json').write_text(json.dumps({'slug': {'checked': A}}))
        self.assertEqual(self.snapshot(), {'schemaVersion': 1, 'upstream': None, 'rulesets': None, 'links': None})

    def test_zero_change_advances_success_timestamp(self):
        record_scan(self.state, report(added=2, updated=3, removed=1), A)
        before = self.snapshot()['upstream']
        self.assertEqual(before['lastSuccess'], {'completedAt': A, 'added': 2, 'updated': 3, 'removed': 1})
        record_scan(self.state, report(), B)
        self.assertEqual(self.snapshot()['upstream'], {
            'attemptedAt': B, 'hadErrors': False,
            'lastSuccess': {'completedAt': B, 'added': 0, 'updated': 0, 'removed': 0},
        })

    def test_errors_preserve_last_success_and_hide_details(self):
        record_scan(self.state, report(added=2), A)
        record_scan(self.state, report(added=9, errors=['private URL and upstream name']), B)
        self.assertEqual(self.snapshot()['upstream'], {
            'attemptedAt': B, 'hadErrors': True,
            'lastSuccess': {'completedAt': A, 'added': 2, 'updated': 0, 'removed': 0},
        })
        self.assertNotIn('private', (self.state / SCAN_FILE).read_text())

    def test_first_error_has_no_previous_success(self):
        record_scan(self.state, report(errors=['private']), B)
        self.assertEqual(self.snapshot()['upstream'], {
            'attemptedAt': B, 'hadErrors': True, 'lastSuccess': None,
        })

    def test_independent_health_snapshot_filters_url_details(self):
        record_scan(self.state, report(), A)
        record_links(self.state, {'a': 'gone', 'b': 'unknown', 'c': 'ok'},
                     at=C, relative_refs=4, missing_files=5)
        data = self.snapshot()
        self.assertEqual(data['upstream']['lastSuccess']['completedAt'], A)
        self.assertEqual(data['links'], {'completedAt': C, 'checked': 3, 'missing': 1,
                                         'inconclusive': 1, 'relativeRefs': 4, 'missingFiles': 5,
                                         'hiddenMissing': 0})

    def test_hidden_module_failures_are_reported_separately(self):
        record_links(self.state, {'a': 'gone', 'b': 'ok'},
                     at=C, relative_refs=0, missing_files=0, hidden_missing=7)
        links = self.snapshot()['links']
        self.assertEqual(links['missing'], 1)
        self.assertEqual(links['hiddenMissing'], 7)

    def test_missing_hidden_field_defaults_to_zero(self):
        (self.state / LINK_FILE).write_text(json.dumps({
            'completedAt': C, 'checked': 2, 'missing': 1, 'inconclusive': 0,
            'relativeRefs': 0, 'missingFiles': 0,
        }))
        self.assertEqual(self.snapshot()['links']['hiddenMissing'], 0)

    def test_invalid_record_does_not_hide_independent_snapshot(self):
        record_scan(self.state, report(), A)
        (self.state / LINK_FILE).write_text('{ invalid JSON')
        data = self.snapshot()
        self.assertIsNotNone(data['upstream'])
        self.assertIsNone(data['links'])

    def ruleset_report(self, *, added=0, updated=0, removed=0, errors=()):
        return {'added': [{'private': 'do not publish'}] * added, 'updated': [None] * updated,
                'removed': [None] * removed, 'errors': list(errors)}

    def test_ruleset_scan_records_totals_and_zero_change_runs(self):
        record_ruleset_scan(self.state, self.ruleset_report(added=1, updated=2, removed=1), A,
                            total=612, sources=11)
        self.assertEqual(self.snapshot()['rulesets'], {
            'attemptedAt': A, 'hadErrors': False,
            'lastSuccess': {'completedAt': A, 'added': 1, 'updated': 2, 'removed': 1,
                            'total': 612, 'sources': 11},
        })
        record_ruleset_scan(self.state, self.ruleset_report(), B, total=613, sources=11)
        self.assertEqual(self.snapshot()['rulesets'], {
            'attemptedAt': B, 'hadErrors': False,
            'lastSuccess': {'completedAt': B, 'added': 0, 'updated': 0, 'removed': 0,
                            'total': 613, 'sources': 11},
        })

    def test_ruleset_errors_preserve_last_success_and_hide_details(self):
        record_ruleset_scan(self.state, self.ruleset_report(updated=2), A, total=612, sources=11)
        record_ruleset_scan(self.state, self.ruleset_report(added=9, errors=['private upstream name']), B,
                            total=613, sources=11)
        self.assertEqual(self.snapshot()['rulesets'], {
            'attemptedAt': B, 'hadErrors': True,
            'lastSuccess': {'completedAt': A, 'added': 0, 'updated': 2, 'removed': 0,
                            'total': 612, 'sources': 11},
        })
        self.assertNotIn('private', (self.state / RULESET_SCAN_FILE).read_text())

    def test_ruleset_first_error_has_no_previous_success(self):
        record_ruleset_scan(self.state, self.ruleset_report(errors=['private']), B, total=612, sources=11)
        self.assertEqual(self.snapshot()['rulesets'], {
            'attemptedAt': B, 'hadErrors': True, 'lastSuccess': None,
        })

    def test_ruleset_snapshot_is_independent_of_other_records(self):
        record_scan(self.state, report(), A)
        (self.state / RULESET_SCAN_FILE).write_text('{ invalid JSON')
        data = self.snapshot()
        self.assertIsNotNone(data['upstream'])
        self.assertIsNone(data['rulesets'])
        self.assertIsNone(data['links'])

    def test_export_is_an_allowlist(self):
        (self.state / LINK_FILE).write_text(json.dumps({
            'completedAt': C, 'checked': 1, 'missing': 0, 'inconclusive': 0,
            'relativeRefs': 0, 'missingFiles': 0, 'errorDetail': 'secret',
        }))
        self.assertNotIn('secret', json.dumps(self.snapshot()))


if __name__ == '__main__':
    unittest.main()
