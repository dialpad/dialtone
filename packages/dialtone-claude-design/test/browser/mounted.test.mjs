// Run from the package after generation. Exercise the actual mount configuration with the canvas's React version.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { react18 } from '../../lib/react18.mjs';

const { React, server } = react18();
const window = { React, console };
const PKG = new URL('../../', import.meta.url);
vm.runInNewContext(fs.readFileSync(new URL('out/project/components/bundle.js', PKG), 'utf8'), { window });
const { TabGroup, Tab, TabPanel, SegmentedControlItem, ProgressBar } = window.DialtoneProduct;
const h = React.createElement;
const render = (el) => JSDOM.fragment(server.renderToStaticMarkup(el)).firstElementChild;

describe('mounted Tabs', () => {
  it('links the selected tab to the visible panel and keeps each panel’s post-mount tabindex', () => {
    assert.ok(TabGroup?.List && Tab && TabPanel);
    const group = render(h(TabGroup, { selected: 'b' },
      h(TabGroup.List, null, h(Tab, { id: 'x', panelId: 'a' }, 'A'), h(Tab, { id: 'y', panelId: 'b' }, 'B')),
      h(TabPanel, { id: 'a', tabId: 'x' }, 'One'), h(TabPanel, { id: 'b', tabId: 'y' }, 'Two')));
    const [list, first, second] = group.children;
    assert.equal(list.getAttribute('role'), 'tablist');
    const selected = list.querySelector('[aria-selected="true"]');
    assert.equal(selected.id, 'dt-tab-y');
    assert.equal(selected.getAttribute('aria-controls'), second.id);
    assert.equal(second.id, 'dt-panel-b');
    assert.equal(second.getAttribute('aria-labelledby'), selected.id);
    assert.deepEqual([first, second].map(p => [p.getAttribute('aria-hidden'), p.style.display, p.tabIndex]),
      [['true', 'none', 0], ['false', '', 0]]);
  });

  it('draws the selected tab according to kind and outlined together', () => {
    assert.ok(TabGroup?.List && Tab);
    for (const kind of ['default', 'muted']) {
      for (const outlined of [true, false]) {
        const group = render(h(TabGroup, { kind, outlined, selected: 'a' },
          h(TabGroup.List, null, h(Tab, { id: 'x', panelId: 'a' }, 'A'))));
        const classes = group.querySelector('[aria-selected="true"]').classList;
        assert.equal(classes.contains('d-btn--outlined'), outlined);
        assert.equal(classes.contains('d-btn--muted'), kind === 'muted');
        assert.equal(classes.contains('d-btn--active'), !outlined && kind === 'muted');
        assert.equal(classes.contains('d-tab--is-selected'), !outlined && kind === 'default');
      }
    }
  });

  it('includes the unread count example and names the four overflow examples left out', () => {
    const readme = fs.readFileSync(new URL('out/project/components/Tabs/README.md', PKG), 'utf8');
    assert.match(readme, /^### Unread total on More$/m);
    assert.match(readme,
      /^Left out by decision: docs examples "Long menu", "Icon-only More", "Vertical", "Vertical \(2\)"/m);
  });

  it('uses ariaLabel for a SegmentedControlItem', () => {
    const item = render(h(SegmentedControlItem, { value: 'a', ariaLabel: 'Calls' }, 'A'));
    assert.equal(item.getAttribute('aria-label'), 'Calls');
  });

  it('uses ariaLabel on Tab and preserves the empty default', () => {
    assert.ok(Tab);
    const tab = (ariaLabel) => render(h(Tab, { id: 'x', panelId: 'a', ariaLabel }, 'A'));
    assert.equal(tab().getAttribute('aria-label'), '');
    assert.equal(tab('Calls').getAttribute('aria-label'), 'Calls');
  });
});

describe('mounted ProgressBar', () => {
  for (const value of ['50', '100']) {
    it(`drops the value, style and completion class when indeterminate at ${value}`, () => {
      assert.equal(render(h(ProgressBar, { value })).getAttribute('aria-valuenow'), value);
      const bar = render(h(ProgressBar, { value, indeterminate: true }));
      assert.doesNotMatch(bar.outerHTML, /aria-valuenow|--progress-bar-value|--complete/);
    });
  }
});
