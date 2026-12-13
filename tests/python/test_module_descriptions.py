"""Every module must ship a description that says what it does.

718 of 1605 upstream modules put the same usage note in `#!desc=` —
"某些APP要清除缓存或者重新安装拦截广告才会生效！" — which is not a description.
enrich.py replaces those, and the hourly sync reruns it before every build, so
this test is the guard that keeps the replacement from silently regressing.
"""
import json
import re
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
ENRICH = ROOT / 'state' / 'enrich.json'

# Keep in sync with scripts/enrich.py TEMPLATE_DESC.
TEMPLATE = re.compile(r'某些\s*APP\s*要清除缓存|重新安装拦截广告才会生效|请清除缓存|重新安装即可', re.I)


class ModuleDescriptionTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.entries = json.loads(ENRICH.read_text(encoding='utf-8'))

    def test_no_module_shows_the_upstream_boilerplate(self):
        offenders = sorted(slug for slug, e in self.entries.items()
                           if TEMPLATE.search(e.get('summary') or ''))
        self.assertEqual(offenders, [],
                         f'{len(offenders)} 个模块的描述仍是上游的模板话: {offenders[:5]}')

    def test_every_module_has_a_non_empty_summary(self):
        missing = sorted(slug for slug, e in self.entries.items()
                         if not (e.get('summary') or '').strip())
        self.assertEqual(missing, [], f'{len(missing)} 个模块没有描述: {missing[:5]}')

    def test_summary_does_not_start_with_a_changelog_version(self):
        # "v1.30：支持腾讯视频 9.04.90…" is a release note, not a description.
        version = re.compile(r'^\s*(?:[vV]\d+(?:\.\d+)*|\d+(?:\.\d+)+)\s*[：:]')
        offenders = sorted(slug for slug, e in self.entries.items()
                           if version.match(e.get('summary') or ''))
        self.assertEqual(offenders, [], f'{len(offenders)} 个模块的描述以版本号开头: {offenders[:5]}')


if __name__ == '__main__':
    unittest.main()
