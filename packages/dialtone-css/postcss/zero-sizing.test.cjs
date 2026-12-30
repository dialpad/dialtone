/**
 * The zero sizing classes (d-wmn-0 and siblings) are exact aliases of the deprecated d-wmn0 names,
 * cascade position included. Reads the built files: run `dialtone-css:build` first.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const postcss = require('node:module').createRequire(path.resolve(__dirname, '../../dialtone-tokens/package.json'))('postcss');

const DIST = path.resolve(__dirname, '../lib/dist');
const PROPERTIES = {
  h: 'block-size',
  w: 'inline-size',
  hmn: 'min-block-size',
  hmx: 'max-block-size',
  wmn: 'min-inline-size',
  wmx: 'max-inline-size',
};

const rulesOf = file => {
  const rules = [];
  postcss.parse(fs.readFileSync(path.join(DIST, file), 'utf8')).walkRules(rule => rules.push(rule));
  return rules;
};

for (const file of ['dialtone.css', 'no-layers/dialtone.css']) {
  test(`${file}: each -0 sizing rule sits right after the class it replaces`, () => {
    const rules = rulesOf(file);
    const zeroSizing = /^\.d-(h|w|hmn|hmx|wmn|wmx|size)-0$/;
    const zeroSelectors = rules.map(rule => rule.selector).filter(selector => zeroSizing.test(selector));
    assert.deepEqual(zeroSelectors.sort(), Object.keys(PROPERTIES).map(prefix => `.d-${prefix}-0`).sort());

    for (const [prefix, prop] of Object.entries(PROPERTIES)) {
      const index = rules.findIndex(rule => rule.selector === `.d-${prefix}-0`);
      assert.equal(rules[index - 1].selector, `.d-${prefix}0`, `.d-${prefix}-0`);
      assert.deepEqual(
        rules[index].nodes.map(node => [node.prop, node.value, node.important]),
        [[prop, '0', true]],
        `.d-${prefix}-0`,
      );
    }
  });
}

test('lookup data points each old zero class at a class that exists and is current', () => {
  const docs = JSON.parse(fs.readFileSync(path.join(DIST, 'dialtone-docs.json'), 'utf8'));
  for (const prefix of Object.keys(PROPERTIES)) {
    const { metadata, values } = docs[`d-${prefix}0`];
    assert.deepEqual(metadata.alternatives, [`d-${prefix}-0`]);
    assert.deepEqual(docs[`d-${prefix}-0`]?.values, values);
    assert.ok(!docs[`d-${prefix}-0`].metadata?.deprecated, `d-${prefix}-0 is deprecated`);
  }
});
