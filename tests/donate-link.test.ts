/**
 * The support entry.
 *
 * Two placements and one rule: the link goes to the operator's page and nowhere
 * else, with no tracking parameters and nothing about the visitor attached.
 */
import assert from 'node:assert/strict';
import { siteConfig, hasLink } from '../src/config/site';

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

test('the donate URL is configured and is an absolute https URL', () => {
  assert.ok(hasLink(siteConfig.donateUrl), 'donateUrl must be set');
  const url = new URL(siteConfig.donateUrl);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.hostname, 'afdian.com');
});

test('no tracking parameters ride along with a click', () => {
  const url = new URL(siteConfig.donateUrl);
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) {
    assert.equal(url.searchParams.has(key), false, key);
  }
  assert.equal(url.search, '');
});

test('the path points at the operator page, not the site root', () => {
  const url = new URL(siteConfig.donateUrl);
  assert.ok(url.pathname.startsWith('/a/'), url.pathname);
  assert.ok(url.pathname.length > 3);
});

test('an empty value hides the entry instead of rendering a dead link', () => {
  assert.equal(hasLink(''), false);
  assert.equal(hasLink('   '), false);
  assert.equal(hasLink(undefined), false);
});

console.log(`donate-link: ${passed}/${passed} passed`);
