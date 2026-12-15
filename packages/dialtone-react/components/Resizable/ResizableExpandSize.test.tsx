/**
 * collapsePanel(id, false, { size }) expands a panel at a pixel size.
 *
 * Product rule: the panel opens at `size`, clamped to its limits the way
 * resizePanel clamps; the other panels share the rest by the engine's normal
 * rule. Without `size`, expanding is unchanged (pre-collapse size, or the
 * initial size for a panel that started collapsed). `size` on a collapse is
 * ignored. resizePanel on a collapsed panel does nothing and warns in
 * development.
 */

import { act, render, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';
import type { CollapseOptions } from './Composables/UseResizablePanelControls';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();

function mountLayout ({ startCollapsed = false }: { startCollapsed?: boolean } = {}) {
  resizable = createRef<DtResizableInstance>();
  wrapper = render(
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="a" initialSize="25p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" />
        <DtResizableHandle />
        <DtResizablePanel
          id="c"
          initialSize="25p"
          userMinSize="10p"
          userMaxSize="40p"
          collapsible
          collapsed={startCollapsed}
        />
      </DtResizable>
    </div>,
  );
}

const api = () => resizable.current!;

function sizes () {
  return Object.fromEntries(api().state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function expand (options?: CollapseOptions) {
  act(() => api().collapsePanel('c', false, options));
}

function collapse (options?: CollapseOptions) {
  act(() => api().collapsePanel('c', true, options));
}

describe('collapsePanel(id, false, { size })', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return 1000; } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    wrapper?.unmount();
    wrapper = undefined;
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('expands c at 300 and a and b share the other 700 in the ratio they had while c was closed', () => {
    mountLayout();
    collapse();
    const closed = sizes();
    expect(closed.c).toBe(0);

    expand({ size: 300 });
    const open = sizes();
    expect(open.c).toBe(300);
    expect(open.a + open.b).toBe(700);
    expect(Math.abs(open.a / open.b - closed.a / closed.b)).toBeLessThan(0.02);
  });

  it('keeps the total at the container when a sibling was resized while c was closed (a 800 first)', () => {
    mountLayout();
    collapse();
    act(() => api().resizePanel('a', 800));

    expand({ size: 300 });

    const open = sizes();
    expect(open.c).toBe(300);
    expect(open.a + open.b).toBe(700);
  });

  it('keeps the total at the container when both siblings hold a 0.4 and 0.6 share', () => {
    mountLayout();
    collapse();
    act(() => {
      api().resizePanel('a', 400);
      api().resizePanel('b', 600);
    });

    expand({ size: 300 });

    const open = sizes();
    expect(open.c).toBe(300);
    expect(open.a + open.b).toBe(700);
  });

  it('clamps a size above the panel maximum (40p = 400)', () => {
    mountLayout();
    collapse();
    expand({ size: 900 });
    expect(sizes().c).toBe(400);
  });

  it('clamps a size below the panel minimum (10p = 100)', () => {
    mountLayout();
    collapse();
    expand({ size: 20 });
    expect(sizes().c).toBe(100);
  });

  it('opens a panel that started collapsed at the given size', () => {
    mountLayout({ startCollapsed: true });
    expect(sizes().c).toBe(0);
    expand({ size: 350 });
    expect(sizes().c).toBe(350);
  });

  it('without a size, expands to the size it had before the collapse (unchanged)', () => {
    mountLayout();
    const before = sizes();
    collapse();
    expand();
    expect(sizes()).toEqual(before);
  });

  it('without a size, a panel that started collapsed opens at its initial size (unchanged)', () => {
    mountLayout({ startCollapsed: true });
    expand();
    expect(sizes().c).toBe(250);
  });

  it('ignores size when collapsing', () => {
    mountLayout();
    const before = sizes();
    collapse({ size: 500 });
    expect(sizes().c).toBe(0);
    expand();
    expect(sizes()).toEqual(before);
  });

  describe('resizePanel on a collapsed panel', () => {
    it('does nothing and warns in development, pointing to collapsePanel with a size', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountLayout();
      collapse();
      act(() => api().resizePanel('c', 300));
      expect(sizes().c).toBe(0);
      expect(warn).toHaveBeenCalledTimes(1);
      const message = warn.mock.calls[0][0];
      expect(message).toContain('collapsePanel');
      expect(message).toContain('size');
    });

    it('does not warn when the size is 0 (closing a panel does this), and warns once per panel', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountLayout();
      collapse();
      act(() => api().resizePanel('c', 0));
      expect(warn).not.toHaveBeenCalled();

      act(() => {
        api().resizePanel('c', 300);
        api().resizePanel('c', 320);
      });
      expect(warn).toHaveBeenCalledTimes(1);
    });

    it('does not warn for an open panel', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountLayout();
      act(() => api().resizePanel('c', 300));
      expect(warn).not.toHaveBeenCalled();
    });
  });
});
