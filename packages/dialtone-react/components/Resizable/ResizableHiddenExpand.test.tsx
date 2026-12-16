/**
 * Expanding a panel at a size while the container is hidden.
 *
 * Product rule: a requested size is kept until the container can be measured.
 * When the container measures again, the panel opens at that many pixels and
 * the other panels share the rest. The size is not turned into a weight that
 * the siblings' sizes dilute.
 */

import { act, render, type RenderResult } from '@testing-library/react';
import { createRef, useEffect, useEffectEvent } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';
import { useResizableContext } from './ResizableConstants';
import type { CollapseOptions } from './Composables/UseResizablePanelControls';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let width = 0;
let observerCallback: (entries: unknown[]) => void = () => {};

interface LayoutProps {
  bCollapsible?: boolean;
  bCollapsed?: boolean;
  showD?: boolean;
}

// Calls back when the group's container size turns positive, the way a watcher on it would. It is a passive
// effect so the group's ref is attached again (a layout effect would see it null), and it runs before the
// group's own passive effect that replays the waiting requests, as Vue's watcher does.
function ContainerProbe ({ onPositive }: { onPositive: () => void }) {
  const size = useResizableContext()?.containerSize ?? 0;
  const notify = useEffectEvent(onPositive);
  useEffect(() => {
    if (size > 0) notify();
  }, [size]);
  return null;
}

let resizable = createRef<DtResizableInstance>();
let onPanelResize = vi.fn();
let onContainerPositive: (() => void) | null = null;

function layout ({ bCollapsible = false, bCollapsed = false, showD = false }: LayoutProps) {
  return (
    <div>
      <DtResizable ref={resizable} onPanelResize={onPanelResize}>
        <DtResizablePanel id="a" initialSize="25p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" collapsible={bCollapsible} collapsed={bCollapsed} />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="25p" collapsible collapsed />
        {showD && <DtResizableHandle />}
        {showD && <DtResizablePanel id="d" initialSize="25p" collapsible collapsed />}
        {onContainerPositive && <ContainerProbe onPositive={onContainerPositive} />}
      </DtResizable>
    </div>
  );
}

let wrapper: RenderResult | undefined;
let currentProps: LayoutProps = {};

const api = () => resizable.current!;

function sizes () {
  return Object.fromEntries(api().state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function expand (id: string, options?: CollapseOptions) {
  act(() => api().collapsePanel(id, false, options));
}

function collapse (id: string) {
  act(() => api().collapsePanel(id, true));
}

// The container reports a new width the way a ResizeObserver does.
function measure (next: number) {
  width = next;
  act(() => observerCallback([{ contentRect: { width: next, height: 400 } }]));
}

describe('collapsePanel(id, false, { size }) while the container is hidden', () => {
  // An explicit remount at another width or with other props, for the paired visible and hidden cases.
  const remountAt = (initialWidth: number, props: LayoutProps = {}) => {
    wrapper?.unmount();
    width = initialWidth;
    currentProps = props;
    resizable = createRef<DtResizableInstance>();
    onPanelResize = vi.fn();
    onContainerPositive = null;
    wrapper = render(layout(props));
  };

  beforeEach(() => {
    // Installed here so the group's observer reports to this file's callback.
    globalThis.ResizeObserver = class {
      constructor (cb: (entries: unknown[]) => void) { observerCallback = cb; }
      observe () {}
      unobserve () {}
      disconnect () {}
    } as unknown as typeof ResizeObserver;
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return width; } });
    remountAt(0);
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    onContainerPositive = null;
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    } else {
      delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
    }
  });

  it('opens at the requested size once the container is measured', () => {
    remountAt(0);
    expand('c', { size: 300 });
    measure(1000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b).toBe(700);
    // The siblings keep their 25p : 50p proportion, not an equal split.
    expect(sizes().a).toBe(233);
    expect(sizes().b).toBe(467);
  });

  it('keeps the requested size through a hide and show', () => {
    remountAt(1000);
    measure(0);
    expand('c', { size: 300 });
    measure(1000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b).toBe(700);
  });

  it('keeps the requested size when the container comes back at another width', () => {
    remountAt(0);
    expand('c', { size: 300 });
    measure(2000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b).toBe(1700);
    expect(sizes().a).toBe(567);
    expect(sizes().b).toBe(1133);
  });

  it('expands a panel that was collapsed, then hidden, at the requested size', () => {
    remountAt(1000, { bCollapsible: true });
    collapse('b');
    measure(0);
    expand('b', { size: 300 });
    measure(1000);
    expect(sizes().b).toBe(300);
    expect(sizes().a + sizes().b + sizes().c).toBe(1000);
  });

  it('ends at 167/533/300 when two sizes are requested while hidden, as when visible', () => {
    // Visible reference: the later expansion rebalances the siblings.
    remountAt(1000, { bCollapsible: true, bCollapsed: true });
    expand('b', { size: 800 });
    expand('c', { size: 300 });
    expect(sizes()).toEqual({ a: 167, b: 533, c: 300 });
    remountAt(0, { bCollapsible: true, bCollapsed: true });
    expand('b', { size: 800 });
    expand('c', { size: 300 });
    measure(1000);
    const result = sizes();
    expect(Math.abs(result.a - 167)).toBeLessThanOrEqual(1);
    expect(Math.abs(result.b - 533)).toBeLessThanOrEqual(1);
    expect(result.c).toBe(300);
    expect(result.a + result.b + result.c).toBe(1000);
  });

  it('keeps a later resizePanel over the size requested while hidden', () => {
    remountAt(0);
    expand('c', { size: 300 });
    act(() => api().resizePanel('c', 400));
    measure(1000);
    expect(sizes().c).toBe(400);
    expect(sizes().a + sizes().b + sizes().c).toBe(1000);
  });

  it('replays a resize after the later expansion, trading with its neighbor as when visible', () => {
    const steps = () => {
      act(() => {
        api().collapsePanel('b', false, { size: 800 });
        api().collapsePanel('c', false, { size: 300 });
        api().resizePanel('b', 400);
      });
    };

    // The resize comes after c's expansion and trades with c, the next open panel.
    remountAt(1000, { bCollapsible: true, bCollapsed: true });
    steps();
    expect(sizes()).toEqual({ a: 167, b: 400, c: 433 });
    remountAt(0, { bCollapsible: true, bCollapsed: true });
    steps();
    measure(1000);
    expect(sizes()).toEqual({ a: 167, b: 400, c: 433 });
  });

  it('keeps a later collapse of c from restoring the older share of b, as when visible', () => {
    const steps = () => {
      act(() => {
        api().collapsePanel('b', false, { size: 800 });
        api().collapsePanel('c', false, { size: 300 });
        api().collapsePanel('c', true);
      });
    };

    // Visible reference: collapsing c clears the shares, so a and b stay proportional.
    remountAt(1000, { bCollapsible: true, bCollapsed: true });
    steps();
    const visible = sizes();
    expect(visible.c).toBe(0);
    expect(visible.a + visible.b).toBe(1000);
    expect(visible.b).toBeLessThan(800);
    remountAt(0, { bCollapsible: true, bCollapsed: true });
    steps();
    measure(1000);
    const hidden = sizes();
    expect(hidden.c).toBe(0);
    expect(hidden.a + hidden.b).toBe(1000);
    expect(Math.abs(hidden.a - visible.a)).toBeLessThanOrEqual(1);
    expect(Math.abs(hidden.b - visible.b)).toBeLessThanOrEqual(1);
  });

  it('drops a size requested while hidden when all panels are reset', () => {
    // a=25p, b=50p, c collapsed: the reset layout is a 333 / b 667.
    remountAt(1000, { bCollapsible: true });
    collapse('b');
    measure(0);
    expand('b', { size: 300 });
    act(() => { api().resetPanels(); });
    measure(1000);
    const result = sizes();
    expect(result.c).toBe(0);
    expect(Math.abs(result.b - 667)).toBeLessThanOrEqual(1);
    expect(result.a + result.b).toBe(1000);
  });

  it('keeps a size requested while hidden when a reset names a panel it does not change', () => {
    remountAt(0);
    expand('c', { size: 300 });
    // The pair needs two panels; with the second one missing the reset does nothing.
    act(() => { api().resetPanels('c', undefined, 'both'); });
    measure(1000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b + sizes().c).toBe(1000);
  });

  it('reopens c at its size before the collapse when it is expanded again while hidden', () => {
    const steps = () => {
      act(() => {
        api().collapsePanel('b', false, { size: 800 });
        api().collapsePanel('c', false, { size: 300 });
        api().collapsePanel('c', true);
        api().collapsePanel('c', false);
      });
    };

    remountAt(1000, { bCollapsible: true, bCollapsed: true });
    steps();
    expect(sizes()).toEqual({ a: 167, b: 533, c: 300 });
    remountAt(0, { bCollapsible: true, bCollapsed: true });
    steps();
    measure(1000);
    const result = sizes();
    expect(Math.abs(result.a - 167)).toBeLessThanOrEqual(1);
    expect(Math.abs(result.b - 533)).toBeLessThanOrEqual(1);
    expect(result.c).toBe(300);
  });

  it('applies a resize made the moment the container turns positive after the older requests', () => {
    const reported = () => {
      const last: Record<string, number> = {};
      onPanelResize.mock.calls.forEach(([id, size]) => { last[id] = size; });
      return last;
    };

    // Visible reference: c opens at 300, then a is resized to 200 and trades with b.
    remountAt(1000, { bCollapsible: true });
    expand('c', { size: 300 });
    act(() => api().resizePanel('a', 200));
    expect(sizes()).toEqual({ a: 200, b: 500, c: 300 });
    remountAt(0, { bCollapsible: true });
    expand('c', { size: 300 });
    // A probe inside the group resizes a as soon as the container size turns positive.
    onContainerPositive = () => api()?.resizePanel('a', 200);
    act(() => wrapper!.rerender(layout(currentProps)));
    measure(1000);
    const result = sizes();
    expect(Math.abs(result.a - 200)).toBeLessThanOrEqual(1);
    expect(Math.abs(result.b - 500)).toBeLessThanOrEqual(1);
    expect(result.c).toBe(300);
    // The sizes reported by panel-resize are the sizes the layout ends with.
    const last = reported();
    expect(Math.abs(last.a - result.a)).toBeLessThanOrEqual(1);
    expect(Math.abs(last.b - result.b)).toBeLessThanOrEqual(1);
  });

  it('reports panel-resize for a resize made while hidden when the container is measured', () => {
    remountAt(0);
    act(() => api().resizePanel('a', 200));
    expect(onPanelResize).not.toHaveBeenCalled();
    measure(1000);
    expect(sizes().a).toBe(200);
    const events = onPanelResize.mock.calls;
    expect(events.filter(([id]) => id === 'a').map(([, size]) => size)).toEqual([200]);
  });

  it('reopens a panel collapsed and expanded again while hidden at the size it has when visible', () => {
    const steps = () => {
      act(() => {
        api().collapsePanel('b', true);
        api().collapsePanel('b', false);
      });
    };

    remountAt(1000, { bCollapsible: true });
    steps();
    expect(sizes()).toEqual({ a: 333, b: 667, c: 0 });
    remountAt(0, { bCollapsible: true });
    steps();
    measure(1000);
    const result = sizes();
    expect(Math.abs(result.a - 333)).toBeLessThanOrEqual(1);
    expect(Math.abs(result.b - 667)).toBeLessThanOrEqual(1);
    expect(result.c).toBe(0);
  });

  it('expands a panel that mounted after an earlier hidden request at its size', () => {
    const lateSteps = () => {
      act(() => wrapper!.rerender(layout({ ...currentProps, showD: true })));
      act(() => api().collapsePanel('d', false, { size: 300 }));
    };

    remountAt(1000);
    act(() => api().resizePanel('a', 200));
    lateSteps();
    const visible = sizes();
    expect(visible.d).toBe(300);
    remountAt(0);
    act(() => api().resizePanel('a', 200));
    lateSteps();
    measure(1000);
    const hidden = sizes();
    expect(hidden.d).toBe(300);
    ['a', 'b', 'c'].forEach(id => expect(Math.abs(hidden[id] - visible[id])).toBeLessThanOrEqual(1));
  });
});
