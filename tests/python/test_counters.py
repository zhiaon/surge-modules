"""Visit / install counters.

Two things matter here beyond "the number goes up":
  * a reload is not a new visitor (local key, per day)
  * a counter request must never break or delay the page or an install tap
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SERVICE = (ROOT / 'src/services/counterService.ts').read_text()
WORKER = (ROOT / 'workers/module-proxy/index-static.ts').read_text()


class CounterServiceTest(unittest.TestCase):
    def test_only_two_kinds_are_reported(self):
        self.assertIn("kind: 'visit'", SERVICE)
        self.assertIn("kind: 'install'", SERVICE)
        for other in ("'view'", "'click'", "'download'"):
            self.assertNotIn(f"kind: {other}", SERVICE)

    def test_visit_is_deduped_per_day(self):
        self.assertIn('VISIT_KEY', SERVICE)
        self.assertIn('localStorage.setItem(VISIT_KEY, today())', SERVICE)

    def test_nothing_identifying_is_sent(self):
        # the payload is a kind and a slug; no ip/cookie/ua/uid keys
        for bad in ('ip:', 'userAgent', 'cookie', 'sessionId', 'fingerprint', 'uid:'):
            self.assertNotIn(bad, SERVICE)

    def test_requests_cannot_break_the_page(self):
        self.assertIn('.catch(() => undefined)', SERVICE)
        self.assertIn('try {', SERVICE)

    def test_stats_failure_returns_null_instead_of_zeros(self):
        self.assertIn('return null', SERVICE)
        self.assertIn('data.ok !== true', SERVICE)


class WorkerCounterTest(unittest.TestCase):
    def test_route_is_registered_before_the_slug_route(self):
        stats = WORKER.index("path === '/stats'")
        slug = WORKER.index('const segments = path.split')
        self.assertLess(stats, slug)

    def test_kind_and_slug_are_validated(self):
        self.assertIn('HIT_KINDS.has(kind)', WORKER)
        self.assertIn('SLUG_RE.test(raw)', WORKER)

    def test_counter_writes_are_capped(self):
        self.assertIn('MAX_HITS_PER_REQUEST', WORKER)

    def test_cors_is_limited_to_known_origins(self):
        self.assertIn('ALLOWED_ORIGINS.has(origin)', WORKER)

    def test_missing_database_degrades_to_503(self):
        self.assertIn("code: 'unavailable'", WORKER)

    def test_only_the_daily_counter_table_is_written(self):
        inserts = re.findall(r'INSERT INTO (\w+)', WORKER)
        self.assertEqual(set(inserts), {'proxy_stats'})


if __name__ == '__main__':
    unittest.main()
