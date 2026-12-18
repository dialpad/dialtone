/**
 * The base class components.md's index lists for a component (lib/components.mjs baseProblem, ownersOf): the
 * component's own block class, never a utility from a docs wrapper or another component's class.
 * Run: node --test packages/dialtone-claude-design/test/component-base.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { baseProblem, ownersOf, pickBase, tableBaseErrors } from '../lib/components.mjs';

describe('baseProblem', () => {
  const docs = [
    { name: 'checkbox', classes: [{ class: 'd-checkbox', applies: 'N/A' }] },
    { name: 'checkbox-group', classes: [] },
    { name: 'input', classes: [{ class: 'd-input', applies: 'N/A' }] },
    { name: 'button', classes: [{ class: 'd-btn', applies: 'N/A' }] },
  ];
  const owners = ownersOf(docs, ['icon']);
  const ctx = (markup) => ({
    componentClasses: new Set(['d-checkbox', 'd-checkbox-group', 'd-input', 'd-input-icon', 'd-btn']),
    owners,
    markupClasses: new Set(markup),
  });

  it('accepts the component\'s own block class from its markup', () => {
    assert.equal(baseProblem('d-checkbox', 'checkbox', ctx(['d-checkbox-group', 'd-checkbox'])), null);
  });

  it('refuses a utility, a part or a modifier, and a class the markup doesn\'t carry', () => {
    assert.match(baseProblem('d-p-400', 'checkbox', ctx(['d-p-400'])), /not a dialtone-css component class/);
    assert.match(baseProblem('d-checkbox__label', 'checkbox', ctx(['d-checkbox__label'])), /element or modifier/);
    assert.match(baseProblem('d-checkbox', 'checkbox', ctx([])), /not in the component's rendered markup/);
  });

  it('refuses another component\'s base or a class extending its name', () => {
    assert.equal(baseProblem('d-checkbox-group', 'checkbox', ctx(['d-checkbox-group'])), 'the checkbox-group component\'s base');
    assert.equal(baseProblem('d-btn', 'checkbox', ctx(['d-btn'])), 'the button component\'s base');
    assert.equal(baseProblem('d-input-icon', 'checkbox', ctx(['d-input-icon'])), 'the input component\'s class');
  });
});

describe('pickBase', () => {
  const chip = { name: 'chip', classes: [{ class: 'd-chip', applies: 'N/A' }] };
  const owners = ownersOf([chip], ['combobox-multi-select', 'avatar']);
  const classSheets = new Map([
    ['d-description', new Set(['forms'])],
    ['d-label', new Set(['forms'])],
    ['d-chip', new Set(['chip'])],
    ['d-avatar', new Set(['avatar'])],
  ]);
  const ctx = (markup) => ({
    componentClasses: new Set(classSheets.keys()),
    classSheets,
    owners,
    markupClasses: new Set(markup),
  });

  // Combobox multi-select has no class table and no class of its own: its markup's first classes are a form field's.
  it('lists no base when no class in the markup is the page\'s own', () => {
    const markup = ['d-description', 'd-label', 'd-chip'];
    assert.equal(pickBase('combobox-multi-select', undefined, markup, ctx(markup)), null);
  });

  // d-avatar-ring is Avatar's own too (it extends d-avatar), and comes first in the markup.
  it('takes the class table\'s base first, then the class named for the page, before other markup classes', () => {
    const markup = ['d-label', 'd-avatar-ring', 'd-avatar'];
    const c = { ...ctx(markup), componentClasses: new Set([...classSheets.keys(), 'd-avatar-ring']) };
    assert.equal(pickBase('avatar', undefined, markup, c), 'd-avatar');
    assert.equal(pickBase('avatar', 'd-avatar-ring', markup, c), 'd-avatar-ring');
  });

  // Button group's class lives in button.less and Validation messages' in forms.less: each still starts with its
  // page's first word (btn for button).
  it('takes a markup class from another stylesheet when its name starts with the page\'s first word', () => {
    const sheets = new Map([['d-btn-group', new Set(['button'])], ['d-label', new Set(['forms'])]]);
    const c = {
      componentClasses: new Set(sheets.keys()),
      classSheets: sheets,
      owners: ownersOf([], ['button-group']),
      markupClasses: new Set(['d-label', 'd-btn-group']),
    };
    assert.equal(pickBase('button-group', undefined, ['d-label', 'd-btn-group'], c), 'd-btn-group');
  });
});

describe('tableBaseErrors', () => {
  // pickBase passes over a class table's base that isn't the component's own; the build fails on it unless the known
  // list names it, and on a known entry that no longer fails.
  it('fails on a class-table base that isn\'t the component\'s own, unless known, and on a stale known entry', () => {
    const bases = [
      { name: 'Checkbox', page: 'checkbox', tableBase: 'd-checkbox-group', tableProblem: 'the checkbox-group component\'s base' },
      { name: 'Toggle', page: 'toggle', tableBase: 'd-p-400', tableProblem: 'a utility class' },
      { name: 'Radio', page: 'radio', tableBase: 'd-radio', tableProblem: null },
    ];
    assert.deepEqual(tableBaseErrors(bases, { checkbox: 'd-checkbox-group', radio: 'd-radio-group' }), [
      'Toggle\'s class table lists d-p-400 as its base: a utility class',
      'KNOWN_TABLE_BASES names radio: d-radio-group, which no longer fails: drop the entry',
    ]);
  });
});
