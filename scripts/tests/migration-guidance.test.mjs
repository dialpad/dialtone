// Inputs the token source doesn't have today: the generator must give honest guidance
// for them or fail, never a record that reads as exact.
// Run: node --test scripts/tests/migration-guidance.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  colourChange, computeDeprecations, extractSuccessRules, getToken, HELPER_ROOT, readDeprecationInputs,
} from '../lib/migration-guidance.mjs';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const inputs = readDeprecationInputs(read);

describe('token deprecations: inputs the generator must not misreport', () => {
  const withInputs = edit => {
    const copy = structuredClone(inputs);
    edit(copy.files);
    return () => computeDeprecations(copy);
  };
  const alpha = value => ({ 'studio.tokens': { modify: { type: 'alpha', value, space: 'srgb' } } });
  const chain = (label, sets) => ({ label, dp: true, sets });

  it('an alias with its own alpha modifier is not exact', () => {
    const run = withInputs(files => {
      getToken(files['components/badge/default'], 'badge.color.foreground.success').$extensions = alpha(0.5);
    });
    const { record } = run().get('components/badge/default').get('badge.color.foreground.success');
    assert.ok(record.deprecation.replacements[0].valueChange);
  });

  it('a token that differs in light and in dark gets one record naming both', () => {
    const run = withInputs(files => {
      getToken(files['theme/dp/default'], 'color.surface.success-subtle-opaque').value = '{color.green.300}';
    });
    const { record } = run().get('theme/dp/dark').get('color.surface.success-subtle-opaque');
    assert.equal(record.deprecation.replacements[0].valueChange, [
      'light: color.green.300 → color.surface.positive α0.50',
      'dark: alpha 0.60 → 0.85',
      'prota-deuter light: color.green.300 → color.green.200 α0.50',
      'prota-deuter dark: color.green.50 α0.60 → color.green.200 α0.30',
    ].join('; '));
  });

  it('a dimension defined in another set fails', () => {
    const run = withInputs(files => {
      files['base/dark'].layout = { '50-percent': { value: '60%', type: 'dimension' } };
    });
    assert.throws(run, /layout\.50-percent/);
  });

  it('dimensions that differ but print the same fail', () => {
    const run = withInputs(files => {
      files['base/default'].layout['50-percent'].value = '50.00001%';
    });
    assert.throws(run, /size\.50-percent.*print the same/);
  });

  it('a success rule the extractor cannot read fails', () => {
    const config = read(`${HELPER_ROOT}/configs/success-to-positive.mjs`);
    const rule = 'from: /var\\(--dt-badge-color-foreground-success\\)/g,\n      to:';
    for (const variant of [
      'from: /var\\(--dt-badge-color-foreground-success\\)/g, to:',
      'from:  /var\\(--dt-badge-color-foreground-success\\)/g,\n      to:',
    ]) {
      assert.throws(() => extractSuccessRules(config.replace(rule, variant)), /success rule/, variant);
    }
  });

  it('a raw value that no longer matches the token fails', () => {
    const run = withInputs(files => {
      files['base/default'].size['1120'].value = '1300px';
    });
    assert.throws(run, /size\.1120/);
  });

  it('names every dp theme that shares a difference', () => {
    const colourFiles = { a: { color: { s: { value: '{color.x}', $extensions: alpha(0.6) }, p: { value: '{color.x}', $extensions: alpha(0.85) } } } };
    const chains = [chain('light', ['a']), chain('dark', ['a'])];
    assert.equal(colourChange({ chains, files: colourFiles }, ['a'], 'color.s', 'color.p'), 'light, dark: alpha 0.60 → 0.85');
  });

  it('alphas that differ but print the same fail', () => {
    const colourFiles = { a: { color: { s: { value: '{color.x}', $extensions: alpha(0.851) }, p: { value: '{color.x}', $extensions: alpha(0.85) } } } };
    assert.throws(() => colourChange({ chains: [chain('dark', ['a'])], files: colourFiles }, ['a'], 'color.s', 'color.p'), /color\.s/);
  });

  it('a later set that drops an earlier modifier fails', () => {
    const colourFiles = {
      a: { color: { s: { value: '{color.x}', $extensions: alpha(0.6) }, p: { value: '{color.y}' } } },
      b: { color: { s: { value: '{color.z}' } } },
    };
    assert.throws(() => colourChange({ chains: [chain('dark', ['a', 'b'])], files: colourFiles }, ['a'], 'color.s', 'color.p'), /color\.s/);
  });
});
