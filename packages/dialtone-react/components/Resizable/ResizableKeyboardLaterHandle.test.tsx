/**
 * Keyboard resize on a handle that is not the first one in the group.
 *
 * Product rule: a key step on handle N moves only the two panels beside it.
 * Every panel before the handle keeps its size and position.
 */

import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();

function mountLayout ({ storageKey, cMax }: { storageKey?: string; cMax?: string } = {}) {
  resizable = createRef<DtResizableInstance>();
  wrapper = render(
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} storageKey={storageKey}>
        <DtResizablePanel id="a" initialSize="25p" userMinSize="10p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" userMinSize="10p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="25p" userMinSize="10p" userMaxSize={cMax} />
      </DtResizable>
    </div>,
  );
}

// No user limits at all: only the built-in panel floor applies.
function mountNoLimits () {
  resizable = createRef<DtResizableInstance>();
  wrapper = render(
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="a" initialSize="25p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="25p" />
      </DtResizable>
    </div>,
  );
}

function sizes () {
  const state = resizable.current!.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function key (index: number, name: string, opts: Record<string, unknown> = {}) {
  const handle = wrapper!.container.querySelectorAll<HTMLElement>('.d-resizable-handle')[index];
  act(() => handle.focus());
  fireEvent.keyDown(handle, { key: name, ...opts });
}

describe('Keyboard resize on a later handle', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get () { return 1000; },
    });
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    localStorage.clear();
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    }
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('starts at 250 / 500 / 250', () => {
    mountLayout();
    expect(sizes()).toEqual({ a: 250, b: 500, c: 250 });
  });

  it('ArrowRight on handle 2 keeps a at 250, b grows by 8, c shrinks by 8', () => {
    mountLayout();
    key(1, 'ArrowRight');
    expect(sizes()).toEqual({ a: 250, b: 508, c: 242 });
  });

  it('ArrowLeft on handle 2 keeps a at 250, b shrinks by 8, c grows by 8', () => {
    mountLayout();
    key(1, 'ArrowLeft');
    expect(sizes()).toEqual({ a: 250, b: 492, c: 258 });
  });

  it('ArrowRight on handle 1 changes a and b only', () => {
    mountLayout();
    key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 258, b: 492, c: 250 });
  });

  it('Home on handle 2 sets b to its min (100), a stays 250, c takes the rest', () => {
    mountLayout();
    key(1, 'Home');
    expect(sizes()).toEqual({ a: 250, b: 100, c: 650 });
  });

  it('End on handle 2 gives c its min (100), a stays 250, b takes the rest', () => {
    mountLayout();
    key(1, 'End');
    expect(sizes()).toEqual({ a: 250, b: 650, c: 100 });
  });

  it('keeps sizes within 3 px after key steps on both handles and a remount with the same storage key', () => {
    mountLayout({ storageKey: 'later-handle' });
    key(0, 'ArrowRight');
    key(0, 'ArrowRight');
    key(1, 'ArrowRight');
    // handle 1 twice: a 266, b 484 (c 250); handle 2 once: b 492, c 258
    const before = sizes();
    expect(before).toEqual({ a: 266, b: 492, c: 242 });
    wrapper!.unmount();

    mountLayout({ storageKey: 'later-handle' });
    const after = sizes();
    for (const id of ['a', 'b', 'c']) {
      expect(Math.abs(after[id] - before[id])).toBeLessThanOrEqual(3);
    }
  });
});

describe('Keyboard resize on a later handle when the after panel reaches its max', () => {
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

  it('ArrowLeft grows c up to its 300 max, then nothing moves; a stays 250', () => {
    mountLayout({ cMax: '30p' });
    const seen: Array<Record<string, number>> = [];
    for (let i = 0; i < 9; i++) {
      key(1, 'ArrowLeft');
      seen.push(sizes());
    }
    // 258, 266 ... 298, then 300 (the last step is cut to 2 px), then no change.
    expect(seen[5]).toEqual({ a: 250, b: 452, c: 298 });
    expect(seen[6]).toEqual({ a: 250, b: 450, c: 300 });
    expect(seen[8]).toEqual({ a: 250, b: 450, c: 300 });
    expect(seen.every(s => s.a === 250)).toBe(true);
  });
  it('End on handle 2 with no user limits leaves the last panel at the 10 px floor', () => {
    mountNoLimits();
    key(1, 'End');
    expect(sizes()).toEqual({ a: 250, b: 740, c: 10 });
  });
});
