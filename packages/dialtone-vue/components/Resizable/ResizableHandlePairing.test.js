/**
 * Automatic handle pairing (no before-panel-id / after-panel-id).
 *
 * Product rule: a handle resizes the two panels on either side of it in the
 * DOM, now. That holds when panels sit in wrappers or hold nested groups, and
 * after panels and handles mount or unmount later (v-if).
 */

import { mount } from '@vue/test-utils';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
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

const components = { DtResizable, DtResizablePanel, DtResizableHandle };

const FlatPanels = defineComponent({
  name: 'FlatPanels',
  components,
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="p1" initial-size="33p" user-min-size="5p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="p2" initial-size="33p" user-min-size="5p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="p3" initial-size="33p" user-min-size="5p" />
      </dt-resizable>
    </div>
  `,
});

// Beacon's shape: dev | content (holding a group with two handles) | side
const NestedGroup = defineComponent({
  name: 'NestedGroup',
  components,
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="dev" initial-size="20p" user-min-size="5p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="content" initial-size="50p" user-min-size="5p">
          <dt-resizable>
            <dt-resizable-panel id="n1" initial-size="33p" user-min-size="5p" />
            <dt-resizable-handle />
            <dt-resizable-panel id="n2" initial-size="33p" user-min-size="5p" />
            <dt-resizable-handle />
            <dt-resizable-panel id="n3" initial-size="33p" user-min-size="5p" />
          </dt-resizable>
        </dt-resizable-panel>
        <dt-resizable-handle />
        <dt-resizable-panel id="side" initial-size="30p" user-min-size="5p" />
      </dt-resizable>
    </div>
  `,
});

// A wrapped panel and a wrapped handle (for example a tooltip anchor around a handle).
const Wrapped = defineComponent({
  name: 'WrappedPanels',
  components,
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="a" initial-size="33p" user-min-size="5p" />
        <dt-resizable-handle />
        <div class="wrap"><dt-resizable-panel id="b" initial-size="33p" user-min-size="5p" /></div>
        <span class="anchor"><dt-resizable-handle /></span>
        <dt-resizable-panel id="c" initial-size="33p" user-min-size="5p" />
      </dt-resizable>
    </div>
  `,
});

// A panel whose own content carries a data-panel-id that is not a panel.
const StrayPanelId = defineComponent({
  name: 'StrayPanelId',
  components,
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="p1" initial-size="50p" user-min-size="5p">
          <div data-panel-id="content" />
        </dt-resizable-panel>
        <dt-resizable-handle />
        <dt-resizable-panel id="p2" initial-size="50p" user-min-size="5p" />
      </dt-resizable>
    </div>
  `,
});

// The Feed pattern: conversation | handle (v-if) | sidebar (v-if) | handle (v-if) | right menu (v-if)
const LateMount = defineComponent({
  name: 'LateMount',
  components,
  data: () => ({ side: false, menu: false }),
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="conv" initial-size="100p" user-min-size="5p" />
        <dt-resizable-handle v-if="side" />
        <dt-resizable-panel v-if="side" id="side" initial-size="30p" user-min-size="5p" />
        <dt-resizable-handle v-if="menu" />
        <dt-resizable-panel v-if="menu" id="menu" initial-size="20p" user-min-size="5p" />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return 1000; } });
});

afterEach(() => {
  wrapper?.unmount();
  if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
  document.getElementById('d-resizable-announcements')?.remove();
});

function sizes () {
  const state = wrapper.findComponent(DtResizable).vm.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function domPanelIds () {
  return [...wrapper.element.querySelectorAll('[data-panel-id]')].map(el => el.dataset.panelId);
}

/** The handle ids the DOM shows, in DOM order. */
function domHandleIds () {
  return [...wrapper.element.querySelectorAll('.d-resizable-handle')].map(el => el.dataset.handleId);
}

/** Drag a handle by `delta` px along the row, like a pointer would. */
async function dragHandle (handleEl, panelsBefore, beforeIndex, delta) {
  const group = wrapper.find('.d-resizable').element;
  const rect = { left: 0, top: 0, right: 1000, bottom: 400, width: 1000, height: 400, x: 0, y: 0 };
  group.getBoundingClientRect = () => rect;
  // Handle position = sum of the panels before it.
  const ids = domPanelIds();
  const x = ids.slice(0, beforeIndex + 1).reduce((sum, id) => sum + panelsBefore[id], 0);
  handleEl.dispatchEvent(new MouseEvent('pointerdown', { clientX: x, clientY: 200, bubbles: true, cancelable: true }));
  await nextTick();
  document.dispatchEvent(new MouseEvent('pointermove', { buttons: 1, clientX: x + delta, clientY: 200, bubbles: true }));
  document.dispatchEvent(new MouseEvent('pointerup', { clientX: x + delta, clientY: 200, bubbles: true }));
  await nextTick();
}

/**
 * Every handle, in DOM order, must carry the id of the panels on either side
 * of it in the DOM, and a 20 px drag on it must move only those two panels.
 */
async function expectEveryHandleResizesItsNeighbors ({ drag = true } = {}) {
  const panelIds = domPanelIds();
  const handleCount = wrapper.findAll('.d-resizable-handle').length;
  expect(handleCount).toBe(panelIds.length - 1);

  for (let i = 0; i < handleCount; i++) {
    const handle = wrapper.findAll('.d-resizable-handle')[i];
    expect(handle.element.dataset.handleId).toBe(`${panelIds[i]}:${panelIds[i + 1]}`);
    if (!drag) continue;
    const before = sizes();
    // Move toward the larger neighbor's side so neither panel hits its minimum.
    const delta = before[panelIds[i + 1]] > before[panelIds[i]] ? 20 : -20;
    await dragHandle(handle.element, before, i, delta);
    const expected = { ...before };
    expected[panelIds[i]] = before[panelIds[i]] + delta;
    expected[panelIds[i + 1]] = before[panelIds[i + 1]] - delta;
    expect(sizes()).toEqual(expected);
  }
}

describe('Automatic handle pairing', () => {
  describe('with always-mounted panels', () => {
    it('3 flat panels: every handle resizes the panels on either side', async () => {
      wrapper = mount(FlatPanels, { attachTo: document.body });
      await nextTick();
      await expectEveryHandleResizesItsNeighbors();
    });

    it('pairs a handle beside a wrapped panel and a wrapped handle', async () => {
      wrapper = mount(Wrapped, { attachTo: document.body });
      await nextTick();
      await expectEveryHandleResizesItsNeighbors();
    });

    it('ignores a data-panel-id inside a panel that is not a panel', async () => {
      wrapper = mount(StrayPanelId, { attachTo: document.body });
      await nextTick();

      expect(domHandleIds()).toEqual(['p1:p2']);
    });

    it('pairs the root handles of a group whose panel holds a nested group', async () => {
      wrapper = mount(NestedGroup, { attachTo: document.body });
      await nextTick();

      const handlesOf = (group) => [...wrapper.element.querySelectorAll('.d-resizable-handle')]
        .filter(el => el.closest('.d-resizable') === group)
        .map(el => el.dataset.handleId);
      const rootGroup = wrapper.find('.d-resizable').element;
      const nestedGroup = rootGroup.querySelector('.d-resizable-panel .d-resizable');

      expect(handlesOf(rootGroup)).toEqual(['dev:content', 'content:side']);
      expect(handlesOf(nestedGroup)).toEqual(['n1:n2', 'n2:n3']);
    });
  });

  describe('with a panel and handle that mount later (v-if)', () => {
    it('pairs the new handle with its neighbors when the sidebar mounts and unmounts', async () => {
      wrapper = mount(LateMount, { attachTo: document.body });
      await nextTick();
      expect(domHandleIds()).toEqual([]);

      await wrapper.setData({ side: true });
      await nextTick();
      await nextTick();
      expect(domPanelIds()).toEqual(['conv', 'side']);
      await expectEveryHandleResizesItsNeighbors();

      await wrapper.setData({ side: false });
      await nextTick();
      await nextTick();
      expect(domHandleIds()).toEqual([]);
    });

    it('keeps every handle paired when the right menu mounts after the sidebar', async () => {
      wrapper = mount(LateMount, { attachTo: document.body });
      await wrapper.setData({ side: true });
      await nextTick();
      await wrapper.setData({ menu: true });
      await nextTick();
      await nextTick();
      expect(domPanelIds()).toEqual(['conv', 'side', 'menu']);
      await expectEveryHandleResizesItsNeighbors();
    });

    it('repairs the menu handle when the sidebar mounts after it (new panel lands in the middle)', async () => {
      wrapper = mount(LateMount, { attachTo: document.body });
      await wrapper.setData({ menu: true });
      await nextTick();
      await nextTick();
      expect(domPanelIds()).toEqual(['conv', 'menu']);
      await expectEveryHandleResizesItsNeighbors({ drag: false });

      await wrapper.setData({ side: true });
      await nextTick();
      await nextTick();
      expect(domPanelIds()).toEqual(['conv', 'side', 'menu']);
      await expectEveryHandleResizesItsNeighbors();
    });

    it('repairs the menu handle when the sidebar unmounts and leaves conv | menu', async () => {
      wrapper = mount(LateMount, { attachTo: document.body });
      await wrapper.setData({ side: true, menu: true });
      await nextTick();
      await nextTick();
      expect(domPanelIds()).toEqual(['conv', 'side', 'menu']);

      await wrapper.setData({ side: false });
      await nextTick();
      await nextTick();
      expect(domPanelIds()).toEqual(['conv', 'menu']);
      await expectEveryHandleResizesItsNeighbors();
    });
  });
});
