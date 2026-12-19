/**
 * Docs examples adjusted before they render, and the ones a README names as not rendered (lib/components.mjs).
 * Run: node --test test/components.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { prepareTemplate, linksWithTo, unrenderedLine, unrenderedProblems, mountLinesByPage, missingMountLines } from '../lib/components.mjs';

// A docs page can document two mounted components (Breadcrumbs and BreadcrumbItem, TextList and TextListItem): its
// README opens with a "Mounted" line for each, in MOUNTED's order.
describe('mounted lines', () => {
  const line = (n) => `**Mounted:** on a canvas this is also \`NS.${n}\`, …`;
  it('keeps every component\'s line on a page they share', () => {
    assert.deepEqual(mountLinesByPage([['breadcrumbs', line('Breadcrumbs')], ['breadcrumbs', line('BreadcrumbItem')], ['box', line('Box')]]),
      { breadcrumbs: `${line('Breadcrumbs')}\n\n${line('BreadcrumbItem')}`, box: line('Box') });
  });
  it('names a mounted component no README opens with', () => {
    const files = { 'components/Breadcrumbs/README.md': `# Breadcrumbs\n\n${line('BreadcrumbItem')}\n` };
    const crumbs = [{ name: 'Breadcrumbs', page: 'breadcrumbs' }, { name: 'BreadcrumbItem', page: 'breadcrumbs' }];
    assert.deepEqual(missingMountLines(crumbs, files, 'NS'), ['Breadcrumbs']);
    files['components/Breadcrumbs/README.md'] = `# Breadcrumbs\n\n${line('Breadcrumbs')}\n\n${line('BreadcrumbItem')}\n`;
    assert.deepEqual(missingMountLines(crumbs, files, 'NS'), []);
  });
  it('wants the line in its own page\'s README, in its opening', () => {
    const box = [{ name: 'Box', page: 'box' }];
    // Another page's README, and the right one with the line below the examples.
    assert.deepEqual(missingMountLines(box, { 'components/Stack/README.md': `# Stack\n\n${line('Box')}\n` }, 'NS'), ['Box']);
    assert.deepEqual(missingMountLines(box, { 'components/Box/README.md': `# Box\n\n## Classes\n\n### Example\n\n${line('Box')}\n` }, 'NS'), ['Box']);
    assert.deepEqual(missingMountLines([{ name: 'ProgressBar', page: 'progress-bar' }], { 'components/ProgressBar/README.md': `# ProgressBar\n\n${line('ProgressBar')}\n\n## Classes\n` }, 'NS'), []);
  });
});

describe('prepareTemplate', () => {
  // DtRadioGroup and DtCheckboxGroup require a name and warn without one; their controls draw their own.
  it('names a group with no name after the one name its controls share', () => {
    const t = '<dt-radio-group legend="L" model-value="">\n  <dt-radio name="V" value="a" />\n  <dt-radio\n    name="V"\n    value="b"\n  />\n</dt-radio-group>';
    assert.equal(prepareTemplate('radio', t), t.replace('<dt-radio-group legend', '<dt-radio-group name="V" legend'));
  });
  it('leaves a group alone when its controls name themselves differently or it has a name', () => {
    const differ = '<dt-checkbox-group legend="L"><dt-checkbox name="a" /><dt-checkbox name="b" /></dt-checkbox-group>';
    const named = '<dt-radio-group name="g"><dt-radio name="g" /></dt-radio-group>';
    // A control with no name of its own would take the group's: its markup would change.
    const partly = '<dt-radio-group legend="L"><dt-radio name="a" value="1" /><dt-radio value="2" /></dt-radio-group>';
    assert.equal(prepareTemplate('checkbox', differ), differ);
    assert.equal(prepareTemplate('radio', named), named);
    assert.equal(prepareTemplate('radio', partly), partly);
  });
  // TextList's "Ordered" writes start="4"; DtTextList takes a Number.
  it('binds a TextList start written as a string', () => {
    assert.equal(prepareTemplate('text-list', '<dt-text-list type="ordered" start="4"><dt-text-list-item>A</dt-text-list-item></dt-text-list>'),
      '<dt-text-list type="ordered" :start="4"><dt-text-list-item>A</dt-text-list-item></dt-text-list>');
  });
});

describe('linksWithTo', () => {
  it('finds a router destination on any prop named to', () => {
    assert.equal(linksWithTo('<dt-split-button\n  start-to="/x"\n>Go</dt-split-button>'), true);
    assert.equal(linksWithTo('<dt-link :to="{ name: \'a\' }">A</dt-link>'), true);
    assert.equal(linksWithTo('<dt-input data-photo="x" /><dt-button>Go to</dt-button>'), false);
  });
});

describe('README_UNRENDERED', () => {
  const map = { radio: { 'With description text': 'why' } };
  const docs = [{ name: 'radio', examples: [{ heading: 'Base styles' }, { heading: 'With description text' }] }];
  it('names each example with its reason', () => {
    assert.equal(unrenderedLine(map, 'radio', 'https://d/radio.html'), 'Not rendered here: docs example "With description text" (why) (https://d/radio.html).');
    assert.equal(unrenderedLine(map, 'tabs', 'https://d/tabs.html'), '');
  });
  it('holds while the example fails to render', () => {
    assert.deepEqual(unrenderedProblems(map, docs, new Map([['radio/1', { error: 'Missing required prop: "name"' }]])), []);
  });
  it('fails when the example renders now, or the page has no such example', () => {
    assert.deepEqual(unrenderedProblems(map, docs, new Map([['radio/1', { error: null }]])), ['README_UNRENDERED: the radio example "With description text" renders now: drop its entry']);
    assert.deepEqual(unrenderedProblems({ radio: { Gone: 'why' } }, docs, new Map()), ['README_UNRENDERED: the radio page has no example "Gone" (or has more than one)']);
  });
});
