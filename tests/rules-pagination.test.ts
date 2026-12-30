/** Mount the real page: count rendered cards, exercise filters and copy actions. */
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import type { RuleSetItem, RuleSetsPayload } from '../src/types';

const dom = new Window({ url: 'https://example.test/rules' });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, { configurable: true, value: key === 'window' ? dom : (dom as any)[key] });
}
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
window.localStorage.setItem('surge-modules:lang:v1', 'zh');
const copied: string[] = [];
Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
Object.defineProperty(navigator, 'clipboard', {
  configurable: true,
  value: { writeText: async (text: string) => { copied.push(text); } },
});

const items: RuleSetItem[] = Array.from({ length: 618 }, (_, index) => {
  const n = index + 1;
  const id = String(n).padStart(3, '0');
  return {
    id: `rule-${id}`, name: `回归规则 ${id}`, file: `rule-${id}.conf`,
    source: n % 2 ? 'matrix' : 'sukka', kind: n % 2 ? 'domainset' : 'ruleset',
    url: `https://rules.example.test/${id}.conf`, count: n,
    updatedAt: '2026-01-01T00:00:00Z',
    desc: `中文注释：安全分流规则。${n <= 120 ? '回归检索组' : ''}`,
    category: n % 2 ? 'adblock' : 'media',
  };
});
const payload: RuleSetsPayload = {
  generatedAt: '2026-01-01T00:00:00Z', items,
  sources: [
    { id: 'matrix', name: 'Matrix-io', url: 'https://github.com/Centralmatrix3/Matrix-io', count: 309 },
    { id: 'sukka', name: 'Sukka', url: 'https://github.com/SukkaW/Surge', count: 309 },
  ],
};
globalThis.fetch = async (input) => {
  const url = String(input);
  if (url === '/data/avatars.json') {
    return new Response('{}', { headers: { 'content-type': 'application/json' } });
  }
  assert.equal(url, '/data/rulesets.json', 'the fixture must not reach the network');
  return new Response(JSON.stringify(payload), { headers: { 'content-type': 'application/json' } });
};

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { MemoryRouter } = await import('react-router-dom');
const { RulesPage } = await import('../src/pages/Rules/RulesPage');
const { clearPublicSnapshots } = await import('../src/lib/publicSnapshots');
const { clearPageStates } = await import('../src/hooks/usePageState');
const { act } = React;
let passed = 0;
const failures: string[] = [];
async function test(name: string, run: () => Promise<void>) {
  try { await run(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}
function button(host: HTMLElement, label: string): HTMLButtonElement {
  const found = Array.from(host.querySelectorAll('button')).find((node) =>
    node.getAttribute('aria-label') === label || node.textContent?.trim() === label);
  assert.ok(found, `Missing button: ${label}`);
  return found;
}
function cards(host: HTMLElement): HTMLLIElement[] {
  return Array.from(host.querySelectorAll('li')).filter((node) =>
    Array.from(node.querySelectorAll('a')).some((link) => link.textContent?.trim() === '原文'));
}
function expectPage(host: HTMLElement, page: number, pages: number, expected: RuleSetItem[]) {
  const rows = cards(host);
  assert.equal(rows.length, expected.length, 'only this page of cards belongs in the DOM');
  assert.deepEqual(rows.map((row) => row.querySelector('a')?.getAttribute('href')), expected.map((item) => item.url));
  assert.match(host.textContent ?? '', new RegExp(`第\\s*${page}\\s*/\\s*${pages}\\s*页`));
  assert.equal(button(host, '上一页').disabled, page === 1);
  assert.equal(button(host, '下一页').disabled, page === pages);
}
async function next(host: HTMLElement) {
  assert.equal(button(host, '下一页').disabled, false);
  await act(async () => button(host, '下一页').click());
}
async function search(host: HTMLElement, value: string) {
  const input = host.querySelector<HTMLInputElement>('[aria-label="搜索规则集"]');
  assert.ok(input, 'real search input is rendered');
  // Bypass React's value tracker, then deliver a real bubbling input event.
  const setValue = Object.getOwnPropertyDescriptor(dom.HTMLInputElement.prototype, 'value')?.set;
  assert.ok(setValue);
  await act(async () => {
    setValue.call(input, value);
    input.dispatchEvent(new dom.Event('input', { bubbles: true }) as any);
    // DebouncedSearchInput commits after a short pause.
    await new Promise((resolve) => setTimeout(resolve, 320));
  });
  assert.equal(input.value, value);
}
async function source(host: HTMLElement, label: string) {
  const chip = Array.from(host.querySelectorAll<HTMLButtonElement>('button[aria-pressed]'))
    .find((node) => node.textContent?.startsWith(label));
  assert.ok(chip, `Missing source chip: ${label}`);
  await act(async () => chip.click());
  assert.equal(chip.getAttribute('aria-pressed'), 'true');
}
async function withPage(
  run: (host: HTMLElement) => Promise<void>,
  clearView = true,
  initialEntry = '/rules',
) {
  clearPublicSnapshots();
  if (clearView) clearPageStates();
  copied.length = 0;
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(
      React.createElement(MemoryRouter, { initialEntries: [initialEntry] }, React.createElement(RulesPage)),
    ));
    await run(host);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
}

await test('618 rules render 30 at a time; both pages retain Chinese descriptions and real copy/original actions', () => withPage(async (host) => {
  for (const page of [1, 2]) {
    if (page === 2) await next(host);
    expectPage(host, page, 21, items.slice((page - 1) * 30, page * 30));
    const rows = cards(host);
    rows.forEach((row, i) => {
      assert.match(row.textContent ?? '', /中文注释：安全分流规则。/);
      // Lead column like a module card: avatar then the source's display name.
      const header = row.querySelector('header');
      assert.ok(header, 'rule set card has a header');
      const author = ((page - 1) * 30 + i) % 2 === 0 ? 'Matrix-io' : 'Sukka';
      const lead = header.firstElementChild as HTMLElement;
      assert.equal(lead.getAttribute('class')?.includes('w-14'), true, 'lead column matches the module card width');
      assert.equal(lead.firstElementChild?.getAttribute('aria-hidden'), 'true', 'avatar/fallback tile comes first');
      assert.equal(lead.lastElementChild?.textContent?.trim(), author, 'author name sits under the avatar');
      assert.equal((lead.lastElementChild?.getAttribute('title') ?? ''), author);
      assert.equal(header.children[1]?.textContent?.includes('回归规则'), true, 'title follows the avatar column');
      button(row, '复制链接');
      button(row, '复制语句');
      const original = row.querySelector('a');
      assert.equal(original?.textContent?.trim(), '原文');
      assert.equal(original?.getAttribute('target'), '_blank');
      assert.ok(original?.rel.includes('noopener'));
    });
    const first = items[(page - 1) * 30];
    await act(async () => button(rows[0], '复制链接').click());
    await act(async () => button(rows[0], '复制语句').click());
    assert.deepEqual(copied.slice(-2), [first.url, `DOMAIN-SET,${first.url},策略组`]);
    // The second card uses the other kind, so RULE-SET must remain correct too.
    await act(async () => button(rows[1], '复制语句').click());
    assert.equal(copied.at(-1), `RULE-SET,${items[(page - 1) * 30 + 1].url},策略组`);
  }
}));

await test('search changes and clearing search reset to page 1 even when page 2 remains valid', () => withPage(async (host) => {
  await next(host);
  expectPage(host, 2, 21, items.slice(30, 60));
  await search(host, '回归检索组');
  expectPage(host, 1, 4, items.slice(0, 30));
  await next(host);
  expectPage(host, 2, 4, items.slice(30, 60));
  await act(async () => button(host, '清空搜索').click());
  expectPage(host, 1, 21, items.slice(0, 30));
}));

await test('source changes reset page 1, including switching sources and returning to all', () => withPage(async (host) => {
  await next(host);
  await source(host, 'Matrix-io');
  expectPage(host, 1, 11, items.filter((item) => item.source === 'matrix').slice(0, 30));
  await next(host);
  await source(host, 'Sukka');
  expectPage(host, 1, 11, items.filter((item) => item.source === 'sukka').slice(0, 30));
  await next(host);
  await source(host, '全部');
  expectPage(host, 1, 21, items.slice(0, 30));
}));

await test('an unmatched search replaces a later page with the empty state, not stale cards', () => withPage(async (host) => {
  await next(host);
  await search(host, 'no-such-rule-unique-sentinel');
  assert.equal(cards(host).length, 0);
  assert.match(host.textContent ?? '', /没有匹配的规则集/);
  assert.match(host.textContent ?? '', /换个关键词或筛选条件试试。/);
  await act(async () => button(host, '清空搜索').click());
  expectPage(host, 1, 21, items.slice(0, 30));
}));

await test('search, source and page are encoded in the URL and restored from a shared link', async () => {
  const inMatrix = items.filter(
    (item) => item.source === 'matrix' && (item.desc ?? '').includes('回归检索组'),
  );
  await withPage(async (host) => {
    await source(host, 'Matrix-io');
    await next(host);
    expectPage(host, 2, 11, items.filter((item) => item.source === 'matrix').slice(30, 60));
    await search(host, '回归检索组');
    expectPage(host, 1, 2, inMatrix.slice(0, 30));
    await next(host);
    expectPage(host, 2, 2, inMatrix.slice(30, 60));
  });

  await withPage(async (host) => {
    const input = host.querySelector<HTMLInputElement>('[aria-label="搜索规则集"]');
    assert.equal(input?.value, '回归检索组');
    assert.ok(host.querySelector('button[aria-pressed="true"]')?.textContent?.startsWith('Matrix-io'));
    expectPage(host, 2, 2, inMatrix.slice(30, 60));
    assert.ok(button(host, '回到第 1 页'), 'later pages offer a quick jump back to page 1');
    await act(async () => button(host, '回到第 1 页').click());
    expectPage(host, 1, 2, inMatrix.slice(0, 30));
  }, true, `/rules?source=matrix&q=${encodeURIComponent('回归检索组')}&page=2`);
});

await test('category and author filters combine and support clearing', () => withPage(async (host) => {
  const categoryChip = Array.from(host.querySelectorAll<HTMLButtonElement>('button[aria-pressed]'))
    .find((node) => node.textContent?.startsWith('广告拦截'));
  assert.ok(categoryChip, 'category chip is rendered inside the filter panel');
  await act(async () => categoryChip.click());
  expectPage(host, 1, 11, items.filter((item) => item.category === 'adblock').slice(0, 30));
  await source(host, 'Matrix-io');
  expectPage(host, 1, 11, items.filter((item) => item.category === 'adblock' && item.source === 'matrix').slice(0, 30));
  await act(async () => button(host, '清除筛选').click());
  expectPage(host, 1, 21, items.slice(0, 30));
}));

await test('category and author are restored from a shared link and open the filter panel', () => withPage(async (host) => {
  const panel = host.querySelector<HTMLElement>('#ruleset-filter-panel');
  assert.equal(panel?.className.includes('hidden'), true);
  expectPage(host, 2, 11, items.filter((item) => item.category === 'media' && item.source === 'sukka').slice(30, 60));
  const mediaChip = Array.from(host.querySelectorAll<HTMLButtonElement>('button[aria-pressed="true"]'))
    .find((node) => node.textContent?.startsWith('流媒体'));
  assert.ok(mediaChip, 'restored category chip is pressed');
  await act(async () => button(host, '筛选').click());
  assert.equal(panel?.className.includes('block'), true);
}, true, '/rules?category=media&source=sukka&page=2'));

await dom.happyDOM.close();
console.log(`\nrules-pagination: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
