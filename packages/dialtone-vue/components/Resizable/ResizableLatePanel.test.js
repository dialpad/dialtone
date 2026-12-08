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
    storageKey: { type: String, default: null },
  },

  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" :storage-key="storageKey">
        <dt-resizable-panel id="a" initial-size="50p" :user-min-size="minSize" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" :user-min-size="minSize" />
        <template v-if="showMenu">
          <dt-resizable-handle />
          <dt-resizable-panel id="menu" :initial-size="menuSize" />
        </template>
        <template v-if="showExtra">
          <dt-resizable-handle />
          <dt-resizable-panel id="extra" initial-size="20p" />
        </template>
      </dt-resizable>
    </div>
  `,
});

let wrapper;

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
  const handle = wrapper.findAll('.d-resizable-handle')[index];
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
    // a and b give up space in proportion to their room above the 100 px minimum.
    expect(Math.abs(s.a - 405)).toBeLessThanOrEqual(1);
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
  });
});
