/**
 * Resizable groups under dir="rtl".
 *
 * Row groups lay out from the right (logical insets), so the first panel is on
 * the right. Product rule: the handle follows the pointer exactly, and the
 * arrow keys move the handle in the direction of the arrow (ArrowLeft grows
 * the right-hand "before" panel). The column-group CSS pin is checked in a real
 * browser, not here: jsdom does not inherit `direction`.
 */

import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';
import { RESIZABLE_HANDLE_CENTER_OFFSET_PX } from './ResizableConstants';
import * as publicApi from './index';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

// The group sits at x=100, y=50 in the viewport, 1000 x 1000.
const GROUP_RECT = {
  left: 100, top: 50, right: 1100, bottom: 1050, width: 1000, height: 1000, x: 100, y: 50, toJSON: () => ({}),
} as DOMRect;

function Layout ({ dir = 'ltr', resizable }: { dir?: string; resizable: React.Ref<DtResizableInstance> }) {
  return (
    <div dir={dir} style={{ direction: dir as 'ltr' | 'rtl' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="a" initialSize="25p" userMinSize="10p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" userMinSize="10p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="25p" userMinSize="10p" />
      </DtResizable>
    </div>
  );
}

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();

function mountLayout (props: { dir?: string }) {
  resizable = createRef<DtResizableInstance>();
  wrapper = render(<Layout {...props} resizable={resizable} />);
  const group = wrapper.container.querySelector('.d-resizable') as HTMLElement;
  group.getBoundingClientRect = () => GROUP_RECT;
}

function sizes () {
  return Object.fromEntries(resizable.current!.state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

const handles = () => wrapper!.container.querySelectorAll<HTMLElement>('.d-resizable-handle');

function key (index: number, name: string) {
  const handle = handles()[index];
  act(() => handle.focus());
  fireEvent.keyDown(handle, { key: name });
}

function pointer (type: string, x: number, y: number) {
  const target = type === 'pointerdown' ? handles()[0] : document;
  // A move during a drag has the primary button held.
  const buttons = type === 'pointermove' ? 1 : 0;
  act(() => {
    target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, buttons, bubbles: true }));
  });
}

/** Drag handle 1 from the pointer x `from` to `to`. */
function dragHandle1 (from: number, to: number) {
  const at = (v: number): [number, number] => [v, 200];
  pointer('pointerdown', ...at(from));
  pointer('pointermove', ...at(to));
  const duringDrag = parseFloat(handles()[0].style.insetInlineStart) + RESIZABLE_HANDLE_CENTER_OFFSET_PX;
  pointer('pointerup', ...at(to));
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
    wrapper = undefined;
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  describe('row, drag', () => {
    it('LTR: handle 1 dragged 50 px right (x 350 to 400) puts a at 300 and keeps the handle under the pointer', () => {
      mountLayout({ dir: 'ltr' });
      // Handle 1 sits at inline position 250, which is x = 100 + 250 = 350.
      const duringDrag = dragHandle1(350, 400);
      expect(duringDrag).toBe(300);
      expect(sizes()).toEqual({ a: 300, b: 450, c: 250 });
    });

    it('RTL: handle 1 dragged 50 px left (x 850 to 800) puts a at 300 and keeps the handle under the pointer', () => {
      mountLayout({ dir: 'rtl' });
      // Handle 1 sits at inline position 250 from the right edge, which is x = 1100 - 250 = 850.
      // x = 800 is inline position 1100 - 800 = 300.
      const duringDrag = dragHandle1(850, 800);
      expect(duringDrag).toBe(300);
      expect(sizes()).toEqual({ a: 300, b: 450, c: 250 });
    });
  });

  describe('row, keyboard', () => {
    it('LTR: ArrowRight on handle 1 grows a by 8, ArrowLeft shrinks it by 8', () => {
      mountLayout({ dir: 'ltr' });
      key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 258, b: 492, c: 250 });
      key(0, 'ArrowLeft');
      expect(sizes()).toEqual({ a: 250, b: 500, c: 250 });
    });

    it('RTL: ArrowLeft on handle 1 grows a (on the right) by 8, ArrowRight shrinks it by 8', () => {
      mountLayout({ dir: 'rtl' });
      key(0, 'ArrowLeft');
      expect(sizes()).toEqual({ a: 258, b: 492, c: 250 });
      key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 250, b: 500, c: 250 });
    });
  });
});

describe('Resizable public exports', () => {
  it('does not export the internal direction helper', () => {
    expect(publicApi).not.toHaveProperty('isRowReversed');
  });
});
