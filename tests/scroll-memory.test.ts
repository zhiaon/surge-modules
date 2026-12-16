import assert from 'node:assert/strict';
import {
  clearScrollMemory,
  readScroll,
  rememberScroll,
  scrollKey,
} from '../src/lib/scrollMemory';

let passed = 0;
const failures: string[] = [];
function test(name: string, run: () => void) {
  try { run(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}

test('scroll keys include pathname and search, never the hash', () => {
  assert.equal(scrollKey('/rules', ''), '/rules');
  assert.equal(scrollKey('/discover', '?q=ai&page=2'), '/discover?q=ai&page=2');
  assert.equal(scrollKey('/', ''), '/');
});

test('a saved offset is read back rounded; invalid values are ignored; can clear', () => {
  clearScrollMemory();
  assert.equal(readScroll('/rules'), undefined);
  rememberScroll('/rules', 120.6);
  assert.equal(readScroll('/rules'), 121);
  rememberScroll('/discover?q=ai', 0);
  assert.equal(readScroll('/discover?q=ai'), 0);
  rememberScroll('/rules', -1);
  rememberScroll('/rules', Number.NaN);
  assert.equal(readScroll('/rules'), 121);
  clearScrollMemory();
  assert.equal(readScroll('/rules'), undefined);
});

test('the memory is bounded and drops the oldest key first', () => {
  clearScrollMemory();
  for (let i = 0; i <= 60; i++) rememberScroll(`/p${i}`, i);
  assert.equal(readScroll('/p0'), undefined);
  assert.equal(readScroll('/p1'), 1);
  assert.equal(readScroll('/p60'), 60);
  rememberScroll('/p1', 99);
  assert.equal(readScroll('/p1'), 99);
  clearScrollMemory();
});

console.log(`\nscroll-memory: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
