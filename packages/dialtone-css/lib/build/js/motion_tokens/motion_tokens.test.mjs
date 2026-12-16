/**
 * Source-level checks for the motion token rules: reduced motion zeroes every
 * duration token, and the legacy --td* / --ttf-* names resolve to tokens that exist.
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
  it('zeroes every duration token from one block', () => {
    const stops = themeLess.match(/@motion-duration-stops:\s*([^;]+);/)[1].split(',').map(s => s.trim());
    assert.deepEqual([...stops].sort(), [...durationKeys].sort());
    const block = themeLess.match(/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\n\}/)[0];
    assert.match(block, /--dt-motion-duration-@\{value\}:\s*0ms/);
  });
});

describe('legacy aliases', () => {
  const transitionMap = visualStylesLess.match(/@transition:\s*\{([\s\S]*?)\n\}/)[1];

  it('keeps every old name defined', () => {
    for (const name of ['ttf-ease', 'ttf-in', 'ttf-in-out', 'ttf-out', 'ttf-out-quint', 'td0', 'td50', 'td100', 'td150', 'td200', 'td300']) {
      assert.match(transitionMap, new RegExp(`\\b${name}:`), `${name} must stay defined`);
    }
  });

  it('points every alias at a token that exists', () => {
    const refs = [...transitionMap.matchAll(/var\(--dt-motion-(duration|easing)-([\w-]+)\)/g)];
    assert.ok(refs.length > 0);
    for (const [, group, key] of refs) {
      const exists = group === 'duration' ? durationKeys.includes(key) : easingKeys.includes(key);
      assert.ok(exists, `--dt-motion-${group}-${key} is not a token`);
    }
  });
});
