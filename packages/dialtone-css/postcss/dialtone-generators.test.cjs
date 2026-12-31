const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const postcss = require('postcss');
const dialtoneGenerators = require('./dialtone-generators.cjs');
const removeLayers = require('./postcss-layer-remover.cjs');
const { FILTER_EFFECTS } = require('./constants.cjs');

const input = ':root { --dt-color-foreground-primary: #000; --dt-size-400: 8px; }';
const generate = (source = input) => postcss([dialtoneGenerators()]).process(source, { from: undefined });
const declarations = rule => rule.nodes.map(({ prop, value, important }) => [prop, value, Boolean(important)]);

function classRule (root, selector) {
  let match;
  root.walkRules(rule => {
    if (rule.selectors.includes(selector)) match = rule;
  });
  assert.ok(match, selector);
  return match;
}

describe('dialtone-generators', () => {
  it('emits color and spacing utilities in the utilities layer as important declarations', async () => {
    const { css } = await generate();
    const root = postcss.parse(css);
    for (const [selector, property] of [['.d-fc-primary', 'color'], ['.d-mt16', 'margin-block-start']]) {
      const rule = classRule(root, selector);
      assert.equal(rule.parent.name, 'layer');
      assert.equal(rule.parent.params, 'dialtone.utilities');
      assert.ok(rule.nodes.some(declaration => declaration.prop === property && declaration.important));
    }
  });

  it('does not emit color or spacing classes outside the utilities layer', async () => {
    const { css } = await generate();
    const beforeUtilities = css.split('@layer dialtone.utilities')[0];
    assert.doesNotMatch(beforeUtilities, /\.(d-fc-|d-bgc-|d-mt|d-p\d)/);
  });

  for (const [prefix, property, resetClass] of [
    ['d-blur', 'filter', 'd-filter-none'],
    ['d-bd-blur', 'backdrop-filter', 'd-bd-filter-none'],
  ]) {
    it(`registers ${prefix} stops and scopes their resets`, async () => {
      const { root } = await generate();
      const stops = [0, 1, 25, 50, 75, 100, 200, 250, 400, 600, 800, 1200, 1600];
      const effectVariable = `--d-${property}-blur`;
      const registrations = root.nodes.filter(node => node.name === 'property' && node.params === effectVariable);
      assert.deepEqual(registrations.map(declarations), [
        [['syntax', '"*"', false], ['inherits', 'false', false]],
      ]);

      const rules = [];
      root.walkRules(new RegExp(`^\\.(?:${prefix}-|${resetClass}$)`), rule => {
        assert.equal(rule.parent.params, 'dialtone.utilities');
        rules.push([rule.selector, declarations(rule)]);
      });

      assert.deepEqual(rules, [
        ...stops.map(stop => [`.${prefix}-${stop}`, [
          [effectVariable, `blur(var(--dt-blur-${stop}))`, true],
          [property, `var(${effectVariable},revert-rule)`, true],
        ]]),
        [`.${prefix}-none`, [[effectVariable, 'initial', true]]],
        [`.${resetClass}`, [[effectVariable, 'initial', true], [property, 'none', true]]],
      ]);

      const unlayered = await postcss([removeLayers()]).process(root.toString(), { from: undefined });
      assert.ok(unlayered.root.nodes.some(node => node.name === 'property' && node.params === effectVariable));
      assert.deepEqual(declarations(classRule(unlayered.root, `.${prefix}-50`)).at(-1),
        [property, `var(${effectVariable},revert-rule)`, true]);
      assert.deepEqual(declarations(classRule(unlayered.root, `.${prefix}-none`)), [[effectVariable, 'initial', true]]);
      assert.deepEqual(declarations(classRule(unlayered.root, `.${resetClass}`)), [
        [effectVariable, 'initial', true],
        [property, 'none', true],
      ]);
    });
  }

  it('composes registered effects in order for their supported properties', async () => {
    FILTER_EFFECTS.push({
      name: 'grayscale',
      properties: ['filter'],
      variants: [['filter-grayscale', 'grayscale(1)']],
    });

    try {
      const { root } = await generate();
      const composed = 'var(--d-filter-blur,var(--d-filter-grayscale,revert-rule))';
      const blur = classRule(root, '.d-blur-50');
      const grayscale = classRule(root, '.d-filter-grayscale');
      assert.deepEqual(declarations(blur), [
        ['--d-filter-blur', 'blur(var(--dt-blur-50)) var(--d-filter-grayscale,)', true],
        ['filter', composed, true],
      ]);
      assert.deepEqual(declarations(grayscale), [
        ['--d-filter-grayscale', 'grayscale(1)', true],
        ['filter', composed, true],
      ]);
      assert.deepEqual(declarations(classRule(root, '.d-bd-blur-50')).at(-1), [
        'backdrop-filter', 'var(--d-backdrop-filter-blur,revert-rule)', true,
      ]);
      assert.ok(!root.toString().includes('d-bd-filter-grayscale'));
      const filterReset = classRule(root, '.d-filter-none');
      assert.ok(blur.parent.index(filterReset) > blur.parent.index(grayscale));
      assert.deepEqual(declarations(classRule(root, '.d-blur-none')), [['--d-filter-blur', 'initial', true]]);
      assert.deepEqual(declarations(filterReset), [
        ['--d-filter-blur', 'initial', true],
        ['--d-filter-grayscale', 'initial', true],
        ['filter', 'none', true],
      ]);
      assert.deepEqual(declarations(classRule(root, '.d-bd-filter-none')), [
        ['--d-backdrop-filter-blur', 'initial', true],
        ['backdrop-filter', 'none', true],
      ]);
    } finally {
      FILTER_EFFECTS.pop();
    }
  });

  it('does not add a layer when no utilities are generated', async () => {
    const result = await generate('');
    assert.equal(result.css, '');
  });
});
