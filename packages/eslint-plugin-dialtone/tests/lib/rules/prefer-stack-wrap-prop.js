/**
 * @fileoverview Detects `d-fw-wrap` on DtStack where the `wrap` prop applies
 */
'use strict';

const rule = require('../../../lib/rules/prefer-stack-wrap-prop');
const plugin = require('../../../lib');
const { RuleTester } = require('eslint');
const assert = require('assert');

const ruleTester = new RuleTester({
  languageOptions: {
    parser: require('vue-eslint-parser'),
    parserOptions: { ecmaVersion: 'latest' },
  },
});

describe('prefer-stack-wrap-prop registration', function () {
  it('is exported but not recommended, so it runs only when enabled', function () {
    assert.strictEqual(plugin.rules['prefer-stack-wrap-prop'], rule);
    assert.strictEqual(rule.meta.docs.recommended, false);
    assert.strictEqual(plugin.configs, undefined);
  });
});

ruleTester.run('prefer-stack-wrap-prop', rule, {
  valid: [
    '<template><dt-stack wrap>...</dt-stack></template>',
    '<template><dt-stack class="d-fw-wrap-reverse d-fw-nowrap md:d-fw-wrap">...</dt-stack></template>',
    '<template><div class="d-d-flex d-fw-wrap">...</div></template>',
    '<template><dt-stack :class="{ \'d-fw-nowrap\': compact }">...</dt-stack></template>',
    '<template><pre v-pre><dt-stack class="d-fw-wrap">...</dt-stack></pre></template>',
    // Only string values count, not comments or regular expressions in the binding.
    '<template><dt-stack :class="classes /* d-fw-wrap is handled elsewhere */">...</dt-stack></template>',
    '<template><dt-stack :class="{ wide: / d-fw-wrap /.test(mode) }">...</dt-stack></template>',
    // A template string with expressions can't be read, so its parts don't count.
    '<template><dt-stack :class="`d-fw-wrap${\'-reverse\'}`">...</dt-stack></template>',
    '<template><dt-stack :class="`prefix-${\'d-fw-wrap\'}`">...</dt-stack></template>',
  ],
  invalid: [
    {
      code: '<template><dt-stack direction="row" class="d-p-100 d-fw-wrap">...</dt-stack></template>',
      errors: [{ messageId: 'useWrapProp' }],
    },
    {
      code: '<template><DtStack class="d-fw-wrap" /></template>',
      errors: [{ messageId: 'useWrapProp' }],
    },
    {
      code: '<template><dt-stack :class="[\'d-p-100\', compact ? \'d-fw-wrap\' : \'\']">...</dt-stack></template>',
      errors: [{ messageId: 'useWrapPropInBinding' }],
    },
    {
      code: '<template><dt-stack :class="`d-p-100 d-fw-wrap`">...</dt-stack></template>',
      errors: [{ messageId: 'useWrapPropInBinding' }],
    },
  ],
});
