/**
 * A handle beside an open 0 px panel sits past the range its limits allow.
 * A click on it (with or without a small pointer wobble) and a key step must
 * leave the panel closed. A pointer drag commits only after the pointer has
 * traveled past the click tolerance; from then on it clamps normally.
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

const ClosedSide = defineComponent({
  name: 'ClosedSide',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="content" user-min-size="50p" user-max-size="100p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="side" initial-size="0" user-min-size="0" />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

const handleEl = () => wrapper.find('.d-resizable-handle').element;

function sizes () {
  const state = wrapper.findComponent(DtResizable).vm.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

/** Dispatch a pointer event; pointerdown goes to the handle, the rest to the document like a real drag. */
function pointer (type, x) {
  const target = type === 'pointerdown' ? handleEl() : document;
  // A move during a drag has the primary button held.
  const buttons = type === 'pointermove' ? 1 : 0;
  target.dispatchEvent(new MouseEvent(type, {
    clientX: x, clientY: 200, button: 0, buttons, bubbles: true, cancelable: true,
  }));
}

describe('Resizable handle beside a closed panel', () => {
  beforeEach(async () => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get () { return 1000; },
    });
    wrapper = mount(ClosedSide, { attachTo: document.body });
    await nextTick();
  });

  afterEach(() => {
    wrapper?.unmount();
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    }
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('starts at 1000 / 0', () => {
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it('keeps 1000 / 0 when a click has a pointermove at the same spot before release', async () => {
    pointer('pointerdown', 1000);
    pointer('pointermove', 1000);
    pointer('pointerup', 1000);
    await nextTick();
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it.each([999, 997])('keeps 1000 / 0 when the pointer moves from 1000 to %i and is released', async (x) => {
    pointer('pointerdown', 1000);
    pointer('pointermove', x);
    pointer('pointerup', x);
    await nextTick();
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it.each([998, 996])('keeps 1000 / 0 on a still click at %i', async (x) => {
    pointer('pointerdown', x);
    pointer('pointermove', x);
    pointer('pointerup', x);
    await nextTick();
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it('clamps to 990 / 10 when a real drag goes out to 700 and back to 1000', async () => {
    pointer('pointerdown', 1000);
    pointer('pointermove', 700);
    pointer('pointermove', 1000);
    pointer('pointerup', 1000);
    await nextTick();
    expect(sizes()).toEqual({ content: 990, side: 10 });
  });

  it('keeps 1000 / 0 when ArrowRight is pressed on the handle', async () => {
    const handle = wrapper.find('.d-resizable-handle');
    handle.element.focus();
    await handle.trigger('focus');
    await handle.trigger('keydown', { key: 'ArrowRight' });
    await nextTick();
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it('still opens the panel when the handle is dragged back into range', async () => {
    pointer('pointerdown', 1000);
    pointer('pointermove', 700);
    pointer('pointerup', 700);
    await nextTick();
    expect(sizes()).toEqual({ content: 700, side: 300 });
  });
});
