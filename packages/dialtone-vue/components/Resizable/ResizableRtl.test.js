/**
 * Resizable groups under dir="rtl".
 *
 * Row groups lay out from the right (logical insets), so the first panel is on
 * the right. Product rule: the handle follows the pointer exactly, and the
 * arrow keys move the handle in the direction of the arrow (ArrowLeft grows
 * the right-hand "before" panel). The column-group CSS pin is checked in a real
 * browser, not here: jsdom does not inherit `direction`.
 */

import { mount } from '@vue/test-utils';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { defineComponent, nextTick } from 'vue';
import DtResizable from './Resizable.vue';
import DtResizablePanel from './ResizablePanel.vue';
import DtResizableHandle from './ResizableHandle.vue';
import { RESIZABLE_HANDLE_CENTER_OFFSET_PX } from './ResizableConstants';
import * as publicApi from './index';

global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

// The group sits at x=100, y=50 in the viewport, 1000 x 1000.
const GROUP_RECT = { left: 100, top: 50, right: 1100, bottom: 1050, width: 1000, height: 1000, x: 100, y: 50 };

const Layout = defineComponent({
  name: 'RtlLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: {
    dir: { type: String, default: 'ltr' },
  },

  template: `
    <div :dir="dir" :style="{ direction: dir }">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="a" initial-size="25p" user-min-size="10p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" user-min-size="10p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="25p" user-min-size="10p" />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

async function mountLayout (props) {
  wrapper = mount(Layout, { props, attachTo: document.body });
  const group = wrapper.find('.d-resizable').element;
  group.getBoundingClientRect = () => GROUP_RECT;
  await nextTick();
}

function sizes () {
  const state = wrapper.findComponent(DtResizable).vm.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

async function key (index, name) {
  const handle = wrapper.findAll('.d-resizable-handle')[index];
  handle.element.focus();
  await handle.trigger('focus');
  await handle.trigger('keydown', { key: name });
  await nextTick();
}

function pointer (type, x, y) {
  const target = type === 'pointerdown' ? wrapper.findAll('.d-resizable-handle')[0].element : document;
  // A move during a drag has the primary button held.
  const buttons = type === 'pointermove' ? 1 : 0;
  target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, buttons, bubbles: true }));
}

/** Drag handle 1 from the pointer x `from` to `to`. */
async function dragHandle1 (from, to) {
  const at = v => [v, 200];
  pointer('pointerdown', ...at(from));
  await nextTick();
  pointer('pointermove', ...at(to));
  const handle = wrapper.findAll('.d-resizable-handle')[0].element;
  const duringDrag = parseFloat(handle.style.insetInlineStart) + RESIZABLE_HANDLE_CENTER_OFFSET_PX;
  pointer('pointerup', ...at(to));
  await nextTick();
  return duringDrag;
}

describe('Resizable with dir="rtl"', () => {
  beforeEach(() => {
    // jsdom does not inherit `direction` from the dir attribute. A browser does; mimic it here.
    const realGetComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = realGetComputedStyle(el, pseudo);
      const dir = el.closest?.('[dir]')?.getAttribute('dir') ?? 'ltr';
      return new Proxy(style, { get: (t, k) => (k === 'direction' ? dir : Reflect.get(t, k)) });
    });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return 1000; } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    wrapper?.unmount();
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  describe('row, drag', () => {
    it('LTR: handle 1 dragged 50 px right (x 350 to 400) puts a at 300 and keeps the handle under the pointer', async () => {
      await mountLayout({ dir: 'ltr' });
      // Handle 1 sits at inline position 250, which is x = 100 + 250 = 350.
      const duringDrag = await dragHandle1(350, 400);
      expect(duringDrag).toBe(300);
      expect(sizes()).toEqual({ a: 300, b: 450, c: 250 });
    });

    it('RTL: handle 1 dragged 50 px left (x 850 to 800) puts a at 300 and keeps the handle under the pointer', async () => {
      await mountLayout({ dir: 'rtl' });
      // Handle 1 sits at inline position 250 from the right edge, which is x = 1100 - 250 = 850.
      // x = 800 is inline position 1100 - 800 = 300.
      const duringDrag = await dragHandle1(850, 800);
      expect(duringDrag).toBe(300);
      expect(sizes()).toEqual({ a: 300, b: 450, c: 250 });
    });
  });

  describe('row, keyboard', () => {
    it('LTR: ArrowRight on handle 1 grows a by 8, ArrowLeft shrinks it by 8', async () => {
      await mountLayout({ dir: 'ltr' });
      await key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 258, b: 492, c: 250 });
      await key(0, 'ArrowLeft');
      expect(sizes()).toEqual({ a: 250, b: 500, c: 250 });
    });

    it('RTL: ArrowLeft on handle 1 grows a (on the right) by 8, ArrowRight shrinks it by 8', async () => {
      await mountLayout({ dir: 'rtl' });
      await key(0, 'ArrowLeft');
      expect(sizes()).toEqual({ a: 258, b: 492, c: 250 });
      await key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 250, b: 500, c: 250 });
    });
  });
});

describe('Resizable public exports', () => {
  it('does not export the internal direction helper', () => {
    expect(publicApi).not.toHaveProperty('isRowReversed');
  });
});
