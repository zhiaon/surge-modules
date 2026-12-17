/** Updates page: rule set change feed with added/updated/removed rows. */
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import type { RuleSetUpdatesPayload } from '../src/types';

const dom = new Window({ url: 'https://example.test/updates' });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, { configurable: true, value: key === 'window' ? dom : (dom as any)[key] });
}
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
window.localStorage.setItem('surge-modules:lang:v1', 'zh');

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { RulesetUpdates } = await import('../src/pages/Updates/RulesetUpdates');
const { rulesetService } = await import('../src/services/rulesetService');
const { clearPublicSnapshots } = await import('../src/lib/publicSnapshots');
const { clearPageStates } = await import('../src/hooks/usePageState');
const { act } = React;

const basePayload: RuleSetUpdatesPayload = {
  events: [
    {
      at: '2026-12-17T01:00:00Z',
      added: [{ id: 'repcz:rules:AI.list', name: 'AI', source: 'repcz', file: 'AI.list', count: 61 }],
      updated: [{ id: 'matrix:Netflix.list', name: 'Netflix', source: 'matrix', file: 'Netflix.list', old_count: 503, count: 510 }],
      removed: [{ id: 'tickmao:Old.list', name: 'Old Set', source: 'tickmao', file: 'Old.list', count: 9 }],
    },
    {
      at: '2026-12-16T21:00:00Z',
      added: [],
      updated: [{ id: 'sukka:non_ip:ai.conf', name: 'AIGC', source: 'sukka', file: 'ai.conf', old_count: 100, count: 100 }],
      removed: [],
    },
  ],
};
rulesetService.getUpdates = async () => basePayload;

function rows(host: HTMLElement): HTMLElement[] {
  return Array.from(host.querySelectorAll<HTMLElement>('section[aria-labelledby="ruleset-updates"] ol > li'));
}
async function withView(run: (host: HTMLElement) => Promise<void>) {
  clearPublicSnapshots();
  clearPageStates();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(React.createElement(RulesetUpdates)));
    await run(host);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
}

let passed = 0;
const failures: string[] = [];
async function test(name: string, fn: () => Promise<void>) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}

await test('shows added, updated and removed rule sets with source and counts', () => withView(async (host) => {
  const section = host.querySelector('section[aria-labelledby="ruleset-updates"]');
  assert.ok(section);
  assert.match(section.textContent ?? '', /规则集更新/);
  assert.equal(rows(host).length, 4);
  const text = section.textContent ?? '';
  assert.match(text, /新增/);
  assert.match(text, /AI/);
  assert.match(text, /Repcz/);
  assert.match(text, /61 条/);
  assert.match(text, /更新/);
  assert.match(text, /Netflix/);
  assert.match(text, /Matrix-io/);
  assert.match(text, /503 → 510 条/);
  assert.match(text, /移除/);
  assert.match(text, /Old Set/);
  assert.match(text, /tickmao/);
  assert.match(text, /原 9 条/);
  assert.match(text, /AIGC/);
  assert.match(text, /100 → 100 条/);
  assert.equal(section.querySelectorAll('time').length, 4);
}));

await test('shows 50 changes first and loads the rest', async () => {
  const added = Array.from({ length: 55 }, (_, i) => ({
    id: `repcz:rules:set-${i}.list`, name: `规则集 ${i}`, source: 'repcz', file: `set-${i}.list`, count: i + 1,
  }));
  rulesetService.getUpdates = async () => ({ events: [{ at: '2026-12-17T01:00:00Z', added, updated: [], removed: [] }] });
  await withView(async (host) => {
    assert.equal(rows(host).length, 50);
    const more = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === '加载更多规则集更新');
    assert.ok(more);
    assert.match(host.textContent ?? '', /50 \/ 55 条/);
    await act(async () => more.click());
    assert.equal(rows(host).length, 55);
    assert.equal(Array.from(host.querySelectorAll('button')).some((b) => b.textContent?.trim() === '加载更多规则集更新'), false);
  });
});

await test('shows an empty state when no rule set has changed yet', async () => {
  rulesetService.getUpdates = async () => ({ events: [] });
  await withView(async (host) => {
    assert.equal(rows(host).length, 0);
    assert.match(host.textContent ?? '', /暂无规则集更新/);
  });
});

await dom.happyDOM.close();
console.log(`\nruleset-updates: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
