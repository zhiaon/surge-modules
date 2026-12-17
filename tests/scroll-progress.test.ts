/** DOM test: the back-to-top button's outline draws its progress ring from the scroll position. */
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const dom = new Window({ url: 'https://example.test/updates' });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, { configurable: true, value: key === 'window' ? dom : (dom as any)[key] });
}
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
window.localStorage.setItem('surge-modules:lang:v1', 'zh');

const VIEWPORT = 800;
const PAGE_HEIGHT = 4000;
const MAX = PAGE_HEIGHT - VIEWPORT;
let scrollY = 0;
Object.defineProperty(window, 'innerHeight', { configurable: true, value: VIEWPORT });
Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
Object.defineProperty(document.documentElement, 'scrollHeight', {
  configurable: true,
  get: () => PAGE_HEIGHT,
});

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { ScrollJumps } = await import('../src/components/layout/ScrollJumps');
const { act } = React;

const host = document.createElement('div');
document.body.append(host);
const root = createRoot(host);
await act(async () => root.render(React.createElement(ScrollJumps)));

const up = () => host.querySelector<HTMLElement>('button[aria-label="回到顶部"]')!;
const down = () => host.querySelector<HTMLElement>('button[aria-label="跳到底部"]')!;
const circles = (button: HTMLElement) => Array.from(button.querySelectorAll('circle'));
const circumference = 2 * Math.PI * 18.4;

async function scrollTo(y: number) {
  scrollY = y;
  await act(async () => {
    window.dispatchEvent(new dom.Event('scroll'));
    await new Promise((r) => setTimeout(r, 60));
  });
}

let passed = 0;
const failures: string[] = [];
async function test(name: string, fn: () => Promise<void>) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}

try {
  await test('top of the page: both outlines are hairline tracks, no arc', async () => {
    const track = circles(up());
    assert.equal(track.length, 1, 'only the hairline outline is drawn at 0%');
    assert.equal(track[0].getAttribute('stroke'), 'var(--line-soft)');
    assert.equal(track[0].getAttribute('stroke-width'), '1.5');
    assert.equal(track[0].getAttribute('r'), '18.4');
    // The ring fills the button box, so a touch-floor min-size cannot offset it.
    assert.match(up().querySelector('svg')!.getAttribute('class') ?? '', /size-full/);
    assert.equal(circles(down()).length, 1, 'the bottom button keeps the same plain outline');
    assert.match(up().className, /opacity-0/);
    assert.match(down().className, /opacity-100/);
  });

  await test('halfway down: the accent arc fills half the outline', async () => {
    await scrollTo(MAX / 2);
    const list = circles(up());
    assert.equal(list.length, 2, 'the progress arc is drawn over the outline once there is progress');
    assert.equal(list[1].getAttribute('stroke'), 'var(--color-accent)');
    assert.equal(list[1].getAttribute('stroke-width'), '2.2');
    assert.match(list[1].getAttribute('transform') ?? '', /rotate\(-90 20 20\)/);
    const [filled] = (list[1].getAttribute('stroke-dasharray') ?? '').split(' ').map(Number);
    assert.ok(Math.abs(filled - circumference / 2) < 0.01, `expected half arc, got ${filled}`);
    assert.match(up().className, /opacity-100/);
  });

  await test('bottom: the arc closes the full circle and jump-down hides', async () => {
    await scrollTo(MAX);
    const list = circles(up());
    assert.equal(list.length, 2);
    const [filled, gap] = (list[1].getAttribute('stroke-dasharray') ?? '').split(' ').map(Number);
    assert.ok(Math.abs(filled - circumference) < 0.01, 'full circumference at the bottom');
    assert.ok(Math.abs(gap - circumference) < 0.01);
    assert.match(up().className, /opacity-100/);
    assert.match(down().className, /opacity-0/);
  });

  await test('back to the top: the arc is gone again', async () => {
    await scrollTo(0);
    assert.equal(circles(up()).length, 1);
    assert.match(down().className, /opacity-100/);
  });
} finally {
  await act(async () => root.unmount());
  host.remove();
  await dom.happyDOM.close();
}

console.log(`\nscroll-progress: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
