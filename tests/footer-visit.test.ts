/** DOM test: the footer copyright block and the busuanzi unique-visitor counter. */
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const dom = new Window({ url: 'https://example.test/', settings: { disableJavaScriptFileLoading: true } as any });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, { configurable: true, value: key === 'window' ? dom : (dom as any)[key] });
}
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
window.localStorage.setItem('surge-modules:lang:v1', 'zh');
globalThis.fetch = async () => new Response(null, { status: 404 });

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { MemoryRouter } = await import('react-router-dom');
const { SiteFooter } = await import('../src/components/layout/SiteFooter');
const { act } = React;

const year = new Date().getFullYear();
// happy-dom rejects external scripts, which makes the component remove a
// failed tag; record what the footer appended before that happens.
const appended: Element[] = [];
const origAppend = document.head.append.bind(document.head);
document.head.append = ((...nodes: Element[]) => {
  appended.push(...nodes);
  // Keep the busuanzi JSONP tag detached so happy-dom's external-script error
  // does not run the component's retry cleanup before the test calls back.
  const rest = nodes.filter((node) => node.tagName !== 'SCRIPT');
  if (rest.length > 0) return origAppend(...rest);
  return undefined;
}) as typeof document.head.append;
const host = document.createElement('div');
document.body.append(host);
const root = createRoot(host);

let passed = 0;
const failures: string[] = [];
async function test(name: string, fn: () => Promise<void> | void) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
}

try {
  await act(async () => {
    root.render(
      React.createElement(MemoryRouter, null, React.createElement(SiteFooter)),
    );
  });

  await test('centred copyright bar carries the reference wording', () => {
    const text = host.textContent ?? '';
    assert.match(text, new RegExp(`版权所有 © ${year} Surge Modules All rights reserved\\.`));
    assert.match(text, /内容来源于互联网，如有侵权，请联系删除。/);
  });

  await test('the visit counter waits for the JSONP answer and then shows UV', async () => {
    const box = host.querySelector<HTMLElement>('#busuanzi_container_site_uv');
    assert.ok(box, 'counter container exists');
    assert.equal(box.style.display, 'none', 'hidden until the script answers');
    assert.match(box.textContent ?? '', /本站独立访客/);
    assert.match(box.textContent ?? '', /人/);
    assert.ok(box.querySelector('#busuanzi_value_site_uv'), 'value span carries the id busuanzi fills');
    const script = appended.find((el) => el.tagName === 'SCRIPT') as HTMLScriptElement | undefined;
    assert.ok(script, 'JSONP request is injected');
    const callback = new URL(script.getAttribute('src') ?? '').searchParams.get('jsonpCallback');
    assert.ok(callback, 'callback name is sent in the query');
    const fn = (window as unknown as Record<string, (data: Record<string, number>) => void>)[callback];
    assert.equal(typeof fn, 'function');
    await act(async () => {
      fn({ site_uv: 577911, site_pv: 577912, page_pv: 1 });
    });
    assert.equal(box.style.display, 'inline');
    assert.match(box.textContent ?? '', /本站独立访客 577911 人/);
    assert.equal(window.localStorage.getItem('surge-modules:uv:v1'), '577911');
  });

  await test('the busuanzi JSONP request is injected once from the footer', () => {
    const scripts = appended.filter((el) => el.tagName === 'SCRIPT') as HTMLScriptElement[];
    assert.equal(scripts.length, 1);
    assert.match(
      scripts[0].getAttribute('src') ?? '',
      /^https:\/\/busuanzi\.ibruce\.info\/busuanzi\?jsonpCallback=__busuanzi_uv_/,
    );
    assert.match(scripts[0].getAttribute('data-busuanzi') ?? '', /^__busuanzi_uv_/);
  });
} finally {
  await act(async () => root.unmount());
  host.remove();
  await dom.happyDOM.close();
}

console.log(`\nfooter-visit: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
