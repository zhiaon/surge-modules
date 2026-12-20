/**
 * Ad slots.
 *
 * The rule that matters: with no configuration the site makes zero requests to
 * an ad network. A slot is only rendered, and a script only loaded, once an id
 * is filled in — otherwise the homepage would carry an empty bordered box and
 * every visitor would be flagged by a third party for nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The runner executes the bundled file from the repo root, so cwd is stable
// (import.meta.dirname would point at node_modules/.test-build).
const root = process.cwd();
const site = readFileSync(join(root, 'src/config/site.ts'), 'utf8');
const slot = readFileSync(join(root, 'src/components/ads/AdSlot.tsx'), 'utf8');
const html = readFileSync(join(root, 'index.html'), 'utf8');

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

test('a direct sponsor slot is configured without an ad network', () => {
  assert.match(site, /provider:\s*'custom'/, 'custom sponsor provider is enabled');
  assert.match(site, /custom:\s*\{/, 'sponsor content is configured');
  assert.match(site, /placements:\s*\['home'\]/, 'sponsor appears in the home first-screen slot');
  assert.match(site, /吹雪云/, 'airport sponsor is configured');
  assert.match(site, /label:\s*'站长推荐用的机场'/, 'custom eyebrow replaces the ad label');
  assert.match(site, /https:\/\/xn--9kqs1lo79d\.com\/#\/register\?code=CDFolnoJ/, 'sponsor link is the airport referral');
  assert.match(slot, /rel="sponsored noopener noreferrer"/, 'sponsor link is marked sponsored');
  assert.match(slot, /sponsor-breath/, 'sponsor card carries the breathing gradient layer');
});

test('the HTML shell carries only the verification snippet', () => {
  // Exactly one ad-network script: the AdSense site-ownership snippet. Adding a
  // second one (or a different network) would mean ads are being requested
  // before the operator configured them.
  const srcs = [...html.matchAll(/src="(https:\/\/[^"]+)"/g)].map((m) => m[1]);
  const adSrcs = srcs.filter((u) => /googlesyndication|doubleclick|carbonads|adservice/.test(u));
  assert.deepEqual(adSrcs, [
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3976664645768761',
  ]);
});

test('the verification id and the client id agree', () => {
  const meta = html.match(/name="google-adsense-account" content="(ca-pub-\d+)"/);
  const script = html.match(/adsbygoogle\.js\?client=(ca-pub-\d+)/);
  assert.ok(meta && script, 'both tags must be present');
  assert.equal(meta[1], script[1]);
});

test('the slot renders nothing when unconfigured', () => {
  assert.match(slot, /if \(!enabled\) return null;/);
});

test('the loader reuses the snippet already in the page', () => {
  // index.html loads adsbygoogle for verification, so the slot must not inject
  // a second copy of the same script.
  assert.match(slot, /function alreadyLoaded\(\): boolean/);
  assert.match(slot, /if \(alreadyLoaded\(\)\) return Promise\.resolve\(\);/);
  assert.match(slot, /if \(scriptPromise\) return scriptPromise;/);
});

test('each placement has a reserved height', () => {
  for (const placement of ['home', 'list', 'content', 'footer']) {
    assert.ok(
      new RegExp(`\\b${placement}:\\s*'h-\\[`).test(slot),
      `missing height for ${placement}`,
    );
  }
});

test('a failed ad request is swallowed, never surfaced', () => {
  assert.match(slot, /\.catch\(\(\) => undefined\)/);
});

test('the slot is labelled as an ad', () => {
  assert.match(slot, /aria-label=\{t\('赞助内容'\)\}/);
  assert.match(slot, /\{t\('广告'\)\}/);
});

test('ads.txt authorises exactly this publisher', () => {
  const ads = readFileSync(join(root, 'public/ads.txt'), 'utf8').trim();
  assert.equal(ads, 'google.com, pub-3976664645768761, DIRECT, f08c47fec0942fa0');
});

console.log(`ad-slot: ${passed}/${passed} passed`);
