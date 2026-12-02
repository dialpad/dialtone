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

// One warning per occurrence, and each names what to use for the declaration's property.
const cases = [
  ['padding: var(--dt-size-300)', ['For padding (spacing), use "--dt-spacing-50"']],
  ['padding: var(--dt-space-300)', ['For padding (spacing), use "--dt-spacing-50"']],
  ['width: var(--dt-size-500)', ['For width (layout), use "--dt-layout-25"']],
  ['width: var(--dt-size-300)', ['No token for width (layout): no layout token at 4px']],
  ['top: var(--dt-size-500)', ['For top (no known context, so layout), use "--dt-layout-25"']],
  ['margin: var( --dt-size-300 , 4px)', ['use "--dt-spacing-50" (manual: the migration rewrites only']],
  ['margin: var(--dt-x, var(--dt-size-300))', ['For margin (spacing), use "--dt-spacing-50".']],
  ['border: var(--dt-size-100) solid var(--dt-color-border-success)', ['use "--dt-size-border-100"', 'use "--dt-color-border-positive"']],
  ['padding: var(--dt-size-300) var(--dt-size-300)', ['use "--dt-spacing-50"', 'use "--dt-spacing-50"']],
  ['color: var(--dt-badge-color-foreground-success)', ['use "--dt-badge-color-foreground-positive"']],
  ['border-color: var(--dt-inputs-color-border-success)', ['use "--dt-inputs-color-border-positive"']],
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
