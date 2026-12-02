/**
 * Release diff presentation.
 *
 * The changelog has to describe a release without inventing anything: the
 * order of section chips, the wording for a diff-less bump, and the "first
 * listed" case all come from these pure helpers.
 */
import assert from 'node:assert/strict';
import {
  changeKind,
  describeChange,
  parts,
  SECTION_LABELS,
  versionLabel,
} from '../src/lib/releaseChange';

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

test('section chips follow the order a module file is read in', () => {
  const rows = parts({
    sections: {
      MITM: { added: 1, removed: 0 },
      Script: { added: 2, removed: 0 },
      Rule: { added: 3, removed: 1 },
    },
  });
  assert.deepEqual(rows.map((r) => r.name), ['Rule', 'Script', 'MITM']);
  assert.deepEqual(rows.map((r) => r.label), ['规则', '脚本', 'MITM 主机']);
});

test('an unknown section keeps its upstream name and sorts last', () => {
  const rows = parts({
    sections: {
      Weird: { added: 1, removed: 0 },
      Rule: { added: 1, removed: 0 },
    },
  });
  assert.deepEqual(rows.map((r) => r.name), ['Rule', 'Weird']);
  assert.equal(rows[1].label, 'Weird');
});

test('zero deltas are dropped instead of rendering +0 −0', () => {
  assert.deepEqual(parts({ sections: { Rule: { added: 0, removed: 0 } } }), []);
});

test('kind labels distinguish the four cases', () => {
  assert.equal(changeKind(null), 'none');
  assert.equal(changeKind({ type: 'added' }), 'added');
  assert.equal(changeKind({ kind: 'added', sections: {} }), 'added');
  assert.equal(changeKind({ kind: 'version-only', sections: {} }), 'version-only');
  assert.equal(changeKind({ kind: 'no-visible-change', sections: {} }), 'meta-only');
  assert.equal(
    changeKind({ kind: 'content', sections: { Script: { added: 1, removed: 0 } } }),
    'content',
  );
});

test('every translated section key exists', () => {
  for (const [name, key] of Object.entries(SECTION_LABELS)) {
    assert.equal(typeof key, 'string', name);
    assert.ok(key.length > 0, name);
  }
});

test('version labels never double the v prefix', () => {
  assert.equal(versionLabel('1.0.5'), 'v1.0.5');
  assert.equal(versionLabel('v2.1.0'), 'v2.1.0');
  assert.equal(versionLabel('V2.1.0'), 'v2.1.0');
  assert.equal(versionLabel(''), '');
});

test('one-line summaries cover every kind', () => {
  const t = (k: string) => k;
  assert.equal(describeChange(null, t), '无差异记录');
  assert.equal(describeChange({ type: 'added' }, t), '首次收录');
  assert.equal(describeChange({ kind: 'version-only' }, t), '仅版本号变化');
  assert.equal(describeChange({ kind: 'no-visible-change' }, t), '仅说明信息变化');
  assert.equal(
    describeChange({ sections: { Rule: { added: 2, removed: 1 } } }, t),
    '规则 +2 −1',
  );
  assert.equal(
    describeChange(
      { kind: 'script-updated', scripts: [{ name: 'tieba-daily.js', url: 'u' }] },
      t,
    ),
    '脚本更新：tieba-daily.js',
  );
  assert.equal(changeKind({ kind: 'script-updated', sections: {} }), 'script-updated');
});

console.log(`release-change: ${passed}/${passed} passed`);
