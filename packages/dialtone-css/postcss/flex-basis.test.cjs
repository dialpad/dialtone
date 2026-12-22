const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// Use the token builder's declared PostCSS dependency; this is a build-pipeline test.
const postcss = require('node:module').createRequire(path.resolve(__dirname, '../../dialtone-tokens/package.json'))('postcss');
const responsiveVariations = require('../../postcss-responsive-variations/index.js');
const { LAYOUT_STOPS } = require('./constants.cjs');

const BUILT_CSS = path.resolve(__dirname, '../lib/dist/dialtone.css');
const SHORTHANDS = ['0', '1', '2', '3', '4', '5', '-unset', '-none', '-equal'].map(suffix => `.d-fl${suffix}`);
const UTILITY_VALUES = new Map([
  ['auto', 'auto'],
  ['0', '0'],
  ...LAYOUT_STOPS.map(stop => [String(stop), `var(--dt-layout-${stop})`]),
]);

let source;
let builtRules;

before(() => {
  source = fs.readFileSync(BUILT_CSS, 'utf8');
  builtRules = rulesOf(postcss.parse(source));
});

function ancestors (node) {
  const list = [];
  for (let parent = node.parent; parent && parent.type !== 'root'; parent = parent.parent) list.push(parent);
  return list;
}

const layerOf = node => ancestors(node).find(parent => parent.type === 'atrule' && parent.name === 'layer')?.params;
const mediaOf = node => ancestors(node).find(parent => parent.type === 'atrule' && parent.name === 'media')?.params;

/** Rules in source order, so an index comparison is a source order comparison. */
function rulesOf (cssRoot) {
  const rules = [];
  cssRoot.walkRules(rule => rules.push(rule));
  return rules;
}

const declarationOf = (rule, prop) => rule.nodes.find(node => node.type === 'decl' && node.prop === prop);

test('emits one flex-basis utility for auto, 0 and every layout stop', () => {
  const found = new Map();
  for (const rule of builtRules) {
    const match = rule.selector.match(/^\.d-fl-basis-(\w+)$/);
    if (!match) continue;
    const { value, important } = declarationOf(rule, 'flex-basis');
    assert.equal(important, true, rule.selector);
    assert.equal(layerOf(rule), 'dialtone.utilities', rule.selector);
    assert.ok(!found.has(match[1]), `duplicate ${rule.selector}`);
    found.set(match[1], value);
  }
  assert.deepEqual(found, UTILITY_VALUES);
});

test('emits a DtBox rule for every value the flexBasis prop accepts', async () => {
  const { LAYOUT_SIZE_VALUES } = await import('../../dialtone-vue/common/constants/layout.js');
  for (const value of ['auto', ...LAYOUT_SIZE_VALUES]) {
    const selector = `.d-box--flex-basis-${value}`;
    const rule = builtRules.find(candidate => candidate.selector === selector);
    assert.ok(rule, `missing ${selector}`);
    const declaration = declarationOf(rule, 'flex-basis');
    assert.equal(declaration.value, UTILITY_VALUES.get(value), selector);
    assert.notEqual(declaration.important, true, selector);
    assert.equal(layerOf(rule), 'dialtone.components', selector);
  }
  const percentage = builtRules.find(rule => /^\.d-box--flex-basis-\d+p$/.test(rule.selector));
  assert.equal(percentage, undefined);
});

test('places every basis utility after every flex shorthand utility, so the basis wins', () => {
  const rules = builtRules;
  const shorthands = rules.filter(rule => SHORTHANDS.includes(rule.selector) && declarationOf(rule, 'flex'));
  assert.deepEqual(shorthands.map(rule => rule.selector).sort(), [...SHORTHANDS].sort());
  assert.ok(shorthands.every(rule => layerOf(rule) === 'dialtone.utilities'));

  const firstBasis = rules.findIndex(rule => rule.selector.startsWith('.d-fl-basis-'));
  const lastShorthand = Math.max(...shorthands.map(rule => rules.indexOf(rule)));
  assert.ok(firstBasis > lastShorthand, `first basis ${firstBasis}, last shorthand ${lastShorthand}`);
});

for (const layer of ['dialtone.utilities', undefined]) {
  test(`keeps basis after the shorthand in responsive variants (layer: ${layer})`, async () => {
    const result = await postcss([
      responsiveVariations({ classes: ['.d-fl-basis-200', '.d-fl1'], layer }),
    ]).process(source, { from: undefined });
    const rules = rulesOf(result.root);
    const variants = rules.filter(rule => /^\.md\\:d-fl(1|-basis-200)$/.test(rule.selector));
    const lastBase = Math.max(...['.d-fl1', '.d-fl-basis-200']
      .map(selector => rules.findIndex(rule => rule.selector === selector)));

    assert.deepEqual(variants.map(rule => rule.selector), ['.md\\:d-fl1', '.md\\:d-fl-basis-200']);
    for (const variant of variants) {
      assert.ok(rules.indexOf(variant) > lastBase, `${variant.selector} comes before its base rules`);
      assert.equal(mediaOf(variant), '(min-width: 640px)');
      // Layered !important beats unlayered !important, so the layer option decides
      // whether a variant can override a layered base class at all.
      assert.equal(layerOf(variant), layer);
      const base = rules.find(rule => `.md\\:${rule.selector.slice(1)}` === variant.selector);
      assert.deepEqual(variant.nodes.map(String), base.nodes.map(String), variant.selector);
    }
  });
}
