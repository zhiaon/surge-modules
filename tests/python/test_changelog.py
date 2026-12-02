"""Release diffs and the version list the changelog renders.

Both halves have to stay honest: a diff is only emitted when two real revisions
were compared, and a version row without a recorded diff must not borrow the
module description or invent sections.
"""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))

from module_diff import change_record, diff_sections, parse_sections, parse_version  # noqa: E402
import commit_note  # noqa: E402
import script_refs  # noqa: E402
import build_data  # noqa: E402

OLD = """#!name=示例
#!version=1.0.0
[Rule]
DOMAIN-SUFFIX,a.com,REJECT
DOMAIN-SUFFIX,b.com,REJECT
[Script]
http-response ^https://x script-path=https://e.com/a.js
[MITM]
hostname = x.com
"""

NEW = """#!name=示例
#!version=1.0.1
[Rule]
DOMAIN-SUFFIX,b.com,REJECT
DOMAIN-SUFFIX,c.com,REJECT
[Script]
http-response ^https://x script-path=https://e.com/b.js
[MITM]
hostname = x.com, y.com
"""


class SectionDiffTest(unittest.TestCase):
    def test_parse_ignores_blank_and_comment_lines(self):
        sections = parse_sections(OLD)
        self.assertEqual(sections['Rule'], {'DOMAIN-SUFFIX,a.com,REJECT', 'DOMAIN-SUFFIX,b.com,REJECT'})
        self.assertEqual(sections['MITM'], {'hostname = x.com'})

    def test_diff_counts_per_section(self):
        diff = diff_sections(OLD, NEW)
        self.assertEqual(diff['sections']['Rule'], {'added': 1, 'removed': 1})
        self.assertEqual(diff['sections']['Script'], {'added': 1, 'removed': 1})
        self.assertEqual(diff['sections']['MITM'], {'added': 1, 'removed': 1})
        self.assertEqual(diff['added'], 3)
        self.assertEqual(diff['removed'], 3)

    def test_comment_only_edit_is_not_a_content_change(self):
        rec = change_record(OLD, OLD + '\n# 只加了注释\n', '1.0.0', '1.0.0')
        self.assertEqual(rec['kind'], 'no-visible-change')
        self.assertEqual(rec['sections'], {})

    def test_version_bump_without_body_change_is_labelled(self):
        bumped = OLD.replace('#!version=1.0.0', '#!version=1.0.1')
        rec = change_record(OLD, bumped, '1.0.0', '1.0.1')
        self.assertEqual(rec['kind'], 'version-only')

    def test_content_change_carries_both_versions(self):
        rec = change_record(OLD, NEW, '1.0.0', '1.0.1')
        self.assertEqual(rec['kind'], 'content')
        self.assertEqual(rec['fromVersion'], '1.0.0')
        self.assertEqual(rec['version'], '1.0.1')
        self.assertEqual(parse_version(NEW), '1.0.1')


class VersionRowsTest(unittest.TestCase):
    REC = {'slug': 'demo', 'version': '1.2.0', 'updatedAt': '2026-12-02T00:00:00Z'}

    def rows(self, history):
        return build_data.version_rows('demo', self.REC, history)

    def test_no_history_yields_one_row_without_a_diff(self):
        rows = self.rows({})
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['version'], '1.2.0')
        self.assertEqual(rows[0]['sections'], {})

    def test_recorded_change_is_preserved_newest_first(self):
        history = {'demo': [
            {'at': '2026-11-01T00:00:00Z', 'type': 'content', 'version': '1.1.0',
             'change': {'version': '1.1.0', 'fromVersion': '1.0.0',
                        'added': 2, 'removed': 0, 'sections': {'Rule': {'added': 2, 'removed': 0}},
                        'kind': 'content'}},
            {'at': '2026-11-02T00:00:00Z', 'type': 'content', 'version': '1.2.0',
             'change': {'version': '1.2.0', 'fromVersion': '1.1.0',
                        'added': 0, 'removed': 1, 'sections': {'MITM': {'added': 0, 'removed': 1}},
                        'kind': 'content'}},
        ]}
        rows = self.rows(history)
        self.assertEqual([r['version'] for r in rows], ['1.2.0', '1.1.0'])
        self.assertEqual(rows[0]['sections'], {'MITM': {'added': 0, 'removed': 1}})
        # The catalogue date wins for the row it describes.
        self.assertEqual(rows[0]['releasedAt'], '2026-12-02T00:00:00Z')

    def test_head_without_version_adopts_catalogue_version(self):
        history = {'demo': [{'at': '2026-11-30T00:00:00Z', 'type': 'content', 'version': '',
                             'change': {'added': 1, 'removed': 0,
                                        'sections': {'Script': {'added': 1, 'removed': 0}},
                                        'kind': 'content'}}]}
        rows = self.rows(history)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['version'], '1.2.0')
        self.assertEqual(rows[0]['sections'], {'Script': {'added': 1, 'removed': 0}})

    def test_one_release_seen_twice_collapses_into_one_row(self):
        # The sync run records the blob, the backfill reads the same commit; the
        # newer copy carries no diff but the older one is labelled version-only.
        history = {'demo': [
            {'at': '2026-11-29T00:00:00Z', 'type': 'content', 'version': '1.2.0',
             'change': {'version': '1.2.0', 'fromVersion': '1.1.0', 'added': 0,
                        'removed': 0, 'sections': {}, 'kind': 'version-only'}},
            {'at': '2026-11-30T00:00:00Z', 'type': 'content'},
        ]}
        rows = self.rows(history)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['version'], '1.2.0')
        self.assertEqual(rows[0]['kind'], 'version-only')
        self.assertEqual(rows[0]['releasedAt'], '2026-12-02T00:00:00Z')

    def test_empty_rows_do_not_pad_the_timeline(self):
        history = {'demo': [
            {'at': '2026-11-29T00:00:00Z', 'type': 'content', 'version': '1.2.0',
             'change': {'version': '1.2.0', 'fromVersion': '1.1.0', 'added': 1,
                        'removed': 0, 'sections': {'Rule': {'added': 1, 'removed': 0}},
                        'kind': 'content'}},
            {'at': '2026-11-30T00:00:00Z', 'type': 'content'},
        ]}
        rows = self.rows(history)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['version'], '1.2.0')

    def test_same_version_split_by_an_empty_event_still_collapses(self):
        history = {'demo': [
            {'at': '2026-11-28T00:00:00Z', 'type': 'content', 'version': '1.2.0',
             'change': {'version': '1.2.0', 'fromVersion': '1.1.0', 'added': 0,
                        'removed': 0, 'sections': {}, 'kind': 'version-only'}},
            {'at': '2026-11-29T00:00:00Z', 'type': 'content'},
            {'at': '2026-11-30T00:00:00Z', 'type': 'content', 'version': '1.2.0',
             'change': {'version': '1.2.0', 'fromVersion': '1.1.0', 'added': 0,
                        'removed': 0, 'sections': {}, 'kind': 'no-visible-change'}},
        ]}
        rows = self.rows(history)
        self.assertEqual(len(rows), 1)
        # the specific label wins over "nothing observed"
        self.assertEqual(rows[0]['kind'], 'version-only')

    def test_removed_events_are_not_versions(self):
        history = {'demo': [{'at': '2026-11-30T00:00:00Z', 'type': 'removed'}]}
        rows = self.rows(history)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['version'], '1.2.0')


class ScriptRefsTest(unittest.TestCase):
    MODULE = """[Script]
a = type=generic,script-path=https://raw.example.com/a.js
b = type=generic,script-path=https://raw.example.com/a.js
c = type=generic,script-path=relative/local.js
"""

    def test_only_absolute_unique_urls(self):
        self.assertEqual(script_refs.urls(self.MODULE), ['https://raw.example.com/a.js'])

    def test_first_sighting_records_without_claiming_a_change(self):
        cache = {}
        self.assertEqual(script_refs.changed(self.MODULE, cache, lambda u: 'h1'), [])
        self.assertEqual(cache, {'https://raw.example.com/a.js': 'h1'})

    def test_hash_move_is_reported(self):
        cache = {'https://raw.example.com/a.js': 'h1'}
        rows = script_refs.changed(self.MODULE, cache, lambda u: 'h2')
        self.assertEqual(rows, [{'name': 'a.js', 'url': 'https://raw.example.com/a.js'}])

    def test_line_diff_keeps_the_changed_lines(self):
        old = "a\nsubtitle = '签到成功';\nb\n"
        new = "a\nsubtitle = '';\nb\n"
        d = script_refs.line_diff(old, new)
        self.assertEqual((d['added'], d['removed']), (1, 1))
        self.assertEqual(d['samples'][0], {'op': '-', 'text': "subtitle = '签到成功';"})
        self.assertEqual(d['samples'][1], {'op': '+', 'text': "subtitle = '';"})

    def test_line_diff_ignores_identical_files(self):
        text = 'x\ny\n'
        self.assertEqual(script_refs.line_diff(text, text)['added'], 0)
        self.assertEqual(script_refs.line_diff(text, text)['samples'], [])

    def test_unreadable_script_is_unknown_not_unchanged(self):
        cache = {'https://raw.example.com/a.js': 'h1'}

        def boom(_url):
            raise OSError('network down')

        self.assertEqual(script_refs.changed(self.MODULE, cache, boom), [])
        self.assertEqual(cache, {'https://raw.example.com/a.js': 'h1'})


class CommitNoteTest(unittest.TestCase):
    def test_descriptive_message_is_kept(self):
        self.assertEqual(
            commit_note.note_from_message('fanqie v1.27.2: 移除正文接口多余解密'),
            'fanqie v1.27.2: 移除正文接口多余解密')

    def test_generic_bump_is_dropped(self):
        self.assertEqual(commit_note.note_from_message('Update Tieba check-in to v1.0.5'), '')
        self.assertEqual(commit_note.note_from_message('更新模块 2026.12.02'), '')

    def test_tooling_noise_is_dropped(self):
        for msg in ('sync: 2026-12-02T00:10Z', 'docs: tidy', 'chore: bump', 'Merge pull request #1'):
            self.assertEqual(commit_note.note_from_message(msg), '', msg)

    def test_first_line_wins_and_is_trimmed(self):
        message = chr(10) * 2 + '- 修复签到失败' + chr(10) * 2 + '更多细节'
        self.assertEqual(commit_note.note_from_message(message), '修复签到失败')


if __name__ == '__main__':
    unittest.main()
