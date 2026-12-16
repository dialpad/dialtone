/**
 * Source-level checks for the motion token rules: reduced motion zeroes every
 * duration token, and each legacy --td* / --ttf-* name keeps the token stop it had.
 * Run: node --test packages/dialtone-css/lib/build/js/motion_tokens/motion_tokens.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const tokens = JSON.parse(read('../../../../../dialtone-tokens/tokens/base/default.json'));
const themeLess = read('../../less/themes/default.less');
const visualStylesLess = read('../../less/variables/visual-styles.less');
const transitionsLess = read('../../less/dialtone-transitions.less');
const proseLess = read('../../less/components/prose.less');

const durationKeys = Object.keys(tokens.motion.duration);
const easingKeys = Object.keys(tokens.motion.easing);

describe('motion duration scale', () => {
  it('ships the decided stops, with a true 0 and none of the reserved keys', () => {
    assert.deepEqual(durationKeys.sort((a, b) => a - b), ['0', '50', '100', '150', '200', '250', '300', '400', '500']);
    assert.equal(tokens.motion.duration['0'].value, '0ms');
    for (const key of durationKeys) {
      assert.equal(tokens.motion.duration[key].value, `${key}ms`, `stop ${key} must equal ${key} ms`);
    }
  });
});

describe('reduced motion', () => {
  const block = themeLess.match(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\n\}/)[0];

  it('zeroes every duration token from one block', () => {
    const stops = themeLess.match(/@motion-duration-stops:\s*([^;]+);/)[1].split(',').map(s => s.trim());
    assert.deepEqual([...stops].sort(), [...durationKeys].sort());
    assert.match(block, /--dt-motion-duration-@\{value\}:\s*0ms/);
  });

  it('zeroes every legacy duration alias that is a literal, on body where it is declared', () => {
    const transitionMap = visualStylesLess.match(/@transition:\s*\{([\s\S]*?)\n\}/)[1];
    const literals = [...transitionMap.matchAll(/^\s*(td\d+):\s*\d+ms;/gm)].map(m => m[1]);
    assert.ok(literals.includes('td25'), 'td25 is the known literal alias');
    const bodyRule = block.match(/\n\s*body\s*\{([^}]*)\}/);
    assert.ok(bodyRule, 'the reduced-motion block needs a body rule; a value on html is shadowed by the body declaration');
    for (const name of literals) {
      assert.match(bodyRule[1], new RegExp(`--${name}:\\s*0ms`), `--${name} must be 0ms under reduced motion`);
    }
  });
});

describe('legacy aliases', () => {
  const transitionMap = visualStylesLess.match(/@transition:\s*\{([\s\S]*?)\n\}/)[1];
  const aliasValue = (name) => transitionMap.match(new RegExp(`^\\s*${name}:\\s*(.+?);\\s*$`, 'm'))?.[1];

  // Each alias keeps the stop it had before the tokens: td200 is still 200 ms, ttf-out-quint is still the "out" curve.
  const expected = {
    td0: ['duration', '0'],
    td50: ['duration', '50'],
    td100: ['duration', '100'],
    td150: ['duration', '150'],
    td200: ['duration', '200'],
    td300: ['duration', '300'],
    'ttf-in-out': ['easing', 'in-out'],
    'ttf-out-quint': ['easing', 'out'],
  };

  it('points each alias at the stop it keeps, with a fallback equal to that token', () => {
    for (const [name, [group, key]] of Object.entries(expected)) {
      const value = aliasValue(name);
      assert.ok(value, `${name} must stay defined`);
      const token = tokens.motion[group][key].value;
      assert.equal(value, `var(--dt-motion-${group}-${key}, ${token})`, `${name} must alias ${group} ${key}`);
    }
  });

  it('keeps the deprecated names defined', () => {
    for (const name of ['ttf-ease', 'ttf-in', 'ttf-out', 'td25']) {
      assert.ok(aliasValue(name), `${name} must stay defined`);
    }
  });

  it('keeps a fallback equal to the token on every other motion token use', () => {
    for (const [label, source] of [['visual-styles', visualStylesLess], ['transitions', transitionsLess], ['prose', proseLess]]) {
      const uses = [...source.matchAll(/var\(--dt-motion-(duration|easing)-([\w-]+)(?:,\s*([^;]+?))?\)(?=[\s;])/g)];
      for (const [, group, key, fallback] of uses) {
        assert.ok(tokens.motion[group][key], `${label}: --dt-motion-${group}-${key} is not a token`);
        assert.equal(fallback, tokens.motion[group][key].value, `${label}: --dt-motion-${group}-${key} needs its token value as fallback`);
      }
    }
  });
});
