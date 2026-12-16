/** Test the real client, not a copy of its cache implementation. */
import assert from 'node:assert/strict';

const categories = [{
  id: 'tools', name: '工具', slug: 'tools', description: '回归分类',
  icon: null, sortOrder: 1, moduleCount: 3,
}];
const json = () => new Response(JSON.stringify(categories), {
  headers: { 'content-type': 'application/json' },
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

let passed = 0;
const failures: string[] = [];
async function test(name: string, run: () => Promise<void>) {
  const originalFetch = globalThis.fetch;
  try { await run(); passed++; console.log(`  ✓ ${name}`); }
  catch (error) { failures.push(`${name}: ${error}`); console.error(`  ✗ ${name}: ${error}`); }
  finally { globalThis.fetch = originalFetch; }
}

// Literal query suffixes give each scenario its own apiClient module/cache in
// the existing esbuild runner. Do not use a computed import: it escapes bundling
// and would make Node try to load the uncompiled TypeScript source at runtime.
await test('concurrent category requests share one fetch and later calls reuse the success', async () => {
  let calls = 0;
  const pending = deferred<Response>();
  globalThis.fetch = async (input) => {
    assert.equal(String(input), '/data/categories.json');
    calls++;
    return pending.promise;
  };
  const { api } = await import('../src/services/apiClient?categories-cache=success');
  const requests = [api.listCategories(), api.listCategories(), api.listCategories()];
  assert.equal(calls, 1, 'deduplicate while the first response is still pending');
  pending.resolve(json());
  assert.deepEqual(await Promise.all(requests), [categories, categories, categories]);
  assert.deepEqual(await api.listCategories(), categories, 'reuse after the first request settles');
  assert.deepEqual(await Promise.all([api.listCategories(), api.listCategories()]), [categories, categories]);
  assert.equal(calls, 1, 'successful categories must remain cached for later visits');
});

await test('a shared network rejection clears the cache so a retry can succeed and stay cached', async () => {
  let calls = 0;
  const pending = deferred<Response>();
  globalThis.fetch = async (input) => {
    assert.equal(String(input), '/data/categories.json');
    calls++;
    return calls === 1 ? pending.promise : json();
  };
  const { api } = await import('../src/services/apiClient?categories-cache=network-failure');
  // Observe both rejections before rejecting fetch: no unhandled rejection.
  const rejected = Promise.allSettled([api.listCategories(), api.listCategories()]);
  assert.equal(calls, 1, 'failed concurrent callers must also share one fetch');
  pending.reject(new Error('offline'));
  for (const result of await rejected) {
    assert.equal(result.status, 'rejected');
    if (result.status === 'rejected') assert.equal(result.reason.code, 'network_error');
  }
  assert.deepEqual(await api.listCategories(), categories, 'retry fetches instead of reusing the rejected promise');
  assert.equal(calls, 2);
  assert.deepEqual(await api.listCategories(), categories);
  assert.equal(calls, 2, 'the successful retry is cached');
});

await test('an HTTP failure is not cached and concurrent retries share their new request', async () => {
  let calls = 0;
  const retry = deferred<Response>();
  globalThis.fetch = async (input) => {
    assert.equal(String(input), '/data/categories.json');
    calls++;
    return calls === 1
      ? new Response('{}', { status: 503, headers: { 'content-type': 'application/json' } })
      : retry.promise;
  };
  const { api } = await import('../src/services/apiClient?categories-cache=http-failure');
  await assert.rejects(api.listCategories(), { name: 'ApiError', status: 503 });
  assert.equal(calls, 1);
  const requests = [api.listCategories(), api.listCategories()];
  assert.equal(calls, 2, 'only one fresh request is started after eviction');
  retry.resolve(json());
  assert.deepEqual(await Promise.all(requests), [categories, categories]);
  assert.deepEqual(await api.listCategories(), categories);
  assert.equal(calls, 2, 'the successful replacement promise remains reusable');
});

console.log(`\napi-cache: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
