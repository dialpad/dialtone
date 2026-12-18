/**
 * The Design canvas draws each mounted component inside a host wrapper (<div class="sc-host-x" style="display:
 * contents">): bundle.css repeats each dialtone-css rule that walks from a group to its items through it
 * (lib/host.mjs). The render check is host-check.mjs.
 * Run: node --test test/host.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hostRules } from '../lib/host.mjs';

// A root is an element whose classes are all a mounted root's or modifiers of one (DtTextListItem's
// d-text-list__item--custom-marker with its marker filled), not one that also carries another component's class
// (DtSegmentedControl's item with a button's d-btn--active).
describe('roots', () => {
  it('counts a modifier of a root class, not an element of another component', () => {
    const r = { classes: new Set(['d-text-list', 'd-text-list__item', 'd-btn']), tags: new Set() };
    assert.deepEqual(hostRules(':where(.d-text-list:not(.d-m)>.d-text-list__item--custom-marker){margin:0}', r).added, [':where(.d-text-list:not(.d-m)>:where(.sc-host-x)>.d-text-list__item--custom-marker)']);
    const sc = hostRules('.d-sc>:where(.d-sc__item:is(.d-btn--active,:hover)+.d-sc__item,.d-sc__item--x:is(.d-btn--active)~.d-sc__item--y):before{margin:0}', r);
    assert.deepEqual([sc.added, sc.unhandled], [[], []]);
    // A button that is also another component's part (DtSplitButton's start) isn't a mounted Button's root.
    assert.deepEqual(hostRules('.d-x+.d-btn.d-sc__start{margin:0}', r).unhandled, []);
    // A list inside :where(), item by item.
    assert.deepEqual(hostRules(':where(.d-text-list>.d-text-list__item,.d-x>.d-y){margin:0}', r).added, [':where(.d-text-list>:where(.sc-host-x)>.d-text-list__item,.d-x>.d-y)']);
  });
});

const roots = { classes: new Set(['d-text-list', 'd-breadcrumbs__item', 'd-list-item']), tags: new Set(['li']) };

describe('hostRules', () => {
  it('repeats a rule through the wrapper, right after it, at the same specificity', () => {
    const css = '.d-text-list>:where(li){list-style:inherit}.d-text-list>:where(li+li){margin:1px}.d-breadcrumbs__item:first-child{margin:0}.d-breadcrumbs__item:not(:last-of-type):before{content:"/"}:where(.d-text-list__item-content)>.d-text-list{margin:2px}.d-prose li:first-child{margin:3px}.x .y{color:red}@media (min-width:1px){.d-dropdown-list>.d-list-item{margin:4px}}';
    const out = hostRules(css, roots);
    assert.deepEqual(out.added, [
      '.d-text-list>:where(.sc-host-x)>:where(li)',
      '.d-text-list>:where(.sc-host-x:has(>li)+.sc-host-x)>:where(li)',
      ':where(.sc-host-x):first-child>.d-breadcrumbs__item',
      ':where(.sc-host-x):not(:last-of-type)>.d-breadcrumbs__item:before',
      ':where(.d-text-list__item-content)>:where(.sc-host-x)>.d-text-list',
      '.d-prose :where(.sc-host-x):first-child>li',
      '.d-dropdown-list>:where(.sc-host-x)>.d-list-item',
    ]);
    assert.deepEqual(out.unhandled, []);
    // Each one right after its own rule, inside its @media.
    assert.ok(out.css.includes('.d-text-list>:where(li){list-style:inherit}.d-text-list>:where(.sc-host-x)>:where(li){list-style:inherit}'));
    assert.ok(out.css.includes('@media (min-width:1px){.d-dropdown-list>.d-list-item{margin:4px}.d-dropdown-list>:where(.sc-host-x)>.d-list-item{margin:4px}}'));
    assert.doesNotMatch(out.css, /\.x \.y\{color:red\}[^@]*sc-host-x[^@]*\.y/);
  });
  // Inside its own wrapper every item is a first (and last) child: the original rule stops at a wrapped item, so a
  // :first-child margin doesn't reach every crumb; a whole :where(P > B) goes through the wrapper inside the :where.
  it('keeps a structural rule off a wrapped item, and repeats a child step written inside :where()', () => {
    const out = hostRules('.d-breadcrumbs__item:first-child:before{margin:0}:where(.d-text-list:not(.d-x)>.d-list-item){margin:5px}', roots);
    assert.ok(out.css.startsWith('.d-breadcrumbs__item:first-child:not(:where(.sc-host-x)>*):before{margin:0}:where(.sc-host-x):first-child>.d-breadcrumbs__item:before{margin:0}'));
    assert.deepEqual(out.added, [':where(.sc-host-x):first-child>.d-breadcrumbs__item:before', ':where(.d-text-list:not(.d-x)>:where(.sc-host-x)>.d-list-item)']);
  });
  // DtSegmentedControl's dividers: hidden on the active item and the one after it, a :where() list right after a child
  // step, one item a sibling step whose left side has parentheses of its own. Each item goes through the wrapper.
  it('repeats each item of a :where() list after a child step, sibling steps with :is() included', () => {
    const r = { classes: new Set(['d-segmented-control', 'd-segmented-control__item']), tags: new Set() };
    const sel = '.d-segmented-control>:where(.d-segmented-control__item:is(.d-btn--active,:hover),:is(.d-btn--active,:hover)+.d-segmented-control__item):before';
    const out = hostRules(`${sel}{opacity:0}`, r);
    assert.deepEqual(out.unhandled, []);
    assert.deepEqual(out.added, ['.d-segmented-control>:where(.sc-host-x)>:where(.d-segmented-control__item:is(.d-btn--active,:hover)):before,.d-segmented-control>:where(.sc-host-x:has(>:is(.d-btn--active,:hover))+.sc-host-x)>:where(.d-segmented-control__item):before']);
    // A structural pseudo-class written inside :where() counts for nothing: on the wrapper it stays inside :where(),
    // or the divider rule would outrank the one that hides it beside the selected item.
    const show = hostRules('.d-segmented-control>:where(.d-segmented-control__item:not(:first-child)):before{opacity:1}', r);
    assert.deepEqual(show.added, ['.d-segmented-control>:where(.sc-host-x:not(:first-child))>:where(.d-segmented-control__item):before']);
  });
  it('wraps a root before a :where() list only once per selector', () => {
    assert.deepEqual(hostRules('.d-breadcrumbs__item:first-child>:where(.d-list-item,.d-x){margin:0}', roots).added, [':where(.sc-host-x):first-child>.d-breadcrumbs__item>:where(.sc-host-x)>:where(.d-list-item),:where(.sc-host-x):first-child>.d-breadcrumbs__item>:where(.d-x)']);
    assert.deepEqual(hostRules('.d-x>.d-list-item>:where(.d-list-item,.d-y){margin:0}', roots).added, ['.d-x>:where(.sc-host-x)>.d-list-item>:where(.sc-host-x)>:where(.d-list-item),.d-x>:where(.sc-host-x)>.d-list-item>:where(.d-y)']);
  });
  it('keeps a rule that only walks down to an item, and names one it can\'t repeat', () => {
    assert.deepEqual(hostRules('.d-prose li{margin:0}.d-x li>p:first-child{margin:0}', roots).added, []);
    assert.deepEqual(hostRules('.d-x+.d-list-item{margin:0}', roots).unhandled, ['.d-x+.d-list-item']);
  });
  // On the wrapper, the filter of :nth-child(2 of S) would test the wrapper, and a :not() list would come apart.
  it('names a filtered :nth-child() and a structural pseudo-class in a :not() list as ones it can\'t repeat', () => {
    const out = hostRules('.d-text-list>li:nth-child(2 of .d-list-item){margin:0}.d-text-list>li:not(:first-child,:last-child){margin:0}', roots);
    assert.deepEqual(out.unhandled, ['.d-text-list>li:nth-child(2 of .d-list-item)', '.d-text-list>li:not(:first-child,:last-child)']);
    assert.deepEqual(out.added, []);
    // A :not( inside a quoted attribute value is text, not a :not() list.
    const quoted = hostRules('.d-list-item[data-x*=":not("]:first-child{margin:0}', roots);
    assert.deepEqual([quoted.added, quoted.unhandled], [[':where(.sc-host-x):first-child>.d-list-item[data-x*=":not("]'], []]);
  });
});
