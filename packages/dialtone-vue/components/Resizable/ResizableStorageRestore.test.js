/**
 * Restoring a saved layout with the same storage key.
 *
 * Product rule: if the saved pixel sizes fit the current container and
 * limits, the panels come back exactly as they were (within 1 px). If the
 * container changed, panels scale the way the layout already scales when a
 * container resizes.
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
let containerWidth = 1000;

const KEY = 'restore-test';

const Layout = defineComponent({
  name: 'RestoreLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: { lateC: { type: Boolean, default: false } },
  data: () => ({ showC: true }),
  created () { this.showC = !this.lateC; },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" storage-key="${KEY}">
        <dt-resizable-panel id="a" initial-size="25p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" />
        <dt-resizable-handle v-if="showC" />
        <dt-resizable-panel v-if="showC" id="c" initial-size="25p" />
      </dt-resizable>
    </div>
  `,
});

const LoneLayout = defineComponent({
  name: 'RestoreLoneLayout',
  components: { DtResizable, DtResizablePanel },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" storage-key="${KEY}">
        <dt-resizable-panel id="a" initial-size="25p" />
      </dt-resizable>
    </div>
  `,
});

const PairLayout = defineComponent({
  name: 'RestorePairLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: { withMenu: { type: Boolean, default: false } },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" storage-key="${KEY}-pair">
        <dt-resizable-panel v-if="withMenu" id="menu" initial-size="20p" user-min-size="5p" />
        <dt-resizable-handle v-if="withMenu" />
        <dt-resizable-panel id="conv" initial-size="70p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="side" initial-size="30p" />
      </dt-resizable>
    </div>
  `,
});

const CollapsibleLayout = defineComponent({
  name: 'RestoreCollapsibleLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" storage-key="${KEY}-collapsible">
        <dt-resizable-panel id="a" initial-size="75p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="25p" collapsible />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

async function mountLayout (props = {}) {
  wrapper = mount(Layout, { props, attachTo: document.body });
  await nextTick();
  return wrapper;
}

function sizes () {
  const state = wrapper.findComponent(DtResizable).vm.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function api () {
  return wrapper.findComponent(DtResizable).vm;
}

function expectWithin (actual, expected, tolerance = 1) {
  for (const id of Object.keys(expected)) {
    expect(Math.abs(actual[id] - expected[id]), `${id}: got ${actual[id]}, expected ${expected[id]}`)
      .toBeLessThanOrEqual(tolerance);
  }
}

describe('Restoring a saved layout', () => {
  beforeEach(() => {
    containerWidth = 1000;
    localStorage.clear();
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return containerWidth; } });
  });

  afterEach(() => {
    wrapper?.unmount();
    localStorage.clear();
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('brings back a size the app set with resizePanel (a = 300), and the other panels as they were', async () => {
    await mountLayout();
    api().resizePanel('a', 300);
    await nextTick();
    const live = sizes();
    expect(live.a).toBe(300);
    wrapper.unmount();

    await mountLayout();
    expectWithin(sizes(), live);
  });

  it('brings back sizes after the app set two panels with resizePanel', async () => {
    await mountLayout();
    api().resizePanel('a', 200);
    await nextTick();
    api().resizePanel('b', 600);
    await nextTick();
    const live = sizes();
    expect(live).toEqual({ a: 200, b: 600, c: 200 });
    wrapper.unmount();

    await mountLayout();
    expectWithin(sizes(), live);
  });

  it('brings back sizes after the app sets one panel and the user steps a handle with the keyboard', async () => {
    await mountLayout();
    api().resizePanel('c', 400);
    await nextTick();
    const handle = wrapper.findAll('[data-qa="dt-resizable-handle"]')[0];
    handle.element.focus();
    await handle.trigger('focus');
    await handle.trigger('keydown', { key: 'ArrowRight' });
    await nextTick();
    const live = sizes();
    wrapper.unmount();

    await mountLayout();
    expectWithin(sizes(), live);
  });

  it('scales a restored layout when the container is narrower than at save time (a 30% share stays 30%)', async () => {
    await mountLayout();
    api().resizePanel('a', 300);
    await nextTick();
    // a trades with b only (450 after the 50 it gave), so c keeps its 250.
    expect(sizes()).toEqual({ a: 300, b: 450, c: 250 });
    wrapper.unmount();

    // Same storage key, remounted at 800. A live resize of this layout to 800
    // gives a = 30% of 800 = 240 and b = 45% = 360; c keeps what is left, 200.
    containerWidth = 800;
    await mountLayout();
    expectWithin(sizes(), { a: 240, b: 360, c: 200 }, 2);
  });

  it('keeps the size the app set (a = 300) when panel c mounts after the layout was restored', async () => {
    await mountLayout();
    api().resizePanel('a', 300);
    await nextTick();
    wrapper.unmount();

    await mountLayout({ lateC: true });
    expect(sizes()).toEqual({ a: 300, b: 700 });
    await wrapper.setData({ showC: true });
    await nextTick();
    await nextTick();
    // a keeps its 300 and b the 450 it got when a traded with it; c, which nobody sized, takes the other 250.
    expectWithin(sizes(), { a: 300, b: 450, c: 250 });
  });

  it('fills the group when a saved panel is not shown at load', async () => {
    await mountLayout();
    const handle = wrapper.findAll('[data-qa="dt-resizable-handle"]')[0];
    handle.element.focus();
    await handle.trigger('focus');
    await handle.trigger('keydown', { key: 'ArrowRight' });
    await nextTick();
    const saved = sizes();
    wrapper.unmount();

    // c is saved but not rendered: a keeps its size and the last panel, b, takes the rest.
    await mountLayout({ lateC: true });
    const restored = sizes();
    expectWithin(restored, { a: saved.a });
    expect(restored.a + restored.b).toBe(1000);
  });

  it('fills the group with a lone panel that has a saved share, and keeps the saved share', async () => {
    await mountLayout();
    api().resizePanel('a', 300);
    await nextTick();
    wrapper.unmount();
    const savedShare = () => JSON.parse(localStorage.getItem(KEY)).find(p => p.id === 'a').manualTargetRatio;
    expect(savedShare()).toBeCloseTo(0.3);

    // Only a is shown: it fills the group, and its 30% share stays saved for the full layout.
    wrapper = mount(LoneLayout, { attachTo: document.body });
    await nextTick();
    expect(sizes()).toEqual({ a: 1000 });
    wrapper.unmount();
    expect(savedShare()).toBeCloseTo(0.3);

    await mountLayout();
    expectWithin(sizes(), { a: 300 });
  });

  it('reopens a collapsed panel at its last share after a reload, the same as without a reload', async () => {
    wrapper = mount(CollapsibleLayout, { attachTo: document.body });
    await nextTick();
    api().resizePanel('c', 400);
    await nextTick();
    api().collapsePanel('c', true);
    await nextTick();
    api().collapsePanel('c', false);
    await nextTick();
    const withoutReload = sizes().c;
    expect(withoutReload).toBe(400);

    api().collapsePanel('c', true);
    await nextTick();
    wrapper.unmount();

    wrapper = mount(CollapsibleLayout, { attachTo: document.body });
    await nextTick();
    expect(sizes().c).toBe(0);
    api().collapsePanel('c', false);
    await nextTick();

    expect(sizes().c).toBe(withoutReload);
  });

  describe('saved shares and the panels that are shown', () => {
    async function mountPair (props = {}) {
      wrapper = mount(PairLayout, { props, attachTo: document.body });
      await nextTick();
    }

    async function saveConvAndSideAfterThreeSteps () {
      await mountPair();
      const handle = wrapper.findAll('[data-qa="dt-resizable-handle"]')[0];
      handle.element.focus();
      await handle.trigger('focus');
      for (let i = 0; i < 3; i++) {
        await handle.trigger('keydown', { key: 'ArrowLeft' });
        await nextTick();
      }
      const saved = sizes();
      wrapper.unmount();
      return saved;
    }

    it('restores saved sizes when the shown panels are the saved ones', async () => {
      const saved = await saveConvAndSideAfterThreeSteps();
      expect(saved).toEqual({ conv: 676, side: 324 });

      await mountPair();
      expectWithin(sizes(), { conv: 676, side: 324 });
    });

    it('fits the group when a panel that was not saved is shown first (menu 50 + 676 + 324 would be 1050)', async () => {
      const saved = await saveConvAndSideAfterThreeSteps();
      expect(saved).toEqual({ conv: 676, side: 324 });

      await mountPair({ withMenu: true });
      const restored = sizes();
      // The menu has no saved entry, so it opens at its initial size (20% = 200) and the two
      // saved panels give up the room in their saved proportion: 676 : 324 over the other 800 px.
      expectWithin(restored, { menu: 200, conv: 541, side: 259 }, 2);
      expect(restored.menu + restored.conv + restored.side).toBe(1000);
    });

    it('fits the group after a reload when two saved shares add up to more than the group', async () => {
      // resizePanel now trades within the pair, so it can no longer save two 0.6 shares in a
      // two-panel group. The overflowing layout is stored directly, as an older version or
      // another tab could have left it.
      localStorage.setItem(`${KEY}-pair`, JSON.stringify([
        { id: 'conv', pixelSize: 600, manualTargetRatio: 0.6 },
        { id: 'side', pixelSize: 600, manualTargetRatio: 0.6 },
      ]));
      const saved = JSON.parse(localStorage.getItem(`${KEY}-pair`));
      expect(saved.map(p => p.manualTargetRatio)).toEqual([0.6, 0.6]);

      await mountPair();
      const restored = sizes();
      expect(restored.conv + restored.side).toBe(1000);
      expectWithin(restored, { conv: 500, side: 500 });
    });
  });
});
