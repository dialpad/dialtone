/**
 * Clicking a handle must focus it, without a drag pulling focus out of content
 * inside a panel. The pointerdown handler calls preventDefault (to stop text
 * selection while dragging), which also stops the browser from focusing the
 * handle, so a click without a drag focuses it explicitly on pointerup.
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
  name: 'FocusLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: { disabled: { type: Boolean, default: false } },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="a" initial-size="40p" user-min-size="10p">
          <input id="field">
        </dt-resizable-panel>
        <dt-resizable-handle :disabled="disabled" />
        <dt-resizable-panel id="b" initial-size="60p" user-min-size="10p" />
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

async function mountLayout (props = {}) {
  wrapper = mount(Layout, { props, attachTo: document.body });
  await nextTick();
}

/**
 * Dispatch a pointer event; pointerdown goes to the handle, the rest to the document like a real drag.
 * A move during a drag has the primary button held (buttons 1), as a real one does.
 */
function pointer (type, x = 400, y = 200, button = 0, buttons = type === 'pointermove' ? 1 : 0) {
  const target = type === 'pointerdown' ? handleEl() : document;
  const event = new MouseEvent(type, { clientX: x, clientY: y, button, buttons, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

async function click (x = 400) {
  pointer('pointerdown', x);
  pointer('pointerup', x);
  await nextTick();
}

describe('Clicking a resizable handle', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get () { return 1000; },
    });
  });

  afterEach(() => {
    wrapper?.unmount();
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    }
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('focuses the handle on a click (pointerdown then pointerup without moving)', async () => {
    await mountLayout();
    expect(document.activeElement).not.toBe(handleEl());
    await click();
    expect(document.activeElement).toBe(handleEl());
  });

  it('focuses with preventScroll so the page does not jump', async () => {
    await mountLayout();
    const focus = vi.spyOn(handleEl(), 'focus');
    await click();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('treats a tiny pointer wobble as a click', async () => {
    await mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 402);
    pointer('pointerup', 402);
    await nextTick();
    expect(document.activeElement).toBe(handleEl());
  });

  it('does not focus the handle when a drag returns to where it started', async () => {
    await mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 600);
    pointer('pointermove', 400);
    pointer('pointerup', 400);
    await nextTick();
    expect(document.activeElement).not.toBe(handleEl());
  });

  it('still prevents the default pointerdown action (text selection)', async () => {
    await mountLayout();
    expect(pointer('pointerdown').defaultPrevented).toBe(true);
    pointer('pointerup');
  });

  it('resizes with ArrowRight right after a click, and prevents the page scroll', async () => {
    await mountLayout();
    expect(sizes()).toEqual({ a: 400, b: 600 });
    await click();

    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    handleEl().dispatchEvent(event);
    await nextTick();

    expect(event.defaultPrevented).toBe(true);
    expect(sizes()).toEqual({ a: 408, b: 592 });
  });

  it('ignores a key on the handle while the pointer is still down', async () => {
    await mountLayout();
    handleEl().focus();
    pointer('pointerdown', 400);
    pointer('pointermove', 450);

    handleEl().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    await nextTick();
    expect(sizes()).toEqual({ a: 400, b: 600 });

    pointer('pointerup', 450);
    await nextTick();
  });

  it('accepts keys on the handle again after Escape cancels a drag and the pointer is released', async () => {
    await mountLayout();
    handleEl().focus();
    pointer('pointerdown', 400);
    pointer('pointermove', 450);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    pointer('pointerup', 450);
    await nextTick();
    expect(sizes()).toEqual({ a: 400, b: 600 });

    handleEl().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    await nextTick();
    expect(sizes()).toEqual({ a: 408, b: 592 });
  });

  it('leaves focus where it was after a drag (an input inside a panel keeps focus)', async () => {
    await mountLayout();
    const field = wrapper.find('#field').element;
    field.focus();

    pointer('pointerdown', 400);
    pointer('pointermove', 450);
    pointer('pointerup', 450);
    await nextTick();

    expect(sizes().a).toBe(450);
    expect(document.activeElement).toBe(field);
  });

  it('does not focus a disabled handle', async () => {
    await mountLayout({ disabled: true });
    await click();
    expect(document.activeElement).not.toBe(handleEl());
  });

  it('ignores a right-click: no focus and no drag', async () => {
    await mountLayout();
    pointer('pointerdown', 400, 200, 2);
    await nextTick();
    expect(wrapper.find('.d-resizable-handle').classes()).not.toContain('d-resizable-handle--active');
    pointer('pointermove', 450, 200, 2);
    pointer('pointerup', 450, 200, 2);
    await nextTick();

    expect(sizes()).toEqual({ a: 400, b: 600 });
    expect(document.activeElement).not.toBe(handleEl());
  });

  it('starts a drag from a pointerdown with no button value, as synthetic test events send', async () => {
    await mountLayout();
    await wrapper.find('.d-resizable-handle').trigger('pointerdown', { clientX: 400, clientY: 200 });
    expect(wrapper.find('.d-resizable-handle').classes()).toContain('d-resizable-handle--active');
    pointer('pointerup', 400);
    await nextTick();
  });

  it('ignores arrow keys while a drag is active', async () => {
    await mountLayout();
    await click();
    expect(document.activeElement).toBe(handleEl());

    pointer('pointerdown', 400);
    await nextTick();
    expect(wrapper.find('.d-resizable-handle').classes()).toContain('d-resizable-handle--active');

    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    handleEl().dispatchEvent(event);
    await nextTick();
    expect(sizes()).toEqual({ a: 400, b: 600 });

    pointer('pointerup', 400);
    await nextTick();
    expect(sizes()).toEqual({ a: 400, b: 600 });
  });

  it('marks a pointer focus so the keyboard focus ring stays hidden, and clears it on a key press', async () => {
    await mountLayout();
    const handle = wrapper.find('.d-resizable-handle');
    expect(handle.classes()).not.toContain('d-resizable-handle--pointer-focus');

    await click();
    expect(handle.classes()).toContain('d-resizable-handle--pointer-focus');

    await handle.trigger('keydown', { key: 'ArrowRight' });
    expect(handle.classes()).not.toContain('d-resizable-handle--pointer-focus');
  });

  it('clears the pointer-focus mark on blur', async () => {
    await mountLayout();
    const handle = wrapper.find('.d-resizable-handle');

    await click();
    expect(handle.classes()).toContain('d-resizable-handle--pointer-focus');
    handle.element.blur();
    await nextTick();
    expect(handle.classes()).not.toContain('d-resizable-handle--pointer-focus');
  });

  it('does not focus the handle when Escape cancels a press that stayed inside the click tolerance', async () => {
    await mountLayout();
    const field = wrapper.find('#field').element;
    field.focus();

    pointer('pointerdown', 400);
    pointer('pointermove', 402);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    pointer('pointerup', 402);
    await nextTick();

    expect(document.activeElement).toBe(field);
    expect(sizes()).toEqual({ a: 400, b: 600 });
  });

  it('does not focus the handle when it is disabled between pointerdown and pointerup', async () => {
    await mountLayout();
    const field = wrapper.find('#field').element;
    field.focus();

    pointer('pointerdown', 400);
    await wrapper.setProps({ disabled: true });
    pointer('pointerup', 400);
    await nextTick();

    expect(document.activeElement).toBe(field);
    expect(wrapper.find('.d-resizable-handle').classes()).not.toContain('d-resizable-handle--pointer-focus');
  });

  it('ignores arrow keys on a handle that was focused and then disabled', async () => {
    await mountLayout();
    handleEl().focus();
    await wrapper.setProps({ disabled: true });

    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    handleEl().dispatchEvent(event);
    await nextTick();

    expect(sizes()).toEqual({ a: 400, b: 600 });
  });

  it('keeps the sizes when a press moves 2 px inside the tolerance and is released there', async () => {
    await mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 402);
    pointer('pointerup', 402);
    await nextTick();

    expect(sizes()).toEqual({ a: 400, b: 600 });
  });

  it('commits at the pointer position once a small drag passes the tolerance', async () => {
    await mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 404);
    pointer('pointerup', 404);
    await nextTick();

    expect(sizes()).toEqual({ a: 404, b: 596 });
  });

  it('commits a drag that returns near its start after passing the tolerance', async () => {
    await mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 450);
    pointer('pointermove', 402);
    pointer('pointerup', 402);
    await nextTick();

    expect(sizes()).toEqual({ a: 402, b: 598 });
  });

  describe('when the pointer release never arrives', () => {
    const arrowRight = () => handleEl().dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    );

    it('accepts keys again after a pointer move with no button held', async () => {
      await mountLayout();
      handleEl().focus();
      pointer('pointerdown', 400);
      pointer('pointermove', 400, 200, 0, 0);
      await nextTick();

      arrowRight();
      await nextTick();
      expect(sizes()).toEqual({ a: 408, b: 592 });
    });

    it('keeps ignoring keys while a pointer move still has the button held', async () => {
      await mountLayout();
      handleEl().focus();
      pointer('pointerdown', 400);
      pointer('pointermove', 400, 200, 0, 1);
      await nextTick();

      arrowRight();
      await nextTick();
      expect(sizes()).toEqual({ a: 400, b: 600 });

      pointer('pointerup', 400);
      await nextTick();
    });

    it('does not focus the handle or commit a drag when it recovers', async () => {
      await mountLayout();
      const field = wrapper.find('#field').element;
      field.focus();
      pointer('pointerdown', 400);
      pointer('pointermove', 450, 200, 0, 0);
      await nextTick();

      expect(document.activeElement).toBe(field);
      expect(sizes()).toEqual({ a: 400, b: 600 });
      expect(wrapper.find('.d-resizable-handle').classes()).not.toContain('d-resizable-handle--active');
      expect(document.body.style.cursor).toBe('');
    });

    it('handles a later click normally after recovering', async () => {
      await mountLayout();
      pointer('pointerdown', 400);
      pointer('pointermove', 400, 200, 0, 0);
      await nextTick();
      expect(document.activeElement).not.toBe(handleEl());

      await click();
      expect(document.activeElement).toBe(handleEl());
    });
  });
});
