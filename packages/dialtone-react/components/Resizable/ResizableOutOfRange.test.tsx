/**
 * A handle beside an open 0 px panel sits past the range its limits allow.
 * A click on it (with or without a small pointer wobble) and a key step must
 * leave the panel closed. A pointer drag commits only after the pointer has
 * traveled past the click tolerance; from then on it clamps normally.
 */

import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();

function mountClosedSide () {
  resizable = createRef<DtResizableInstance>();
  wrapper = render(
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="content" userMinSize="50p" userMaxSize="100p" />
        <DtResizableHandle />
        <DtResizablePanel id="side" initialSize="0" userMinSize="0" />
      </DtResizable>
    </div>,
  );
}

const handleEl = () => wrapper!.container.querySelector<HTMLElement>('.d-resizable-handle')!;

function sizes () {
  const state = resizable.current!.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

/** Dispatch a pointer event; pointerdown goes to the handle, the rest to the document like a real drag. */
function pointer (type: string, x: number) {
  const target = type === 'pointerdown' ? handleEl() : document;
  // A move during a drag has the primary button held.
  const buttons = type === 'pointermove' ? 1 : 0;
  act(() => {
    target.dispatchEvent(new MouseEvent(type, {
      clientX: x, clientY: 200, button: 0, buttons, bubbles: true, cancelable: true,
    }));
  });
}

describe('Resizable handle beside a closed panel', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get () { return 1000; },
    });
    mountClosedSide();
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    }
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('starts at 1000 / 0', () => {
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it('keeps 1000 / 0 when a click has a pointermove at the same spot before release', () => {
    pointer('pointerdown', 1000);
    pointer('pointermove', 1000);
    pointer('pointerup', 1000);
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it.each([999, 997])('keeps 1000 / 0 when the pointer moves from 1000 to %i and is released', (x) => {
    pointer('pointerdown', 1000);
    pointer('pointermove', x);
    pointer('pointerup', x);
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it.each([998, 996])('keeps 1000 / 0 on a still click at %i', (x) => {
    pointer('pointerdown', x);
    pointer('pointermove', x);
    pointer('pointerup', x);
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it('clamps to 990 / 10 when a real drag goes out to 700 and back to 1000', () => {
    pointer('pointerdown', 1000);
    pointer('pointermove', 700);
    pointer('pointermove', 1000);
    pointer('pointerup', 1000);
    expect(sizes()).toEqual({ content: 990, side: 10 });
  });

  it('keeps 1000 / 0 when ArrowRight is pressed on the handle', () => {
    const handle = handleEl();
    act(() => handle.focus());
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(sizes()).toEqual({ content: 1000, side: 0 });
  });

  it('still opens the panel when the handle is dragged back into range', () => {
    pointer('pointerdown', 1000);
    pointer('pointermove', 700);
    pointer('pointerup', 700);
    expect(sizes()).toEqual({ content: 700, side: 300 });
  });
});
