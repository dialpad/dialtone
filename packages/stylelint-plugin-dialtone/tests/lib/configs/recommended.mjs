// The package test script already uses node --test on its supported Node 18 floor.
// eslint-disable-next-line n/no-unsupported-features/node-builtins
import { test } from 'node:test';
import assert from 'node:assert/strict';
import stylelint from 'stylelint';

import recommended from '../../../lib/configs/recommended.js';

const lint = async (declaration) => {
  const result = await stylelint.lint({ code: `.card { ${declaration} }`, config: recommended });
  return result.results[0].warnings;
};

// Cases that depend on the three rules running together; each rule's own cases are in its test.
const cases = [
  // includeSpaceTokens: false hands space tokens to the space rule, so one warning, not two.
  ['padding: var(--dt-space-300)', ['For padding (spacing), use "--dt-spacing-50"']],
  ['top: var(--dt-size-500)', ['For top (no known context, so layout), use "--dt-layout-25"']],
  ['margin: var( --dt-size-300 , 4px)', ['use "--dt-spacing-50" (manual: the migration rewrites only']],
  ['margin: var(--dt-x, var(--dt-size-300))', ['For margin (spacing), use "--dt-spacing-50".']],
  ['border: var(--dt-size-100) solid var(--dt-color-border-success)', ['use "--dt-size-border-100"', 'use "--dt-color-border-positive"']],
];

for (const [declaration, expected] of cases) {
  test(`recommended: ${declaration}`, async () => {
    const warnings = await lint(declaration);
    assert.equal(warnings.length, expected.length, warnings.map(warning => warning.text).join('\n'));
    warnings.forEach((warning, index) => {
      assert.equal(warning.severity, 'warning');
      assert.ok(warning.text.includes(expected[index]), warning.text);
    });
  });
}

test('recommended: --dt-size-base is not deprecated', async () => {
  assert.deepEqual(await lint('width: var(--dt-size-base)'), []);
});

test('recommended: a warning after an inline comment covers the token itself', async () => {
  const declaration = 'margin: 0 /* inline */ var(--dt-size-300)';
  const [warning] = await lint(declaration);
  // `.card { ` is 8 characters before the declaration; columns are 1-based.
  const start = 8 + declaration.indexOf('var(') + 1;
  assert.deepEqual([warning.column, warning.endColumn], [start, start + 'var(--dt-size-300)'.length]);
});

test('recommended: a token inside a comment is not reported', async () => {
  assert.deepEqual(await lint('margin: 0 /* was var(--dt-size-300) */'), []);
});
