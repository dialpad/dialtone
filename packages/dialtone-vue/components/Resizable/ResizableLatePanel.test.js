/**
 * A panel that mounts after the user sized its neighbors by hand.
 *
 * Product rule: when every other panel was sized by hand, the late panel
 * opens at its initial size and those panels make room by shrinking, each
 * down to its minimum at most. When it closes, they grow back. A panel nobody
 * sized still shares the space with the late panel, as before.
 */

import { mount } from '@vue/test-utils';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { defineComponent, nextTick } from 'vue';
import DtResizable from './Resizable.vue';
import DtResizablePanel from './ResizablePanel.vue';
import DtResizableHandle from './ResizableHandle.vue';

let width = 1000;
let observerCallback;

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

const LateMenu = defineComponent({
  name: 'LateMenu',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: {
    showMenu: { type: Boolean, default: false },
    showExtra: { type: Boolean, default: false },
    minSize: { type: String, default: '10p' },
    menuSize: { type: String, default: '20p' },
    menuSystemMax: { type: String, default: undefined },
    storageKey: { type: String, default: null },
    showFixed: { type: Boolean, default: false },
    collapsibleB: { type: Boolean, default: false },
    collapsibleMenu: { type: Boolean, default: false },
    collapseRules: { type: Array, default: () => [] },
    showSide: { type: Boolean, default: false },
  },

  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" :storage-key="storageKey" :collapse-rules="collapseRules">
        <dt-resizable-panel v-if="showFixed" id="fixed" initial-size="10p" :resizable="false" />
        <dt-resizable-panel id="a" initial-size="50p" :user-min-size="minSize" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" :user-min-size="minSize" :collapsible="collapsibleB" />
        <template v-if="showMenu">
          <dt-resizable-handle />
          <dt-resizable-panel id="menu" :initial-size="menuSize" :system-max-size="menuSystemMax" :collapsible="collapsibleMenu" />
        </template>
        <template v-if="showExtra">
          <dt-resizable-handle />
          <dt-resizable-panel id="extra" initial-size="20p" />
        </template>
        <template v-if="showSide">
          <dt-resizable-handle />
          <dt-resizable-panel id="side" initial-size="20p" collapsible collapsed />
        </template>
      </dt-resizable>
    </div>
  `,
});

// Three panels the user sized by hand (from a saved layout), and a menu that opens later.
const ThreePanels = defineComponent({
  name: 'ThreePanels',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: {
    showB: { type: Boolean, default: true },
    showC: { type: Boolean, default: true },
    showMenu: { type: Boolean, default: false },
    minA: { type: String, default: undefined },
    minB: { type: String, default: undefined },
    minC: { type: String, default: undefined },
    maxA: { type: String, default: undefined },
    menuSize: { type: String, default: '15p' },
    cCollapseSize: { type: String, default: undefined },
    storageKey: { type: String, default: null },
  },

  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" :storage-key="storageKey">
        <dt-resizable-panel id="a" initial-size="40p" :user-min-size="minA" :user-max-size="maxA" />
        <template v-if="showB">
          <dt-resizable-handle />
          <dt-resizable-panel id="b" initial-size="30p" :user-min-size="minB" />
        </template>
        <template v-if="showC">
          <dt-resizable-handle />
          <dt-resizable-panel id="c" initial-size="30p" :user-min-size="minC" :collapsible="!!cCollapseSize" :collapse-size="cCollapseSize" />
        </template>
        <template v-if="showMenu">
          <dt-resizable-handle />
          <dt-resizable-panel id="menu" :initial-size="menuSize" />
        </template>
      </dt-resizable>
    </div>
  `,
});

// Two hand-sized panels just above 100 px at their minimums, and a wide fixed panel that opens later.
const WideFixedLate = defineComponent({
  name: 'WideFixedLate',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: {
    showFixed: { type: Boolean, default: false },
    storageKey: { type: String, default: null },
  },

  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" :storage-key="storageKey">
        <dt-resizable-panel id="a" initial-size="70p" user-min-size="10.02p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="30p" user-min-size="10.02p" />
        <template v-if="showFixed">
          <dt-resizable-handle />
          <dt-resizable-panel id="fixed" initial-size="79.9p" :resizable="false" />
        </template>
      </dt-resizable>
    </div>
  `,
});

let wrapper;

function stored (key) {
  return Object.fromEntries(JSON.parse(localStorage.getItem(key)).map(e => [e.id, e]));
}

function sizes () {
  const state = wrapper.findComponent(DtResizable).vm.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

async function settle () {
  await nextTick();
  await nextTick();
  await nextTick();
}

// The container reports a new width the way a ResizeObserver does.
async function measure (next) {
  width = next;
  observerCallback([{ contentRect: { width: next, height: 400 } }]);
  await settle();
}

async function key (index, name) {
  const handle = wrapper.findAll('[data-qa="dt-resizable-handle"]')[index];
  handle.element.focus();
  await handle.trigger('focus');
  await handle.trigger('keydown', { key: name });
  await nextTick();
}

describe('A panel that mounts after a hand resize', () => {
  beforeEach(() => {
    width = 1000;
    // Installed here because the shared test setup replaces ResizeObserver per test.
    global.ResizeObserver = class {
      constructor (cb) { observerCallback = cb; }
      observe () {}
      unobserve () {}
      disconnect () {}
    };
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get () { return width; },
    });
  });

  afterEach(() => {
    wrapper?.unmount();
    localStorage.clear();
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    }
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('opens at its initial size; the hand-sized panels shrink to make room', async () => {
    wrapper = mount(LateMenu, { attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 508, b: 492 });

    await wrapper.setProps({ showMenu: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(200);
    expect(s.a + s.b).toBe(800);
  });

  it('gives the space back when the late panel closes again', async () => {
    wrapper = mount(LateMenu, { attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    await wrapper.setProps({ showMenu: false });
    await settle();
    // Back to the sizes the user set.
    expect(sizes()).toEqual({ a: 508, b: 492 });
  });

  it('takes no more than the hand-sized panels can give above their minimums', async () => {
    wrapper = mount(LateMenu, { props: { minSize: '45p' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 508, b: 492 });

    await wrapper.setProps({ showMenu: true });
    await settle();
    // a can give 58 and b 42 before they reach 450: the menu gets 100.
    expect(sizes()).toEqual({ a: 450, b: 450, menu: 100 });
  });

  it('keeps the sizes after a remount with the same storage key', async () => {
    wrapper = mount(LateMenu, { props: { storageKey: 'late-menu' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    const before = sizes();
    expect(before.menu).toBe(200);
    expect(before.a + before.b).toBe(800);
    wrapper.unmount();

    wrapper = mount(LateMenu, { props: { storageKey: 'late-menu', showMenu: true }, attachTo: document.body });
    await settle();
    const after = sizes();
    for (const id of ['a', 'b', 'menu']) {
      expect(Math.abs(after[id] - before[id])).toBeLessThanOrEqual(3);
    }
    // The menu opened late on the first layout, so closing it brings back the user's split.
    await wrapper.setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 508, b: 492 });
  });

  it('reopens a panel the user resized at that size, and the group still fits', async () => {
    wrapper = mount(LateMenu, { attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    wrapper.findComponent(DtResizable).vm.resizePanel('menu', 250);
    await settle();
    const menuSize = sizes().menu;
    expect(menuSize).toBe(250);
    await wrapper.setProps({ showMenu: false });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(menuSize);
    expect(s.a + s.b + s.menu).toBe(1000);
  });

  it('opens two panels that mount together at their initial sizes', async () => {
    wrapper = mount(LateMenu, { attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true, showExtra: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(200);
    expect(s.extra).toBe(200);
    expect(s.a + s.b).toBe(600);
  });

  it('opens a shown panel with no saved entry at its initial size on the first layout, after a close and a later save', async () => {
    wrapper = mount(LateMenu, { props: { storageKey: 'late-menu-saved' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    await wrapper.setProps({ showMenu: false });
    await settle();
    // Any later hand resize saves the layout without the closed panel.
    await key(0, 'ArrowRight');
    wrapper.unmount();

    wrapper = mount(LateMenu, { props: { storageKey: 'late-menu-saved', showMenu: true }, attachTo: document.body });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(200);
    expect(s.a + s.b).toBe(800);
  });

  it('does not change the saved layout when a late panel opens, so a reload without it keeps the split', async () => {
    wrapper = mount(LateMenu, { props: { storageKey: 'late-menu-reload' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    const before = sizes();
    await wrapper.setProps({ showMenu: true });
    await settle();
    wrapper.unmount();

    wrapper = mount(LateMenu, { props: { storageKey: 'late-menu-reload' }, attachTo: document.body });
    await settle();
    const after = sizes();
    expect(Math.abs(after.a - before.a)).toBeLessThanOrEqual(3);
    expect(Math.abs(after.b - before.b)).toBeLessThanOrEqual(3);
  });

  it('opens a panel that replaces another in the same tick at its own initial size', async () => {
    wrapper = mount(LateMenu, { props: { showExtra: true, menuSize: '30p' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showExtra: false, showMenu: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(300);
    expect(s.a + s.b).toBe(700);
  });

  it('restores a panel the user never touched at the size it had, not at its initial size', async () => {
    wrapper = mount(LateMenu, { props: { showExtra: true, storageKey: 'late-untouched' }, attachTo: document.body });
    await settle();
    // One drag-sized pair saves only a and b; extra has no saved entry.
    await key(0, 'ArrowRight');
    const before = sizes();
    wrapper.unmount();

    wrapper = mount(LateMenu, { props: { showExtra: true, storageKey: 'late-untouched' }, attachTo: document.body });
    await settle();
    const after = sizes();
    for (const id of ['a', 'b', 'extra']) {
      expect(Math.abs(after[id] - before[id]), id).toBeLessThanOrEqual(2);
    }
  });

  it('does not count a collapsed saved panel when it checks whether the saved panels fill the group', async () => {
    // a and b were saved at 45% each; the collapsed menu keeps the 300 px it had.
    localStorage.setItem('late-collapsed', JSON.stringify([
      { id: 'a', pixelSize: 450, manualTargetRatio: 0.45 },
      { id: 'b', pixelSize: 450, manualTargetRatio: 0.45 },
      { id: 'menu', pixelSize: 300, collapsed: true },
    ]));
    wrapper = mount(LateMenu, { props: { showExtra: true, storageKey: 'late-collapsed' }, attachTo: document.body });
    await settle();
    // extra was on screen with the 100 px the saved panels leave: it restores as saved.
    expect(sizes()).toEqual({ a: 450, b: 450, extra: 100 });
  });

  it('shrinks hand-sized panels in proportion to their room above their minimums', async () => {
    wrapper = mount(LateMenu, { props: { minSize: '40p' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    // a has 108 px above its 400 minimum, b has 92: the 200 px the menu needs is all of it.
    expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
  });

  it('lets a panel that opened earlier share with the next one that opens', async () => {
    wrapper = mount(LateMenu, { attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    const before = sizes();
    await wrapper.setProps({ showExtra: true });
    await settle();
    const after = sizes();
    // The menu was never sized by hand, so it shares with the new panel; a and b do not give more.
    expect(after.a).toBe(before.a);
    expect(after.b).toBe(before.b);
    expect(after.menu + after.extra).toBe(before.menu);
  });

  it('shares with a panel nobody sized instead of shrinking the hand-sized ones', async () => {
    wrapper = mount(LateMenu, { props: { showExtra: true }, attachTo: document.body });
    await settle();
    // resizePanel trades only a and b; extra keeps the size it has and stays unsized.
    wrapper.findComponent(DtResizable).vm.resizePanel('a', 300);
    await settle();
    const before = sizes();
    expect(before.a).toBe(300);
    await wrapper.setProps({ showMenu: true });
    await settle();
    const after = sizes();
    // The two hand-sized panels keep their sizes; extra and the menu share what is left.
    expect(after.a).toBe(before.a);
    expect(after.b).toBe(before.b);
    expect(after.a + after.b + after.extra + after.menu).toBe(1000);
    expect(after.menu).toBeGreaterThan(0);
    expect(after.extra).toBeGreaterThan(0);
  });

  it('opens next to a fixed panel at its initial size and leaves the fixed panel alone', async () => {
    wrapper = mount(LateMenu, { props: { showFixed: true }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    const s = sizes();
    expect(s.fixed).toBe(100);
    expect(s.menu).toBe(200);
    expect(s.a + s.b).toBe(700);
  });

  it('reserves an unsized late panel at no more than its system maximum', async () => {
    wrapper = mount(LateMenu, { props: { menuSystemMax: '10p' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(100);
    expect(s.a + s.b).toBe(900);
  });

  it('does not save a hand-sized panel under its minimum after a keyboard step while the late panel is open', async () => {
    wrapper = mount(LateMenu, { props: { minSize: '45p', storageKey: 'late-min-save' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    expect(sizes()).toEqual({ a: 450, b: 450, menu: 100 });
    await key(1, 'ArrowRight');
    const saved = stored('late-min-save');
    expect(saved.a.manualTargetRatio).toBeGreaterThanOrEqual(0.45);
    expect(saved.b.manualTargetRatio).toBeGreaterThanOrEqual(0.45);
  });

  it('saves the sizes on screen when the user resizes the late panel itself, so a reload with it matches', async () => {
    wrapper = mount(LateMenu, { props: { storageKey: 'late-resize-open' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    await key(1, 'ArrowRight');
    const before = sizes();
    const saved = Object.values(stored('late-resize-open'));
    expect(saved.reduce((sum, e) => sum + e.manualTargetRatio, 0)).toBeCloseTo(1, 2);
    wrapper.unmount();

    wrapper = mount(LateMenu, { props: { storageKey: 'late-resize-open', showMenu: true }, attachTo: document.body });
    await settle();
    const after = sizes();
    for (const id of ['a', 'b', 'menu']) {
      expect(Math.abs(after[id] - before[id]), id).toBeLessThanOrEqual(1);
    }
  });

  it('brings back the sizes from before a collapse when a sibling expands while the late panel is open', async () => {
    wrapper = mount(LateMenu, { props: { collapsibleB: true }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    const before = sizes();
    const resizable = wrapper.findComponent(DtResizable).vm;
    resizable.collapsePanel('b', true);
    await settle();
    expect(sizes().b).toBe(0);
    resizable.collapsePanel('b', false);
    await settle();
    const after = sizes();
    for (const id of ['a', 'b', 'menu']) {
      expect(Math.abs(after[id] - before[id]), id).toBeLessThanOrEqual(1);
    }
  });

  it('keeps the user\'s split when the late panel opens below its own collapse rule and collapses', async () => {
    const collapseRules = [{ panelId: 'menu', priority: 1, minSizeBeforeCollapse: '15p' }];
    wrapper = mount(LateMenu, {
      props: { minSize: '45p', collapsibleMenu: true, collapseRules },
      attachTo: document.body,
    });
    await settle();
    wrapper.findComponent(DtResizable).vm.resizePanel('a', 540);
    await settle();
    expect(sizes()).toEqual({ a: 540, b: 460 });
    // a and b can give 100 above their 450 minimums, so the menu would open at its 150 px rule.
    await wrapper.setProps({ showMenu: true });
    await settle();
    expect(sizes()).toEqual({ a: 540, b: 460, menu: 0 });
    await wrapper.setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 540, b: 460 });
  });

  describe('when the late panel closes', () => {
    it('gives back exactly what the open took when it stopped at the minimums', async () => {
      wrapper = mount(LateMenu, { props: { minSize: '45p' }, attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 508, b: 492 });
    });

    it('brings back a split that a panel held at its minimum during the open', async () => {
      localStorage.setItem('late-three-min', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 250, manualTargetRatio: 0.25 },
        { id: 'c', pixelSize: 350, manualTargetRatio: 0.35 },
      ]));
      const props = { minA: '30p', minB: '25p', minC: '30p', storageKey: 'late-three-min' };
      wrapper = mount(ThreePanels, { props, attachTo: document.body });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 250, c: 350 });
      await wrapper.setProps({ showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 300, b: 250, c: 300, menu: 150 });
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 250, c: 350 });
    });

    it('keeps a saved split that leaves room when a panel opens and closes', async () => {
      // x was saved but is not shown, so b fills the rest of the group.
      localStorage.setItem('late-room', JSON.stringify([
        { id: 'a', pixelSize: 350, manualTargetRatio: 0.35 },
        { id: 'b', pixelSize: 350, manualTargetRatio: 0.35 },
        { id: 'x', pixelSize: 300, manualTargetRatio: 0.3 },
      ]));
      wrapper = mount(LateMenu, { props: { storageKey: 'late-room' }, attachTo: document.body });
      await settle();
      expect(sizes()).toEqual({ a: 350, b: 650 });
      await wrapper.setProps({ showMenu: true });
      await settle();
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 350, b: 650 });
    });

    it('fills the group from the last panel, as before, when a panel that was open at load closes', async () => {
      wrapper = mount(LateMenu, { props: { showMenu: true }, attachTo: document.body });
      await settle();
      expect(sizes()).toEqual({ a: 417, b: 417, menu: 166 });
      await key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 425, b: 409, menu: 166 });
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 425, b: 575 });
      // It reopens as a late panel at its initial size, and closing it again keeps the user's split.
      await wrapper.setProps({ showMenu: true });
      await settle();
      expect(sizes().menu).toBe(200);
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 425, b: 575 });
    });

    it('restores the split when two hand-sized panels close and reopen in the same tick', async () => {
      localStorage.setItem('late-same-tick', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 300, manualTargetRatio: 0.3 },
        { id: 'c', pixelSize: 300, manualTargetRatio: 0.3 },
      ]));
      wrapper = mount(ThreePanels, { props: { storageKey: 'late-same-tick' }, attachTo: document.body });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 300, c: 300 });
      await wrapper.setProps({ showB: false, showC: false });
      await settle();
      await wrapper.setProps({ showB: true, showC: true });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 300, c: 300 });
    });
  });

  it('does not collapse a sibling through a collapse rule or save anything when a panel opens', async () => {
    const collapseRules = [{ panelId: 'b', priority: 1, minSizeBeforeCollapse: '40p' }];
    wrapper = mount(LateMenu, {
      props: { collapsibleB: true, collapseRules, storageKey: 'late-rule' },
      attachTo: document.body,
    });
    await settle();
    await key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 508, b: 492 });
    const saved = localStorage.getItem('late-rule');
    await wrapper.setProps({ showMenu: true });
    await settle();
    const open = sizes();
    expect(open.menu).toBe(200);
    expect(open.b).toBeGreaterThan(400);
    expect(localStorage.getItem('late-rule')).toBe(saved);
    await wrapper.setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 508, b: 492 });
    expect(localStorage.getItem('late-rule')).toBe(saved);
  });

  it('opens the late panel smaller rather than take a sibling to its collapse rule', async () => {
    const collapseRules = [{ panelId: 'b', priority: 1, minSizeBeforeCollapse: '47p' }];
    wrapper = mount(LateMenu, {
      props: { minSize: '45p', collapsibleB: true, collapseRules },
      attachTo: document.body,
    });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    // a can give 58 above its 450 minimum, b 21 above the 470 px where the rule collapses it.
    expect(sizes()).toEqual({ a: 450, b: 471, menu: 79 });
  });

  it('cuts the late panel\'s saved share to what is left, so the siblings stay above their collapse rule', async () => {
    const collapseRules = [{ panelId: 'b', priority: 1, minSizeBeforeCollapse: '40p' }];
    // The menu was last sized to 80%, which the saved siblings cannot give up room for.
    localStorage.setItem('late-big-share', JSON.stringify([
      { id: 'a', pixelSize: 500, manualTargetRatio: 0.5 },
      { id: 'b', pixelSize: 500, manualTargetRatio: 0.5 },
      { id: 'menu', pixelSize: 800, manualTargetRatio: 0.8 },
    ]));
    wrapper = mount(LateMenu, {
      props: { collapsibleB: true, collapseRules, storageKey: 'late-big-share' },
      attachTo: document.body,
    });
    await settle();
    expect(sizes()).toEqual({ a: 500, b: 500 });
    await wrapper.setProps({ showMenu: true });
    await settle();
    // a goes to its 100 px minimum, b to 401 (one above where the rule collapses it); the menu gets the rest.
    expect(sizes()).toEqual({ a: 100, b: 401, menu: 499 });
    await wrapper.setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 500, b: 500 });
  });

  it('ignores a saved panel that is not shown when it checks whether the saved panels fill the group', async () => {
    // x is saved without a share and not shown; the 40% menu has no saved entry.
    localStorage.setItem('late-absent', JSON.stringify([
      { id: 'a', pixelSize: 408, manualTargetRatio: 0.408 },
      { id: 'b', pixelSize: 292, manualTargetRatio: 0.292 },
      { id: 'x', pixelSize: 300 },
    ]));
    wrapper = mount(LateMenu, {
      props: { menuSize: '40p', showMenu: true, storageKey: 'late-absent' },
      attachTo: document.body,
    });
    await settle();
    // a and b leave 300 px, so the menu was on screen when they were saved: the layout restores as saved.
    expect(sizes()).toEqual({ a: 408, b: 292, menu: 300 });
  });

  describe('while the container is hidden', () => {
    it('opens a panel that replaces another while hidden at its own initial size', async () => {
      wrapper = mount(LateMenu, { props: { menuSize: '30p' }, attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      await measure(0);
      await wrapper.setProps({ showMenu: false, showExtra: true });
      await settle();
      await measure(1000);
      const s = sizes();
      expect(s.extra).toBe(200);
      expect(s.a + s.b).toBe(800);
    });

    it('opens a panel that mounts at its initial size once the container is measured', async () => {
      wrapper = mount(LateMenu, { attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await measure(0);
      await wrapper.setProps({ showMenu: true });
      await settle();
      await measure(1000);
      const s = sizes();
      expect(s.menu).toBe(200);
      expect(s.a + s.b).toBe(800);
    });

    it('gives the space of a panel that closes back once the container is measured', async () => {
      wrapper = mount(LateMenu, { attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      await measure(0);
      await wrapper.setProps({ showMenu: false });
      await settle();
      await measure(1000);
      expect(sizes()).toEqual({ a: 508, b: 492 });
    });

    it('keeps the room made for a late panel that is still open when another closes while hidden', async () => {
      wrapper = mount(LateMenu, { attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      await wrapper.setProps({ showExtra: true });
      await settle();
      await measure(0);
      await wrapper.setProps({ showExtra: false });
      await settle();
      await measure(1000);
      const s = sizes();
      expect(s.menu).toBe(200);
      expect(s.a + s.b).toBe(800);
    });

    it('collapses a sibling while hidden the same way as while shown, with the late panel open', async () => {
      const shown = mount(LateMenu, { props: { collapsibleB: true }, attachTo: document.body });
      wrapper = shown;
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      wrapper.findComponent(DtResizable).vm.collapsePanel('b', true);
      await settle();
      const expected = sizes();
      wrapper.unmount();

      wrapper = mount(LateMenu, { props: { collapsibleB: true, storageKey: 'late-hidden-collapse' }, attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      await measure(0);
      wrapper.findComponent(DtResizable).vm.collapsePanel('b', true);
      await settle();
      expect(stored('late-hidden-collapse').a.pixelSize).toBeGreaterThan(0);
      await measure(1000);
      expect(sizes()).toEqual(expected);
    });

    it('keeps the saved split when a panel closes while hidden and another expands on measure', async () => {
      width = 800;
      // c collapsed on its own below 896 px (the 1400 token); a and b hold the user's shares.
      localStorage.setItem('late-hidden-expand', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.5 },
        { id: 'b', pixelSize: 400, manualTargetRatio: 0.5 },
        { id: 'c', pixelSize: 240, collapsed: true, autoCollapsed: true },
      ]));
      wrapper = mount(ThreePanels, {
        props: { cCollapseSize: '1400', storageKey: 'late-hidden-expand' },
        attachTo: document.body,
      });
      await settle();
      expect(sizes().c).toBe(0);
      await measure(0);
      await wrapper.setProps({ showB: false });
      await settle();
      await measure(1000);
      expect(sizes().c).toBeGreaterThan(0);
      expect(stored('late-hidden-expand').a.manualTargetRatio).toBe(0.5);
    });

    it('restores the split when a panel closes and comes back under the same id before the measurement', async () => {
      localStorage.setItem('late-hidden-return', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 200, manualTargetRatio: 0.2 },
        { id: 'c', pixelSize: 400, manualTargetRatio: 0.4 },
      ]));
      wrapper = mount(ThreePanels, { props: { maxA: '45p', storageKey: 'late-hidden-return' }, attachTo: document.body });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 200, c: 400 });
      await measure(0);
      await wrapper.setProps({ showB: false });
      await settle();
      await wrapper.setProps({ showB: true });
      await settle();
      await measure(1000);
      expect(sizes()).toEqual({ a: 400, b: 200, c: 400 });
    });
  });

  describe('when the user resizes the panels that made room while the late panel is open', () => {
    async function openAfterHandResize (storageKey) {
      wrapper = mount(LateMenu, { props: { storageKey }, attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 406, b: 394, menu: 200 });
    }

    async function drag (from, to, index) {
      wrapper.findComponent(DtResizable).element.getBoundingClientRect = () => (
        { left: 0, right: 1000, top: 0, bottom: 400, width: 1000, height: 400, x: 0, y: 0 }
      );
      const handle = wrapper.findAll('[data-qa="dt-resizable-handle"]')[index].element;
      handle.dispatchEvent(new MouseEvent('pointerdown', { clientX: from, clientY: 200, bubbles: true, cancelable: true }));
      await nextTick();
      document.dispatchEvent(new MouseEvent('pointermove', { buttons: 1, clientX: to, clientY: 200, bubbles: true }));
      document.dispatchEvent(new MouseEvent('pointerup', { clientX: to, clientY: 200, bubbles: true }));
      await settle();
    }

    async function openBesideMax (storageKey, props = {}) {
      localStorage.setItem(storageKey, JSON.stringify([
        { id: 'a', pixelSize: 440, manualTargetRatio: 0.44 },
        { id: 'b', pixelSize: 280, manualTargetRatio: 0.28 },
        { id: 'c', pixelSize: 280, manualTargetRatio: 0.28 },
      ]));
      wrapper = mount(ThreePanels, { props: { maxA: '45p', storageKey, ...props }, attachTo: document.body });
      await settle();
      await wrapper.setProps({ showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 374, b: 238, c: 238, menu: 150 });
    }

    it('applies a keyboard step to the user\'s split, so closing the late panel keeps the step and not the squeezed sizes', async () => {
      await openAfterHandResize('late-step-user');
      await key(0, 'ArrowRight');
      // The step lands where it would on screen: a and b had given 3/4 of their room above the minimum.
      expect(sizes()).toEqual({ a: 414, b: 386, menu: 200 });
      // 8 px on screen is 8 / 0.75 on the user's split.
      const saved = stored('late-step-user');
      expect(saved.a.manualTargetRatio).toBeCloseTo(0.5187, 3);
      expect(saved.b.manualTargetRatio).toBeCloseTo(0.4813, 3);
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 519, b: 481 });
    });

    it('applies a keyboard step to the user\'s split with a panel in the group that starts collapsed', async () => {
      wrapper = mount(LateMenu, { props: { storageKey: 'late-step-collapsed', showSide: true }, attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 406, b: 394, menu: 200, side: 0 });
      await key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 414, b: 386, menu: 200, side: 0 });
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 519, b: 481, side: 0 });
    });

    it('applies a keyboard step to the user\'s split after a panel that made room closes when there is no storage', async () => {
      wrapper = mount(ThreePanels, { props: { menuSize: '30p' }, attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await key(1, 'ArrowRight');
      expect(sizes()).toEqual({ a: 408, b: 300, c: 292 });
      await wrapper.setProps({ showMenu: true });
      await settle();
      await wrapper.setProps({ showC: false });
      await settle();
      expect(sizes()).toEqual({ a: 403, b: 297, menu: 300 });
      await key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 411, b: 289, menu: 300 });
      // Nothing is saved, so no reload has to match: the step stays on the user's split.
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 416, b: 584 });
    });

    it('applies a drag to the user\'s split the same way', async () => {
      await openAfterHandResize('late-drag-user');
      await drag(406, 456, 0);
      expect(sizes()).toEqual({ a: 456, b: 344, menu: 200 });
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 575, b: 425 });
    });

    it('reloads the user\'s split, and with the late panel shown, the sizes that were on screen', async () => {
      await openAfterHandResize('late-step-reload');
      await key(0, 'ArrowRight');
      wrapper.unmount();

      wrapper = mount(LateMenu, { props: { storageKey: 'late-step-reload' }, attachTo: document.body });
      await settle();
      expect(sizes()).toEqual({ a: 519, b: 481 });
      wrapper.unmount();

      wrapper = mount(LateMenu, { props: { storageKey: 'late-step-reload', showMenu: true }, attachTo: document.body });
      await settle();
      expect(sizes()).toEqual({ a: 414, b: 386, menu: 200 });
    });

    it('saves the sizes on screen when the user\'s share would pass its maximum, so the screen stays where the drag left it', async () => {
      await openBesideMax('late-drag-max');
      // On the user's split a would need 51%, past its 45% maximum.
      await drag(374, 434, 0);
      expect(sizes()).toEqual({ a: 434, b: 178, c: 238, menu: 150 });
      const resizeEnd = wrapper.findComponent(DtResizable).emitted('resize-end');
      expect(resizeEnd.at(-1)[1]).toEqual({ a: 434, b: 178, c: 238, menu: 150 });
      const saved = stored('late-drag-max');
      expect(saved.a.manualTargetRatio).toBeCloseTo(0.434, 3);
      expect(saved.b.manualTargetRatio).toBeCloseTo(0.178, 3);
      await wrapper.setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 434, b: 178, c: 388 });
    });

    it('saves the sizes on screen when the app resizes a panel that made room', async () => {
      wrapper = mount(LateMenu, { props: { storageKey: 'late-api-resize' }, attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showFixed: true });
      await settle();
      expect(sizes()).toEqual({ fixed: 100, a: 457, b: 443 });
      wrapper.findComponent(DtResizable).vm.resizePanel('a', 470);
      await settle();
      expect(sizes()).toEqual({ fixed: 100, a: 470, b: 430 });
      const saved = stored('late-api-resize');
      expect(saved.a.manualTargetRatio).toBeCloseTo(0.47, 3);
      await wrapper.setProps({ showFixed: false });
      await settle();
      expect(sizes()).toEqual({ a: 470, b: 530 });
    });

    it('saves the sizes on screen when the late panel has a saved entry, so a reload with it shown matches', async () => {
      wrapper = mount(LateMenu, { props: { storageKey: 'late-saved-entry' }, attachTo: document.body });
      await settle();
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      await key(1, 'ArrowLeft');
      await wrapper.setProps({ showMenu: false });
      await settle();
      await key(0, 'ArrowRight');
      await key(0, 'ArrowRight');
      await key(0, 'ArrowRight');
      await wrapper.setProps({ showMenu: true });
      await settle();
      await key(0, 'ArrowRight');
      await settle();
      expect(sizes()).toEqual({ a: 352, b: 440, menu: 208 });
      wrapper.unmount();

      wrapper = mount(LateMenu, { props: { storageKey: 'late-saved-entry', showMenu: true }, attachTo: document.body });
      await settle();
      expect(sizes()).toEqual({ a: 352, b: 440, menu: 208 });
    });

    it('saves the sizes on screen after a panel that made room closes, so a reload without it matches', async () => {
      localStorage.setItem('late-donor-reload', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'c', pixelSize: 200, manualTargetRatio: 0.2 },
      ]));
      wrapper = mount(ThreePanels, { props: { menuSize: '30p', storageKey: 'late-donor-reload' }, attachTo: document.body });
      await settle();
      await wrapper.setProps({ showMenu: true });
      await settle();
      await wrapper.setProps({ showC: false });
      await settle();
      expect(sizes()).toEqual({ a: 350, b: 350, menu: 300 });
      await key(0, 'ArrowRight');
      await settle();
      expect(sizes()).toEqual({ a: 358, b: 342, menu: 300 });
      wrapper.unmount();

      wrapper = mount(ThreePanels, {
        props: { menuSize: '30p', storageKey: 'late-donor-reload', showC: false, showMenu: true },
        attachTo: document.body,
      });
      await settle();
      expect(sizes()).toEqual({ a: 358, b: 342, menu: 300 });
    });

    it('saves the sizes on screen when the user\'s share would turn negative, so a reload keeps the layout', async () => {
      localStorage.setItem('late-negative', JSON.stringify([
        { id: 'a', pixelSize: 700, manualTargetRatio: 0.7 },
        { id: 'b', pixelSize: 300, manualTargetRatio: 0.3 },
      ]));
      wrapper = mount(WideFixedLate, { props: { storageKey: 'late-negative' }, attachTo: document.body });
      await settle();
      await wrapper.setProps({ showFixed: true });
      await settle();
      expect(sizes()).toEqual({ a: 101, b: 100, fixed: 799 });
      await drag(101, 0, 0);
      const screen = sizes();
      const saved = stored('late-negative');
      expect(saved.a.manualTargetRatio).toBeGreaterThanOrEqual(0);
      expect(saved.b.manualTargetRatio).toBeGreaterThanOrEqual(0);
      wrapper.unmount();

      wrapper = mount(WideFixedLate, { props: { storageKey: 'late-negative', showFixed: true }, attachTo: document.body });
      await settle();
      expect(localStorage.getItem('late-negative')).not.toBeNull();
      expect(sizes()).toEqual(screen);
    });
  });

  it('closes a panel nobody sized as before while a late panel is open: the hand-sized panels give nothing', async () => {
    localStorage.setItem('late-unsized-close', JSON.stringify([
      { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
    ]));
    wrapper = mount(ThreePanels, { props: { menuSize: '30p', storageKey: 'late-unsized-close' }, attachTo: document.body });
    await settle();
    await wrapper.setProps({ showMenu: true });
    await settle();
    await wrapper.setProps({ showC: false });
    await settle();
    expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
  });

  it('keeps the room made for a late panel that is still open when a panel that made room closes and comes back', async () => {
    localStorage.setItem('late-donor-return', JSON.stringify([
      { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'c', pixelSize: 200, manualTargetRatio: 0.2 },
    ]));
    wrapper = mount(ThreePanels, { props: { menuSize: '20p', storageKey: 'late-donor-return' }, attachTo: document.body });
    await settle();
    await wrapper.setProps({ showMenu: true });
    await settle();
    expect(sizes()).toEqual({ a: 320, b: 320, c: 160, menu: 200 });
    await wrapper.setProps({ showC: false });
    await settle();
    expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
    await wrapper.setProps({ showC: true });
    await settle();
    // As if c had never closed.
    expect(sizes()).toEqual({ a: 320, b: 320, c: 160, menu: 200 });
  });

  it('works the room out again from the saved split when a panel that made room closes', async () => {
    localStorage.setItem('late-donor-close', JSON.stringify([
      { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'c', pixelSize: 200, manualTargetRatio: 0.2 },
    ]));
    wrapper = mount(ThreePanels, { props: { menuSize: '20p', storageKey: 'late-donor-close' }, attachTo: document.body });
    await settle();
    await wrapper.setProps({ showMenu: true });
    await settle();
    expect(sizes()).toEqual({ a: 320, b: 320, c: 160, menu: 200 });
    await wrapper.setProps({ showC: false });
    await settle();
    // The same as closing c before the menu opened.
    expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
  });

  describe('a late panel that got a saved entry after a fixed late panel opened', () => {
    function saveMenu (storageKey) {
      localStorage.setItem(storageKey, JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'menu', pixelSize: 200, manualTargetRatio: 0.2 },
      ]));
    }

    it('opens at its saved size, and keeps it when the fixed panel closes', async () => {
      saveMenu('late-saved-after-fixed');
      wrapper = mount(LateMenu, { props: { storageKey: 'late-saved-after-fixed' }, attachTo: document.body });
      await settle();
      await wrapper.setProps({ showFixed: true });
      await settle();
      expect(sizes()).toEqual({ fixed: 100, a: 400, b: 500 });
      await wrapper.setProps({ showMenu: true });
      await settle();
      expect(sizes().menu).toBe(200);
      await wrapper.setProps({ showFixed: false });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
    });
  });

  it('applies a keyboard step to the user\'s split when a panel that starts collapsed mounts after the first layout', async () => {
    wrapper = mount(LateMenu, { props: { storageKey: 'late-collapsed-later' }, attachTo: document.body });
    await settle();
    await key(0, 'ArrowRight');
    await wrapper.setProps({ showMenu: true });
    await settle();
    await wrapper.setProps({ showSide: true });
    await settle();
    expect(sizes()).toEqual({ a: 406, b: 394, menu: 200, side: 0 });
    await key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 414, b: 386, menu: 200, side: 0 });
    await wrapper.setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 519, b: 481, side: 0 });
  });
});
