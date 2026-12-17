import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { foldBack, stackFit } from '../lib/roles.mjs';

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

// A rewrite only when following it renders the same; otherwise the warning names why there's no class to suggest.
describe('foldBack, when a class would render differently', () => {
  const found = (classes, style) => foldBack({ classes, style }, { fold, stack }).map(f => f.message);
  const decl = (prop, value) => ({ prop, value });
  it('suggests no class when a shorthand or a --stack-* property in the style also sets it', () => {
    assert.deepEqual(found(['d-stack'], [decl('flex-flow', 'row wrap'), decl('flex-direction', 'column')]), [
      'inline flex-direction: column on a Stack: no class to suggest, because the style\'s flex-flow also sets it',
    ]);
    assert.deepEqual(found(['d-stack', 'd-stack--row'], [decl('place-items', 'end'), decl('align-items', 'center')]), [
      'inline align-items: center on a Stack: no class to suggest, because the style\'s place-items also sets it',
    ]);
    assert.deepEqual(found(['d-stack', 'd-stack--row'], [decl('place-content', 'end'), decl('justify-content', 'space-between')]), [
      'inline justify-content: space-between on a Stack: no class to suggest, because the style\'s place-content also sets it',
    ]);
    assert.deepEqual(found(['d-stack'], [decl('--stack-direction', 'row-reverse'), decl('flex-direction', 'row')]), [
      'inline flex-direction: row on a Stack: no class to suggest, because the style\'s --stack-direction also sets it',
    ]);
  });
  // On a reversed Stack, start and flex-start pack at opposite ends; the classes read them as one.
  it('suggests no class for an alignment on a reversed Stack', () => {
    assert.deepEqual(found(['d-stack', 'd-stack--row-reverse'], [decl('justify-content', 'start')]), [
      'inline justify-content: start on a Stack: no class to suggest, because the Stack is reversed, where start and flex-start differ',
    ]);
  });
  // A Box's side and axis padding classes win over its padding class.
  it('suggests no Box padding class when a narrower padding class or declaration sets part of it', () => {
    assert.deepEqual(found(['d-box', 'd-box--p-200', 'd-box--pi-200'], [decl('padding', '4px')]), [
      'inline padding: 4px on a Box: no class to suggest, because d-box--pi-200 on it sets part of the same padding',
    ]);
    assert.deepEqual(found(['d-box'], [decl('padding-left', '2px'), decl('padding', '4px')]), [
      'inline padding: 4px on a Box: no class to suggest, because the style\'s padding-left sets part of the same padding',
    ]);
    // The same property twice: the later one wins, and dropping either changes what renders.
    assert.deepEqual(found(['d-box'], [decl('padding', '4px'), decl('padding', '8px')]), [
      'inline padding: 4px on a Box: no class to suggest, because the style sets padding more than once',
      'inline padding: 8px on a Box: no class to suggest, because the style sets padding more than once',
    ]);
    assert.deepEqual(found(['d-stack'], [decl('gap', '4px'), decl('gap', '8px')]), [
      'inline gap: 4px on a Stack: no class to suggest, because the style sets gap more than once',
      'inline gap: 8px on a Stack: no class to suggest, because the style sets gap more than once',
    ]);
    // The axis classes a two-value padding replaces don't count against it.
    assert.deepEqual(found(['d-box', 'd-box--pbl-200'], [decl('padding', '4px 8px')]), [
      'inline padding: 4px 8px on a Box: use d-box--pbl-100 (4px) in place of d-box--pbl-200 and d-box--pi-200 (8px), and drop padding from the style',
    ]);
  });
});

// Stack's justify classes set the logical start and end; a reversed flex container packs flex-start and flex-end at the
// other ends.
describe('stackFit on a reversed direction', () => {
  const justified = {
    ...stack,
    classes: { ...stack.classes, 'd-stack--justify-start': { 'justify-content': 'start' }, 'd-stack--justify-end': { 'justify-content': 'end' } },
  };
  const fit = (justify) => stackFit([
    { prop: 'display', value: 'flex' },
    { prop: 'flex-direction', value: 'row-reverse' },
    { prop: 'align-items', value: 'center' },
    { prop: 'justify-content', value: justify },
  ], justified);
  it('names no Stack for flex-end, start or left', () => {
    assert.equal(fit('flex-end'), null);
    assert.equal(fit('start'), null);
    assert.equal(fit('left'), null);
  });
  it('still names the Stack for flex-start and end', () => {
    assert.deepEqual(fit('flex-start'), ['d-stack', 'd-stack--row-reverse']);
    assert.deepEqual(fit('end'), ['d-stack', 'd-stack--row-reverse', 'd-stack--justify-end']);
  });
});
