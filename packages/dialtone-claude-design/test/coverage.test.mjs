/**
 * The coverage gate: a build that loses a docs example, a state pair or a card's combinations grid the system had fails,
 * unless the loss is listed with its reason.
 * Run: node --test packages/dialtone-claude-design/test/coverage.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { coverageFailures, coverageFloors } from '../lib/coverage.mjs';

const expected = {
  examples: ['button: Kinds', 'button: Sizes', 'chip: Default'],
  statePairs: ['modal: Open', 'tooltip: Preset: default'],
  cardGrids: ['Badge', 'Loader'],
  exclusions: {},
};
const report = (examples, statePairs, cardGrids = expected.cardGrids) => ({
  components: { emittedExamples: examples, states: { ids: statePairs }, step3: { cardGrids } },
});

describe('coverageFailures', () => {
  it('passes a build that has every listed example and state pair, and more', () => {
    assert.deepEqual(coverageFailures(report([...expected.examples, 'chip: Sizes'], expected.statePairs), expected), []);
  });

  // A grid over the card's size budget moves to the README only: the Loader card lost its grid that way when its
  // spinner's SVG path kept its source indentation.
  it('fails a build whose card lost its combinations grid', () => {
    assert.deepEqual(coverageFailures(report(expected.examples, expected.statePairs, ['Badge']), expected), [
      'coverage: the combinations grid on the "Loader" card is gone',
    ]);
  });

  it('fails a build that lost an example or a state pair, naming each', () => {
    assert.deepEqual(coverageFailures(report(['button: Kinds', 'chip: Default'], ['modal: Open']), expected), [
      'coverage: the docs example "button: Sizes" is gone',
      'coverage: the state pair "tooltip: Preset: default" is gone',
    ]);
  });

  it('passes a loss listed in exclusions with its reason', () => {
    const excused = { ...expected, exclusions: { 'button: Sizes': 'Dialtone removed the example in 10.21.0' } };
    assert.deepEqual(coverageFailures(report(['button: Kinds', 'chip: Default'], expected.statePairs), excused), []);
  });
});

describe('coverageFloors', () => {
  it('counts the listed examples and state pairs, less the excused ones', () => {
    const excused = { ...expected, exclusions: { 'button: Sizes': 'removed', 'modal: Open': 'removed' } };
    assert.deepEqual(coverageFloors(expected), { examples: 3, statePairs: 2 });
    assert.deepEqual(coverageFloors(excused), { examples: 2, statePairs: 1 });
  });
});
