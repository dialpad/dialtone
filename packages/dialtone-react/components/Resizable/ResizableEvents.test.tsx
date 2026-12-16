/**
 * panel-resize and resize-end events (onPanelResize and onResizeEnd).
 *
 * Product rule:
 * - panel-resize(panelId, px, source) fires once per panel for every committed
 *   size change; source is 'drag', 'keyboard', 'api' or 'reset'.
 * - resize-end(handleId, sizes) fires after every user gesture on a handle that
 *   changed sizes (drag end, each key step, a handle reset), and sizes holds
 *   every panel's size in px after the change is committed.
 */

import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';
import type { CollapseRule, ResizeSource } from './ResizableConstants';
import type { Mock } from 'vitest';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
const GROUP_RECT = {
  left: 0, top: 0, right: 1000, bottom: 400, width: 1000, height: 400, x: 0, y: 0, toJSON: () => ({}),
} as DOMRect;

interface Listeners {
  onPanelResize: Mock<(panelId: string, size: number, source: ResizeSource) => void>;
  onPanelCollapse: Mock<(panelId: string, collapsed: boolean) => void>;
  onResizeEnd: Mock<(handleId: string, sizes: Record<string, number>) => void>;
}

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();
let listeners: Listeners;

function mountLayout ({ onResizeEnd, collapseRules }: {
  onResizeEnd?: (handleId: string, sizes: Record<string, number>) => void;
  collapseRules?: CollapseRule[];
} = {}) {
  resizable = createRef<DtResizableInstance>();
  listeners = {
    onPanelResize: vi.fn(),
    onPanelCollapse: vi.fn(),
    onResizeEnd: vi.fn(onResizeEnd),
  };
  wrapper = render(
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable
        ref={resizable}
        collapseRules={collapseRules}
        onPanelResize={listeners.onPanelResize}
        onPanelCollapse={listeners.onPanelCollapse}
        onResizeEnd={listeners.onResizeEnd}
      >
        <DtResizablePanel id="a" initialSize="25p" userMinSize="10p" collapsible={!!collapseRules} />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" userMinSize="10p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="25p" userMinSize="10p" />
      </DtResizable>
    </div>,
  );
  (wrapper.container.querySelector('.d-resizable') as HTMLElement).getBoundingClientRect = () => GROUP_RECT;
}

const events = (name: 'panel-resize' | 'resize-end' | 'panel-collapse') => {
  const fn = {
    'panel-resize': listeners.onPanelResize,
    'resize-end': listeners.onResizeEnd,
    'panel-collapse': listeners.onPanelCollapse,
  }[name];
  return fn.mock.calls as unknown[][];
};

function stateSizes () {
  return Object.fromEntries(resizable.current!.state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

const handles = () => wrapper!.container.querySelectorAll<HTMLElement>('.d-resizable-handle');

function key (name: string, index = 0) {
  const handle = handles()[index];
  act(() => handle.focus());
  fireEvent.keyDown(handle, { key: name });
}

function drag (from: number, to: number, index = 0) {
  const handle = handles()[index];
  act(() => {
    handle.dispatchEvent(new MouseEvent('pointerdown', { clientX: from, clientY: 200, bubbles: true, cancelable: true }));
  });
  act(() => {
    document.dispatchEvent(new MouseEvent('pointermove', { buttons: 1, clientX: to, clientY: 200, bubbles: true }));
    document.dispatchEvent(new MouseEvent('pointerup', { clientX: to, clientY: 200, bubbles: true }));
  });
}

describe('Resizable events', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return 1000; } });
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  describe('panel-resize', () => {
    it('source api: resizePanel fires once for the panel and once for the neighbor it trades with (id, px, api)', () => {
      mountLayout();
      act(() => resizable.current!.resizePanel('a', 300));
      expect(events('panel-resize')).toEqual([['b', 450, 'api'], ['a', 300, 'api']]);
    });

    it('source drag: a drag end fires for each of the two panels with (id, px, drag)', () => {
      mountLayout();
      drag(250, 300);
      expect(events('panel-resize')).toEqual([['a', 300, 'drag'], ['b', 450, 'drag']]);
    });

    it('source keyboard: a key step fires for each of the two panels with (id, px, keyboard)', () => {
      mountLayout();
      key('ArrowRight');
      expect(events('panel-resize')).toEqual([['a', 258, 'keyboard'], ['b', 492, 'keyboard']]);
    });

    it('source reset: a handle reset fires once per panel with (id, px, reset)', () => {
      mountLayout();
      drag(250, 300);
      const before = events('panel-resize').length;
      fireEvent.doubleClick(handles()[0]);
      const fired = events('panel-resize').slice(before);
      expect(fired.map(e => e[0])).toEqual(['a', 'b']);
      expect(fired.every(e => e[2] === 'reset')).toBe(true);
      const sizes = stateSizes();
      expect(fired.map(e => e[1])).toEqual([sizes.a, sizes.b]);
    });

    it('resizePanel does not fire twice per panel', () => {
      mountLayout();
      act(() => resizable.current!.resizePanel('b', 400));
      expect(events('panel-resize')).toEqual([['c', 350, 'api'], ['b', 400, 'api']]);
    });

    it('a handle reset does not fire twice per panel', () => {
      mountLayout();
      drag(250, 300);
      const before = events('panel-resize').length;
      fireEvent.doubleClick(handles()[0]);
      expect(events('panel-resize').slice(before).map(e => e[0])).toEqual(['a', 'b']);
    });

    it('a handle reset that changes no size fires nothing', () => {
      mountLayout();
      fireEvent.doubleClick(handles()[0]);
      expect(events('panel-resize')).toEqual([]);
    });
  });

  describe('resize-end', () => {
    it('drag end: (handleId, sizes of every panel after the change)', () => {
      mountLayout();
      drag(250, 300);
      expect(events('resize-end')).toEqual([['a:b', { a: 300, b: 450, c: 250 }]]);
    });

    it('arrow key step: (handleId, sizes)', () => {
      mountLayout();
      key('ArrowRight');
      expect(events('resize-end')).toEqual([['a:b', { a: 258, b: 492, c: 250 }]]);
    });

    it('Home: (handleId, sizes) with the before panel at its minimum', () => {
      mountLayout();
      key('Home');
      expect(events('resize-end')).toEqual([['a:b', { a: 100, b: 650, c: 250 }]]);
    });

    it('End: (handleId, sizes) with the before panel at its maximum', () => {
      mountLayout();
      key('End');
      expect(events('resize-end')).toEqual([['a:b', { a: 650, b: 100, c: 250 }]]);
    });

    it('handle reset by double-click: (handleId, sizes)', () => {
      mountLayout();
      drag(250, 300);
      const before = events('resize-end').length;
      fireEvent.doubleClick(handles()[0]);
      const fired = events('resize-end').slice(before);
      expect(fired).toHaveLength(1);
      expect(fired[0][0]).toBe('a:b');
      expect(fired[0][1]).toEqual(stateSizes());
    });

    it('handle reset with the R key: (handleId, sizes)', () => {
      mountLayout();
      drag(250, 300);
      const before = events('resize-end').length;
      key('R');
      const fired = events('resize-end').slice(before);
      expect(fired).toHaveLength(1);
      expect(fired[0][0]).toBe('a:b');
      expect(fired[0][1]).toEqual(stateSizes());
    });

    it('sizes are read after the change is committed, not stale', () => {
      mountLayout();
      key('ArrowRight');
      key('ArrowRight');
      const [first, second] = events('resize-end') as Array<[string, Record<string, number>]>;
      expect(first[1].a).toBe(258);
      expect(second[1].a).toBe(266);
      expect(second[1]).toEqual(stateSizes());
    });

    it('does not fire when a key step changes nothing (already at the limit)', () => {
      mountLayout();
      key('Home');
      key('Home');
      expect(events('resize-end')).toHaveLength(1);
    });

    it('an arrow step against the limit emits nothing (ArrowLeft with a at its minimum)', () => {
      mountLayout();
      key('Home');
      const panelResizes = events('panel-resize').length;
      const resizeEnds = events('resize-end').length;

      key('ArrowLeft');

      expect(events('panel-resize')).toHaveLength(panelResizes);
      expect(events('resize-end')).toHaveLength(resizeEnds);
      expect(stateSizes()).toEqual({ a: 100, b: 650, c: 250 });
    });

    it('an arrow step against the limit still announces the current sizes', () => {
      vi.useFakeTimers();
      try {
        mountLayout();
        key('Home');
        act(() => { vi.advanceTimersByTime(2000); });
        const region = document.getElementById('d-resizable-announcements')!;
        expect(region.textContent).toBe('');

        key('ArrowLeft');
        act(() => { vi.advanceTimersByTime(100); });

        expect(region.textContent).toContain('a');
        expect(region.textContent).toContain('100');
        expect(region.textContent).toContain('650');
        expect(events('panel-resize').filter(e => e[2] === 'keyboard')).toHaveLength(2);
        expect(events('resize-end')).toHaveLength(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it.each(['Home', 'End'])(
      '%s already at its boundary still announces the current sizes and emits nothing',
      (name) => {
        vi.useFakeTimers();
        try {
          mountLayout();
          key(name);
          act(() => { vi.advanceTimersByTime(2000); });
          const region = document.getElementById('d-resizable-announcements')!;
          expect(region.textContent).toBe('');
          const resizeEnds = events('resize-end').length;
          const panelResizes = events('panel-resize').length;

          key(name);
          act(() => { vi.advanceTimersByTime(100); });

          expect(region.textContent).not.toBe('');
          expect(events('resize-end')).toHaveLength(resizeEnds);
          expect(events('panel-resize')).toHaveLength(panelResizes);
        } finally {
          vi.useRealTimers();
        }
      },
    );

    it('handle reset by double-click with nothing to change emits no resize-end', () => {
      mountLayout();
      fireEvent.doubleClick(handles()[0]);
      expect(events('resize-end')).toHaveLength(0);
    });

    it('handle reset with the R key with nothing to change emits no resize-end', () => {
      mountLayout();
      key('R');
      expect(events('resize-end')).toHaveLength(0);
    });

    it('a key step that triggers auto-collapse reports sizes with the panel already collapsed', () => {
      mountLayout({ collapseRules: [{ panelId: 'a', priority: 1 }] });

      key('Home');

      const [handleId, sizes] = events('resize-end').at(-1) as [string, Record<string, number>];
      expect(handleId).toBe('a:b');
      expect(sizes.a).toBe(0);
      expect(sizes).toEqual(stateSizes());
      expect(events('panel-collapse').filter(([id, collapsed]) => id === 'a' && collapsed)).toHaveLength(1);
    });

    it('a one-argument listener still gets the handle id first', () => {
      const listener = vi.fn((handleId: string) => handleId);
      mountLayout({ onResizeEnd: listener });
      key('ArrowRight');
      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener.mock.calls[0][0]).toBe('a:b');
    });
  });
});
