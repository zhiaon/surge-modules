/**
 * The usage chart's day buckets.
 *
 * What matters: the chart must always cover the same window regardless of how
 * much history exists. A site three days old showing three bars looks broken;
 * the same site showing ten empty days and three bars reads correctly.
 */
import assert from 'node:assert/strict';
import { fillDays, peakOf } from '../src/lib/usageChart';

let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
  } catch (err) {
    console.error(`✗ ${name}`);
    throw err;
  }
}

const end = new Date(2026, 11, 6); // 2026-12-06, local time

test('always returns the requested number of days', () => {
  assert.equal(fillDays([], 14, end).length, 14);
  assert.equal(fillDays([{ day: '2026-12-06', visit: 1, install: 2 }], 14, end).length, 14);
});

test('the window ends on the given day', () => {
  const days = fillDays([], 14, end);
  assert.equal(days[days.length - 1].day, '2026-12-06');
  assert.equal(days[0].day, '2026-11-23');
});

test('days without data are zero, not missing', () => {
  const days = fillDays([{ day: '2026-12-05', visit: 3, install: 4 }], 3, end);
  assert.deepEqual(days, [
    { day: '2026-12-04', visit: 0, install: 0 },
    { day: '2026-12-05', visit: 3, install: 4 },
    { day: '2026-12-06', visit: 0, install: 0 },
  ]);
});

test('real values survive in place', () => {
  const series = [
    { day: '2026-12-04', visit: 163, install: 303 },
    { day: '2026-12-05', visit: 153, install: 389 },
    { day: '2026-12-06', visit: 60, install: 43 },
  ];
  const days = fillDays(series, 14, end);
  const actual = days.filter((d) => d.visit || d.install);
  assert.deepEqual(actual, series);
});

test('data outside the window is ignored', () => {
  const days = fillDays([{ day: '2026-01-01', visit: 999, install: 999 }], 3, end);
  assert.ok(days.every((d) => d.visit === 0 && d.install === 0));
});

test('the peak never becomes zero', () => {
  assert.equal(peakOf([{ day: 'x', visit: 0, install: 0 }]), 1);
  assert.equal(peakOf([{ day: 'x', visit: 5, install: 9 }]), 9);
});

console.log(`usage-chart: ${passed}/${passed} passed`);
