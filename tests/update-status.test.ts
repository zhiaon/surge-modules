/** Pure parser test: ruleset sync block in /data/status.json. */
import assert from 'node:assert/strict';
import { parseUpdateStatus } from '../src/pages/Updates/updateStatus';

const NOW = Date.parse('2026-12-18T01:00:00Z');
const A = '2026-12-17T23:00:00Z';
const B = '2026-12-18T00:02:00Z';

function parse(value: unknown) {
  return parseUpdateStatus(value, NOW);
}

let passed = 0;
const failures: string[] = [];
function test(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}

test('legacy status without a ruleset block parses as null', () => {
  const out = parse({
    schemaVersion: 1,
    upstream: null,
    links: null,
  });
  assert.deepEqual(out, { upstream: null, rulesets: null, links: null });
});

test('valid ruleset scan is parsed with totals and sources', () => {
  const out = parse({
    schemaVersion: 1,
    upstream: null,
    links: null,
    rulesets: {
      attemptedAt: B, hadErrors: false,
      lastSuccess: { completedAt: B, added: 1, updated: 22, removed: 0, total: 612, sources: 11 },
    },
  });
  assert.deepEqual(out.rulesets, {
    attemptedAt: B, hadErrors: false,
    lastSuccess: { completedAt: B, added: 1, updated: 22, removed: 0, total: 612, sources: 11 },
  });
});

test('ruleset errors keep the previous success and drop unknown fields', () => {
  const out = parse({
    schemaVersion: 1,
    upstream: null,
    links: null,
    rulesets: {
      attemptedAt: B, hadErrors: true, detail: 'private URL',
      lastSuccess: { completedAt: A, added: 0, updated: 5, removed: 1, total: 612, sources: 11, extra: 'x' },
    },
  });
  assert.deepEqual(out.rulesets, {
    attemptedAt: B, hadErrors: true,
    lastSuccess: { completedAt: A, added: 0, updated: 5, removed: 1, total: 612, sources: 11 },
  });
  assert.equal(JSON.stringify(out).includes('private'), false);
  assert.equal(JSON.stringify(out).includes('extra'), false);
});

test('ruleset success without a matching timestamp is rejected', () => {
  const out = parse({
    schemaVersion: 1, upstream: null, links: null,
    rulesets: {
      attemptedAt: B, hadErrors: false,
      lastSuccess: { completedAt: A, added: 0, updated: 0, removed: 0, total: 612, sources: 11 },
    },
  });
  assert.equal(out.rulesets, null);
});

test('ruleset success missing totals or with future time is rejected', () => {
  const missing = parse({
    schemaVersion: 1, upstream: null, links: null,
    rulesets: { attemptedAt: B, hadErrors: false, lastSuccess: { completedAt: B, added: 0, updated: 0, removed: 0 } },
  });
  assert.equal(missing.rulesets, null, 'total/sources are required');
  const future = parse({
    schemaVersion: 1, upstream: null, links: null,
    rulesets: {
      attemptedAt: '2026-12-18T02:00:00Z', hadErrors: false,
      lastSuccess: { completedAt: '2026-12-18T02:00:00Z', added: 0, updated: 0, removed: 0, total: 1, sources: 1 },
    },
  });
  assert.equal(future.rulesets, null, 'future timestamps are rejected');
});

console.log(`\nupdate-status: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
