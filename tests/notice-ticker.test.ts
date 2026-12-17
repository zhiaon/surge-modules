/** DOM test: the bell notice ticker renders, rotates, pauses and respects reduced motion. */
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const dom = new Window({ url: 'https://example.test/' });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, { configurable: true, value: key === 'window' ? dom : (dom as any)[key] });
}
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
window.localStorage.setItem('surge-modules:lang:v1', 'zh');

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { MemoryRouter } = await import('react-router-dom');
const { NoticeTicker } = await import('../src/components/layout/NoticeTicker');
const { act } = React;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function mount(interval = 200) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(NoticeTicker, { interval }),
      ),
    );
  });
  return {
    host,
    async unmount() {
      await act(async () => root.unmount());
      host.remove();
    },
  };
}

function rows(host: HTMLElement): HTMLElement[] {
  return Array.from(host.querySelectorAll<HTMLElement>('[role="region"] ul > li'));
}
function list(host: HTMLElement): HTMLElement {
  const el = host.querySelector<HTMLElement>('[role="region"] ul');
  assert.ok(el);
  return el;
}
function activeText(host: HTMLElement): string {
  return host.querySelector<HTMLElement>('[role="region"] li[aria-hidden="false"]')?.textContent ?? '';
}

let passed = 0;
const failures: string[] = [];
async function test(name: string, fn: () => Promise<void>) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}

await test('renders a bell and a glass box with the first notice active', async () => {
  const { host, unmount } = await mount();
  try {
    const bar = host.querySelector<HTMLElement>('[role="region"]');
    assert.ok(bar);
    assert.equal(bar.getAttribute('aria-label'), '站点公告');
    assert.ok(bar.querySelector('.notice-bell'), 'bell icon is rendered');
    assert.match(bar.className, /rounded-full/);
    assert.match(bar.className, /bg-\[var\(--glass-bg\)\]/);
    const items = rows(host);
    assert.equal(items.length, 5, 'four notices plus the duplicated first row');
    assert.equal(items[items.length - 1].textContent, items[0].textContent, 'first notice is duplicated for the loop');
    assert.equal(items[0].textContent, '欢迎访问 Surge Modules。');
    assert.equal(items[3].textContent, '如发现失效链接或问题，欢迎到 GitHub 仓库反馈。');
    const link = items[0].querySelector('a')!;
    assert.match(link.className, /leading-\[1\.45\]/, 'line box leaves room for descenders like the g in Surge');
    assert.doesNotMatch(link.className, /leading-none/);
    assert.equal(items[0].getAttribute('aria-hidden'), 'false');
    assert.equal(items[1].getAttribute('aria-hidden'), 'true');
    assert.equal(items[1].querySelector('a')?.getAttribute('tabindex'), '-1');
    assert.equal(list(host).style.transform, 'translateY(-0px)');
  } finally {
    await unmount();
  }
});

await test('slides up one notice per interval', async () => {
  const { host, unmount } = await mount(400);
  try {
    const first = rows(host)[1].textContent;
    await act(async () => { await wait(600); });
    assert.equal(list(host).style.transform, 'translateY(-36px)');
    assert.equal(activeText(host), first);
    assert.equal(rows(host)[1].getAttribute('aria-hidden'), 'false');
    assert.equal(rows(host)[0].getAttribute('aria-hidden'), 'true');
    assert.equal(rows(host)[1].querySelector('a')?.getAttribute('tabindex'), '0');
  } finally {
    await unmount();
  }
});

await test('pauses for a hovering mouse and resumes when it leaves', async () => {
  const original = window.matchMedia.bind(window);
  const hadOwn = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) =>
      ({
        matches: query.includes('hover: hover'),
        media: query,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      }) as any,
  });
  const { host, unmount } = await mount(400);
  try {
    const bar = host.querySelector<HTMLElement>('[role="region"]')!;
    await act(async () => {
      bar.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }));
    });
    await act(async () => { await wait(620); });
    assert.equal(list(host).style.transform, 'translateY(-0px)', 'no rotation while a mouse hovers');
    await act(async () => {
      bar.dispatchEvent(new window.MouseEvent('mouseout', { bubbles: true }));
    });
    await act(async () => { await wait(620); });
    assert.notEqual(list(host).style.transform, 'translateY(-0px)', 'rotation resumes when the mouse leaves');
    assert.match(list(host).style.transform, /^translateY\(-\d+px\)$/);
  } finally {
    await unmount();
    if (hadOwn) Object.defineProperty(window, 'matchMedia', hadOwn);
    else delete (window as any).matchMedia;
    void original;
  }
});

await test('still cycles every notice, without sliding, for reduced motion', async () => {
  const original = window.matchMedia.bind(window);
  const hadOwn = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) =>
      query.includes('prefers-reduced-motion')
        ? ({ matches: true, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } as any)
        : original(query),
  });
  assert.equal(window.matchMedia('(prefers-reduced-motion: reduce)').matches, true, 'stub active');
  const { host, unmount } = await mount(80);
  try {
    await act(async () => { await wait(180); });
    assert.notEqual(list(host).style.transform, 'translateY(-0px)', 'notices keep cycling');
    assert.equal(list(host).className.includes('transition-transform'), false, 'switches without the slide animation');
  } finally {
    await unmount();
    if (hadOwn) Object.defineProperty(window, 'matchMedia', hadOwn);
    else delete (window as any).matchMedia;
  }
});

await dom.happyDOM.close();
console.log(`\nnotice-ticker: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
