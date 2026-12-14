// The lint plugins' generated parser and property routes, checked against the real
// size-to-layout helper so lint advice and the helper's rewrite name the same token.
// Run: node --test scripts/tests/token-occurrences.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import sizeToLayout from '../../packages/dialtone-css/lib/build/js/dialtone_migration_helper/configs/size-to-layout.mjs';
import { applyConfigUntilStable } from '../../packages/dialtone-css/lib/build/js/dialtone_migrate/config_migration.mjs';

const require = createRequire(import.meta.url);
const { findTokenOccurrences, classifyProperty } = require('../lib/token-occurrences.cjs');
const { PROPERTY_ROUTES } = require('../../packages/stylelint-plugin-dialtone/lib/generated/deprecated-tokens.json');

describe('token occurrences', () => {
  it('finds whitespace, fallback and nested forms, and marks only var(--name) canonical', () => {
    const found = findTokenOccurrences('var( --dt-size-300 , 4px) var(--dt-x, var(--dt-size-300)) var(--dt-size-300)');
    assert.deepEqual(found.map(({ name, canonical }) => [name, canonical]), [
      ['--dt-size-300', false],
      ['--dt-x', false],
      ['--dt-size-300', true],
      ['--dt-size-300', true],
    ]);
  });

  it('skips comments and CSS strings, but not a quoted /* or a Less ~"…" escape', () => {
    const names = value => findTokenOccurrences(value).map(({ name }) => name);
    assert.deepEqual(names('"/*" var(--dt-size-400) /* var(--dt-size-300) */'), ['--dt-size-400']);
    assert.deepEqual(names('"var(--dt-size-300)"'), []);
    assert.deepEqual(names('~"calc(100% - var(--dt-size-500))"'), ['--dt-size-500']);
    assert.deepEqual(names('~"var(--dt-size-500)" var(--dt-size-300) "x"'), ['--dt-size-500', '--dt-size-300']);
    assert.deepEqual(names('"a\\\nvar(--dt-size-300)"'), []);
    assert.deepEqual(names('url( //cdn.example.com/a.png) var(--dt-size-300) // var(--dt-size-500)'), ['--dt-size-300']);
    assert.deepEqual(names('calc(// var(--dt-size-500)\n1px)'), []);
  });

  it('reads only a whole var() function with a whole token name', () => {
    const names = value => findTokenOccurrences(value).map(({ name }) => name);
    assert.deepEqual(names('custom-var(--dt-size-300) var(--dt-size-300é)'), []);
    assert.deepEqual(names('var(--app-é, var(--dt-size-300))'), ['--dt-size-300']);
    // CSS whitespace is space, tab and line breaks; a no-break space is part of the name.
    assert.deepEqual(names('var(--dt-size-300\u00A0)'), []);
    assert.deepEqual(names('évar(--dt-size-300) var(--dt-size-300)'), ['--dt-size-300']);
    assert.deepEqual(names('"a\\\r\nvar(--dt-size-300)" var(--dt-size-500)'), ['--dt-size-500']);
  });

  it('reads deeply nested fallbacks without recursion', () => {
    const value = 'var(--a, '.repeat(20000) + 'var(--dt-size-300)' + ')'.repeat(20000);
    assert.deepEqual(findTokenOccurrences(value).map(({ name }) => name).slice(-1), ['--dt-size-300']);
  });
});

describe('lint property routes agree with size-to-layout', () => {
  // --dt-size-400 maps to a different token in each of the four contexts.
  const family = { 'spacing-100': 'spacing', 'layout-8px': 'layout', 'size-border-400': 'border', 'size-radius-400': 'radius' };
  const properties = [
    'padding', 'margin-inline-start', 'gap', 'inset-block-start', 'scroll-padding-block', '--badge-gap',
    'width', 'min-block-size', 'flex-basis', '--x-min-width',
    'border', 'border-inline-width', 'outline', '--popover-border-width',
    'border-radius', 'border-start-end-radius', '--notice-border-radius', '-webkit-border-radius',
    'top', 'transform', 'line-height', '--x-line-height', 'paddingInline', 'borderRadius',
  ];
  for (const property of properties) {
    it(property, () => {
      const source = `.a {\n  ${property}: var(--dt-size-400);\n}\n/* end */\n`;
      const rewritten = /var\(--dt-([a-z0-9-]+)\)/.exec(applyConfigUntilStable(sizeToLayout, source).data)[1];
      // A property with no route falls back to the layout entry, as the helper does.
      assert.equal(classifyProperty(property, PROPERTY_ROUTES) ?? 'layout', family[rewritten]);
    });
  }
});
