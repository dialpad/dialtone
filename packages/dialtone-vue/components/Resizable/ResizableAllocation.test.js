/**
 * What the layout engine does when a panel closes and opens, and the
 * deprecated spaceAllocationStrategy prop (it has never been read).
 */

import { mount } from '@vue/test-utils';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { defineComponent, nextTick } from 'vue';
import DtResizable from './Resizable.vue';
import DtResizablePanel from './ResizablePanel.vue';
import DtResizableHandle from './ResizableHandle.vue';

global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

const Layout = defineComponent({
  name: 'AllocationLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: { strategy: { type: String, default: undefined } },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" v-bind="strategy ? { spaceAllocationStrategy: strategy } : {}">
        <dt-resizable-panel id="fixed" initial-size="10p" :resizable="false" />
        <dt-resizable-panel id="a" initial-size="25p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="25p" collapsible />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

function mountLayout (props = {}) {
  wrapper = mount(Layout, { props, attachTo: document.body });
  return nextTick();
}

const api = () => wrapper.findComponent(DtResizable).vm;

function sizes () {
  return Object.fromEntries(api().state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function expectWithin (actual, expected, tolerance = 1) {
  for (const id of Object.keys(expected)) {
    expect(Math.abs(actual[id] - expected[id]), `${id}: got ${actual[id]}, expected ${expected[id]}`)
      .toBeLessThanOrEqual(tolerance);
  }
}

describe('Space allocation', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return 1000; } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    wrapper?.unmount();
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  describe('when a panel closes and opens', () => {
    it('keeps the fixed panel, shares the freed room in proportion on collapse, and brings the old sizes back on expand', async () => {
      await mountLayout();
      // The fixed panel keeps 100 and the rest of the 900 splits 25 : 50 : 25 by initial size.
      api().resizePanel('a', 300);
      await nextTick();
      // resizePanel trades with the neighbor across the handle only: a takes its 75 from b (450 to 375)
      // and c, outside the pair, keeps the 225 it had.
      expectWithin(sizes(), { fixed: 100, a: 300, b: 375, c: 225 });

      api().collapsePanel('c', true);
      await nextTick();
      // The hand-sized share is cleared: a and b fill all of the room c left (900 between them), and
      // the fixed panel does not move. How the 900 splits depends on their sizes at that moment, so
      // the test only pins that b stays the larger panel and nothing is left over.
      const collapsed = sizes();
      expect(collapsed.c).toBe(0);
      expect(collapsed.fixed).toBe(100);
      expect(collapsed.a + collapsed.b).toBe(900);
      expect(collapsed.b).toBeGreaterThan(collapsed.a);

      api().collapsePanel('c', false);
      await nextTick();
      // The sizes from before the collapse come back.
      expectWithin(sizes(), { fixed: 100, a: 300, b: 375, c: 225 });
    });
  });

  describe('spaceAllocationStrategy (deprecated)', () => {
    it('warns in development, naming the prop, when it is passed', async () => {
      // A fresh module copy so the page-level flag does not depend on test order.
      vi.resetModules();
      const { default: FreshResizable } = await import('./Resizable.vue');
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const instance = mount(FreshResizable, { attrs: { spaceAllocationStrategy: 'preserve-manual' } });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('spaceAllocationStrategy'));
      expect(warn.mock.calls.flat().join(' ')).toContain('no effect');
      instance.unmount();
    });

    it('warns once per page, not once per instance', async () => {
      // A fresh module copy resets the page-level flag the earlier tests set.
      vi.resetModules();
      const { default: FreshResizable } = await import('./Resizable.vue');
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const first = mount(FreshResizable, { attrs: { spaceAllocationStrategy: 'preserve-manual' } });
      const second = mount(FreshResizable, { attrs: { spaceAllocationStrategy: 'proportional' } });
      const messages = warn.mock.calls.flat().filter((m) => String(m).includes('spaceAllocationStrategy'));
      first.unmount();
      second.unmount();
      expect(messages).toHaveLength(1);
    });

    it('does not warn when it is not passed', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      await mountLayout();
      expect(warn.mock.calls.flat().join(' ')).not.toContain('spaceAllocationStrategy');
    });

    it('does not change the layout', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      await mountLayout();
      const defaultSizes = sizes();
      wrapper.unmount();
      await mountLayout({ strategy: 'preserve-manual' });
      expect(sizes()).toEqual(defaultSizes);
    });
  });
});
