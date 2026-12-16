/**
 * Clicking a handle must focus it, without a drag pulling focus out of content
 * inside a panel. The pointerdown handler calls preventDefault (to stop text
 * selection while dragging), which also stops the browser from focusing the
 * handle, so a click without a drag focuses it explicitly on pointerup.
 */

import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();

function layout (disabled: boolean) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="a" initialSize="40p" userMinSize="10p">
          <input id="field" />
        </DtResizablePanel>
        <DtResizableHandle disabled={disabled} />
        <DtResizablePanel id="b" initialSize="60p" userMinSize="10p" />
      </DtResizable>
    </div>
  );
}

const handleEl = () => wrapper!.container.querySelector<HTMLElement>('.d-resizable-handle')!;
const fieldEl = () => wrapper!.container.querySelector<HTMLInputElement>('#field')!;

function sizes () {
  const state = resizable.current!.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function mountLayout ({ disabled = false }: { disabled?: boolean } = {}) {
  resizable = createRef<DtResizableInstance>();
  wrapper = render(layout(disabled));
}

/**
 * Dispatch a pointer event; pointerdown goes to the handle, the rest to the document like a real drag.
 * A move during a drag has the primary button held (buttons 1), as a real one does.
 */
function pointer (type: string, x = 400, y = 200, button = 0, buttons = type === 'pointermove' ? 1 : 0) {
  const target = type === 'pointerdown' ? handleEl() : document;
  const event = new MouseEvent(type, { clientX: x, clientY: y, button, buttons, bubbles: true, cancelable: true });
  act(() => { target.dispatchEvent(event); });
  return event;
}

function keydown (target: EventTarget, key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  act(() => { target.dispatchEvent(event); });
  return event;
}

function click (x = 400) {
  pointer('pointerdown', x);
  pointer('pointerup', x);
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
    wrapper = undefined;
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    }
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('focuses the handle on a click (pointerdown then pointerup without moving)', () => {
    mountLayout();
    expect(document.activeElement).not.toBe(handleEl());
    click();
    expect(document.activeElement).toBe(handleEl());
  });

  it('focuses with preventScroll so the page does not jump', () => {
    mountLayout();
    const focus = vi.spyOn(handleEl(), 'focus');
    click();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('treats a tiny pointer wobble as a click', () => {
    mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 402);
    pointer('pointerup', 402);
    expect(document.activeElement).toBe(handleEl());
  });

  it('does not focus the handle when a drag returns to where it started', () => {
    mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 600);
    pointer('pointermove', 400);
    pointer('pointerup', 400);
    expect(document.activeElement).not.toBe(handleEl());
  });

  it('still prevents the default pointerdown action (text selection)', () => {
    mountLayout();
    expect(pointer('pointerdown').defaultPrevented).toBe(true);
    pointer('pointerup');
  });

  it('resizes with ArrowRight right after a click, and prevents the page scroll', () => {
    mountLayout();
    expect(sizes()).toEqual({ a: 400, b: 600 });
    click();

    const event = keydown(handleEl(), 'ArrowRight');

    expect(event.defaultPrevented).toBe(true);
    expect(sizes()).toEqual({ a: 408, b: 592 });
  });

  it('ignores a key on the handle while the pointer is still down', () => {
    mountLayout();
    act(() => handleEl().focus());
    pointer('pointerdown', 400);
    pointer('pointermove', 450);

    keydown(handleEl(), 'ArrowRight');
    expect(sizes()).toEqual({ a: 400, b: 600 });

    pointer('pointerup', 450);
  });

  it('accepts keys on the handle again after Escape cancels a drag and the pointer is released', () => {
    mountLayout();
    act(() => handleEl().focus());
    pointer('pointerdown', 400);
    pointer('pointermove', 450);
    keydown(document, 'Escape');
    pointer('pointerup', 450);
    expect(sizes()).toEqual({ a: 400, b: 600 });

    keydown(handleEl(), 'ArrowRight');
    expect(sizes()).toEqual({ a: 408, b: 592 });
  });

  it('leaves focus where it was after a drag (an input inside a panel keeps focus)', () => {
    mountLayout();
    const field = fieldEl();
    act(() => field.focus());

    pointer('pointerdown', 400);
    pointer('pointermove', 450);
    pointer('pointerup', 450);

    expect(sizes().a).toBe(450);
    expect(document.activeElement).toBe(field);
  });

  it('does not focus a disabled handle', () => {
    mountLayout({ disabled: true });
    click();
    expect(document.activeElement).not.toBe(handleEl());
  });

  it('ignores a right-click: no focus and no drag', () => {
    mountLayout();
    pointer('pointerdown', 400, 200, 2);
    expect(handleEl().classList).not.toContain('d-resizable-handle--active');
    pointer('pointermove', 450, 200, 2);
    pointer('pointerup', 450, 200, 2);

    expect(sizes()).toEqual({ a: 400, b: 600 });
    expect(document.activeElement).not.toBe(handleEl());
  });

  it('starts a drag from a pointerdown with no button value, as synthetic test events send', () => {
    mountLayout();
    fireEvent.pointerDown(handleEl(), { clientX: 400, clientY: 200 });
    expect(handleEl().classList).toContain('d-resizable-handle--active');
    pointer('pointerup', 400);
  });

  it('ignores arrow keys while a drag is active', () => {
    mountLayout();
    click();
    expect(document.activeElement).toBe(handleEl());

    pointer('pointerdown', 400);
    expect(handleEl().classList).toContain('d-resizable-handle--active');

    keydown(handleEl(), 'ArrowRight');
    expect(sizes()).toEqual({ a: 400, b: 600 });

    pointer('pointerup', 400);
    expect(sizes()).toEqual({ a: 400, b: 600 });
  });

  it('marks a pointer focus so the keyboard focus ring stays hidden, and clears it on a key press', () => {
    mountLayout();
    const handle = handleEl();
    expect(handle.classList).not.toContain('d-resizable-handle--pointer-focus');

    click();
    expect(handle.classList).toContain('d-resizable-handle--pointer-focus');

    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(handle.classList).not.toContain('d-resizable-handle--pointer-focus');
  });

  it('clears the pointer-focus mark on blur', () => {
    mountLayout();
    const handle = handleEl();

    click();
    expect(handle.classList).toContain('d-resizable-handle--pointer-focus');
    act(() => handle.blur());
    expect(handle.classList).not.toContain('d-resizable-handle--pointer-focus');
  });

  it('does not focus the handle when Escape cancels a press that stayed inside the click tolerance', () => {
    mountLayout();
    const field = fieldEl();
    act(() => field.focus());

    pointer('pointerdown', 400);
    pointer('pointermove', 402);
    keydown(document, 'Escape');
    pointer('pointerup', 402);

    expect(document.activeElement).toBe(field);
    expect(sizes()).toEqual({ a: 400, b: 600 });
  });

  it('does not focus the handle when it is disabled between pointerdown and pointerup', () => {
    mountLayout();
    const field = fieldEl();
    act(() => field.focus());

    pointer('pointerdown', 400);
    act(() => wrapper!.rerender(layout(true)));
    pointer('pointerup', 400);

    expect(document.activeElement).toBe(field);
    expect(handleEl().classList).not.toContain('d-resizable-handle--pointer-focus');
  });

  it('ignores arrow keys on a handle that was focused and then disabled', () => {
    mountLayout();
    act(() => handleEl().focus());
    act(() => wrapper!.rerender(layout(true)));

    keydown(handleEl(), 'ArrowRight');

    expect(sizes()).toEqual({ a: 400, b: 600 });
  });

  it('keeps the sizes when a press moves 2 px inside the tolerance and is released there', () => {
    mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 402);
    pointer('pointerup', 402);

    expect(sizes()).toEqual({ a: 400, b: 600 });
  });

  it('commits at the pointer position once a small drag passes the tolerance', () => {
    mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 404);
    pointer('pointerup', 404);

    expect(sizes()).toEqual({ a: 404, b: 596 });
  });

  it('commits a drag that returns near its start after passing the tolerance', () => {
    mountLayout();
    pointer('pointerdown', 400);
    pointer('pointermove', 450);
    pointer('pointermove', 402);
    pointer('pointerup', 402);

    expect(sizes()).toEqual({ a: 402, b: 598 });
  });

  describe('when the pointer release never arrives', () => {
    const arrowRight = () => keydown(handleEl(), 'ArrowRight');

    it('accepts keys again after a pointer move with no button held', () => {
      mountLayout();
      act(() => handleEl().focus());
      pointer('pointerdown', 400);
      pointer('pointermove', 400, 200, 0, 0);

      arrowRight();
      expect(sizes()).toEqual({ a: 408, b: 592 });
    });

    it('keeps ignoring keys while a pointer move still has the button held', () => {
      mountLayout();
      act(() => handleEl().focus());
      pointer('pointerdown', 400);
      pointer('pointermove', 400, 200, 0, 1);

      arrowRight();
      expect(sizes()).toEqual({ a: 400, b: 600 });

      pointer('pointerup', 400);
    });

    it('does not focus the handle or commit a drag when it recovers', () => {
      mountLayout();
      const field = fieldEl();
      act(() => field.focus());
      pointer('pointerdown', 400);
      pointer('pointermove', 450, 200, 0, 0);

      expect(document.activeElement).toBe(field);
      expect(sizes()).toEqual({ a: 400, b: 600 });
      expect(handleEl().classList).not.toContain('d-resizable-handle--active');
      expect(document.body.style.cursor).toBe('');
    });

    it('handles a later click normally after recovering', () => {
      mountLayout();
      pointer('pointerdown', 400);
      pointer('pointermove', 400, 200, 0, 0);
      expect(document.activeElement).not.toBe(handleEl());

      click();
      expect(document.activeElement).toBe(handleEl());
    });
  });
});
