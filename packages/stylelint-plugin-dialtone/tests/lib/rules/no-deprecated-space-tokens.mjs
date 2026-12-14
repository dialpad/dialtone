import { testRule } from 'stylelint-test-rule-node';

import plugin from '../../../lib/rules/no-deprecated-space-tokens.js';

const {
  rule: { messages, ruleName },
} = plugin;

const GUIDE = 'https://dialtone.dialpad.com/guides/migration/layout-and-spacing-tokens/';
const advice = (name, text) =>
  messages.deprecated(`"${name}" is deprecated in Dialtone 10. ${text} Migration: space-to-spacing, ${GUIDE}`);

testRule({
  plugins: [plugin],
  ruleName,
  config: true,
  customSyntax: 'postcss-less',

  accept: [
    {
      code: '.card { padding: var(--dt-spacing-100); }',
      description: 'spacing token (correct)',
    },
    {
      code: '.card { padding: var(--dt-size-400); margin: var(--dt-size-400-negative); width: var(--dt-size-50-percent); }',
      description: 'size tokens are reported by no-deprecated-size-tokens, not this rule',
    },
  ],

  reject: [
    {
      code: '.card { padding: var(--dt-space-400); }',
      description: 'space token usage (deprecated)',
      message: advice('--dt-space-400', 'For padding (spacing), use "--dt-spacing-100".'),
    },
    {
      code: '.card { margin: var(--dt-space-400-negative); }',
      description: 'negative space token usage (deprecated)',
      message: advice('--dt-space-400-negative', 'For margin (spacing), use "--dt-spacing-100-negative".'),
    },
    {
      code: '.card { top: var(--dt-space-400); }',
      description: 'inset properties keep the spacing replacement',
      message: advice('--dt-space-400', 'For top (spacing), use "--dt-spacing-100".'),
    },
    {
      code: '.card { padding: var(--dt-space-400) var(--dt-space-500); }',
      description: 'multiple space tokens in one declaration (deprecated)',
      warnings: [
        { message: advice('--dt-space-400', 'For padding (spacing), use "--dt-spacing-100".') },
        { message: advice('--dt-space-500', 'For padding (spacing), use "--dt-spacing-200".') },
      ],
    },
  ],
});

// The package test script already uses node --test on its supported Node 18 floor.
// eslint-disable-next-line n/no-unsupported-features/node-builtins
import { test } from 'node:test';
import assert from 'node:assert/strict';
import stylelint from 'stylelint';

test('unsupported spacing values, percentages and property contexts say to review manually', async () => {
  const result = await stylelint.lint({
    code: '.card { gap: var(--dt-space-720); width: var(--dt-space-50-percent); max-width: var(--dt-space-400); }',
    config: { plugins: [plugin], rules: { [ruleName]: true } },
  });
  const warnings = result.results[0].warnings.map(warning => warning.text);
  assert.equal(warnings.length, 3);
  assert.match(warnings[0], /No token for gap \(spacing\): no spacing token at 72px\. Review manually\./);
  assert.match(warnings[1], /use "--dt-layout-50-percent" \(manual\)/);
  const noLayout = /No layout replacement is recorded for max-width \(layout\); for spacing, "--dt-spacing-100"/;
  assert.match(warnings[2], noLayout);
});

test('names no migration command while a fixed helper is pending', async () => {
  const result = await stylelint.lint({ code: '.card { padding: var(--dt-space-400); }', config: { plugins: [plugin], rules: { [ruleName]: true } } });
  assert.doesNotMatch(result.results[0].warnings[0].text, /npx|dialtone-migrat/);
});
