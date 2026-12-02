import { testRule } from 'stylelint-test-rule-node';
// The package test script already uses node --test on its supported Node 18 floor.
// eslint-disable-next-line n/no-unsupported-features/node-builtins
import { test } from 'node:test';
import assert from 'node:assert/strict';
import stylelint from 'stylelint';

import plugin from '../../../lib/rules/no-deprecated-size-tokens.js';

const {
  rule: { messages, ruleName },
} = plugin;

const GUIDE = 'https://dialtone.dialpad.com/guides/migration/layout-and-spacing-tokens/';
const run = migration => `. Run: npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --only ${migration} --dry-run`;
const advice = (name, text, migration = 'size-to-layout') =>
  messages.deprecated(`"${name}" is deprecated in Dialtone 10. ${text} Migration: ${migration}, ${GUIDE}${run(migration)}`);
// The migration won't rewrite this occurrence, so the message names no command.
const manualAdvice = (name, text) =>
  messages.deprecated(`"${name}" is deprecated in Dialtone 10. ${text} Migration: size-to-layout, ${GUIDE}`);

testRule({
  plugins: [plugin],
  ruleName,
  config: true,
  customSyntax: 'postcss-less',

  accept: [
    {
      code: '.card { width: var(--dt-layout-500); }',
      description: 'layout token (correct)',
    },
    {
      code: '.card { padding: var(--dt-spacing-400); }',
      description: 'spacing token for padding (correct)',
    },
    {
      code: '.card { border-width: var(--dt-size-border-100); border-radius: var(--dt-size-radius-300); }',
      description: 'border and radius size tokens are current (correct)',
    },
    {
      code: '.card { width: var(--dt-size-base); }',
      description: '--dt-size-base is not deprecated (correct)',
    },
  ],

  reject: [
    {
      code: '.card { width: var(--dt-size-500); }',
      description: 'size token in a layout property names the layout token',
      message: advice('--dt-size-500', 'For width (layout), use "--dt-layout-25".'),
    },
    {
      code: '.card { width: var(--dt-size-300); }',
      description: 'size token with no token for the property names the gap',
      message: manualAdvice('--dt-size-300', 'No token for width (layout): no layout token at 4px. Review manually.'),
    },
    {
      code: '.card { padding: var(--dt-space-400); }',
      description: 'space tokens are included by default, so a size-only config keeps flagging them',
      message: advice('--dt-space-400', 'For padding (spacing), use "--dt-spacing-100".', 'space-to-spacing'),
    },
    {
      code: '.card { top: var(--dt-space-400); }',
      description: 'a space token in an inset property gets the same spacing advice as from the space rule',
      message: advice('--dt-space-400', 'For top (spacing), use "--dt-spacing-100".', 'space-to-spacing'),
    },
    {
      code: '.card { padding: var(--dt-size-400) var(--dt-size-200); }',
      description: 'one warning per occurrence in a shorthand',
      warnings: [
        { message: advice('--dt-size-400', 'For padding (spacing), use "--dt-spacing-100".') },
        { message: advice('--dt-size-200', 'For padding (spacing), use "--dt-spacing-25".') },
      ],
    },
  ],
});

test('includeSpaceTokens: false leaves space tokens to the space rule', async () => {
  const result = await stylelint.lint({
    code: '.card { padding: var(--dt-space-400) var(--dt-size-400); }',
    config: { plugins: [plugin], rules: { [ruleName]: [true, { includeSpaceTokens: false }] } },
  });
  assert.deepEqual(result.results[0].warnings.map(warning => warning.text.match(/^"([^"]+)"/)[1]), ['--dt-size-400']);
});
