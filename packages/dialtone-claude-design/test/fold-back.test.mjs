import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { foldBack } from '../lib/roles.mjs';

// What Dialtone's Stack classes set (the build reads them from bundle.css), and two spacing stops per prop.
const stack = {
  base: { gap: '0', 'flex-direction': 'column', 'align-items': 'initial', 'justify-content': 'initial' },
  classes: {
    'd-stack--row': { 'flex-direction': 'row', 'align-items': 'center' },
    'd-stack--row-reverse': { 'flex-direction': 'row-reverse', 'align-items': 'center' },
    'd-stack--align-center': { 'align-items': 'center' },
    'd-stack--align-stretch': { 'align-items': 'stretch' },
    'd-stack--justify-between': { 'justify-content': 'space-between' },
  },
};
const stops = (p) => [{ class: `d-box--${p}-100`, token: '--dt-spacing-100', px: 4 }, { class: `d-box--${p}-200`, token: '--dt-spacing-200', px: 8 }];
const fold = { 'd-stack': { gap: stops('gap') }, 'd-box': { padding: stops('p'), 'padding-block': stops('pbl'), 'padding-inline': stops('pi') } };
const messages = (classes, style) => foldBack({ classes, style: [style] }, { fold, stack }).map(f => f.message);

describe('foldBack', () => {
  // d-stack--row also centers its items: a bare Stack's stretch needs its own class.
  it('gives the classes that keep a Stack\'s alignment when its direction folds', () => {
    assert.deepEqual(messages(['d-stack'], { prop: 'flex-direction', value: 'row' }), [
      'inline flex-direction: row on a Stack: use d-stack--row and d-stack--align-stretch, and drop flex-direction from the style',
    ]);
  });
  it('replaces the direction class the inline direction overrides', () => {
    assert.deepEqual(messages(['d-stack', 'd-stack--row-reverse'], { prop: 'flex-direction', value: 'row' }), [
      'inline flex-direction: row on a Stack: use d-stack--row in place of d-stack--row-reverse, and drop flex-direction from the style',
    ]);
  });
  it('folds a two-value padding only when both values are at a stop', () => {
    assert.deepEqual(messages(['d-box'], { prop: 'padding', value: 'var(--dt-spacing-100) var(--dt-spacing-200)' }), [
      'inline padding: var(--dt-spacing-100) var(--dt-spacing-200) on a Box: use d-box--pbl-100 (4px) and d-box--pi-200 (8px), and drop padding from the style',
    ]);
    assert.deepEqual(messages(['d-box'], { prop: 'padding', value: 'var(--dt-spacing-100) 1.5rem' }), []);
  });
});
