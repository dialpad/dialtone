/**
 * Restoring a saved layout with the same storage key.
 *
 * Product rule: if the saved pixel sizes fit the current container and
 * limits, the panels come back exactly as they were (within 1 px). If the
 * container changed, panels scale the way the layout already scales when a
 * container resizes.
 */

import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
let containerWidth = 1000;

const KEY = 'restore-test';

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();

function layout (showC: boolean) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} storageKey={KEY}>
        <DtResizablePanel id="a" initialSize="25p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" />
        {showC && <DtResizableHandle />}
        {showC && <DtResizablePanel id="c" initialSize="25p" />}
      </DtResizable>
    </div>
  );
}

function loneLayout () {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} storageKey={KEY}>
        <DtResizablePanel id="a" initialSize="25p" />
      </DtResizable>
    </div>
  );
}

function pairLayout (withMenu: boolean) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} storageKey={`${KEY}-pair`}>
        {withMenu && <DtResizablePanel id="menu" initialSize="20p" userMinSize="5p" />}
        {withMenu && <DtResizableHandle />}
        <DtResizablePanel id="conv" initialSize="70p" />
        <DtResizableHandle />
        <DtResizablePanel id="side" initialSize="30p" />
      </DtResizable>
    </div>
  );
}

function collapsibleLayout () {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} storageKey={`${KEY}-collapsible`}>
        <DtResizablePanel id="a" initialSize="75p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="25p" collapsible />
      </DtResizable>
    </div>
  );
}

function mountLayout ({ lateC = false }: { lateC?: boolean } = {}) {
  resizable = createRef<DtResizableInstance>();
  wrapper = render(layout(!lateC));
  return wrapper;
}

// The element already holds the current ref (the layout functions read it), so it is not replaced here.
function mountElement (element: React.ReactElement) {
  wrapper = render(element);
}

function sizes () {
  const state = resizable.current!.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function api () {
  return resizable.current!;
}

function expectWithin (actual: Record<string, number>, expected: Record<string, number>, tolerance = 1) {
  for (const id of Object.keys(expected)) {
    expect(Math.abs(actual[id] - expected[id]), `${id}: got ${actual[id]}, expected ${expected[id]}`)
      .toBeLessThanOrEqual(tolerance);
  }
}

function firstHandle () {
  const handle = wrapper!.container.querySelectorAll<HTMLElement>('[data-qa="dt-resizable-handle"]')[0];
  act(() => handle.focus());
  return handle;
}

describe('Restoring a saved layout', () => {
  beforeEach(() => {
    containerWidth = 1000;
    localStorage.clear();
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return containerWidth; } });
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    localStorage.clear();
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('brings back a size the app set with resizePanel (a = 300), and the other panels as they were', () => {
    mountLayout();
    act(() => api().resizePanel('a', 300));
    const live = sizes();
    expect(live.a).toBe(300);
    wrapper!.unmount();

    mountLayout();
    expectWithin(sizes(), live);
  });

  it('brings back sizes after the app set two panels with resizePanel', () => {
    mountLayout();
    act(() => api().resizePanel('a', 200));
    act(() => api().resizePanel('b', 600));
    const live = sizes();
    expect(live).toEqual({ a: 200, b: 600, c: 200 });
    wrapper!.unmount();

    mountLayout();
    expectWithin(sizes(), live);
  });

  it('brings back sizes after the app sets one panel and the user steps a handle with the keyboard', () => {
    mountLayout();
    act(() => api().resizePanel('c', 400));
    const handle = firstHandle();
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    const live = sizes();
    wrapper!.unmount();

    mountLayout();
    expectWithin(sizes(), live);
  });

  it('scales a restored layout when the container is narrower than at save time (a 30% share stays 30%)', () => {
    mountLayout();
    act(() => api().resizePanel('a', 300));
    // a trades with b only (450 after the 50 it gave), so c keeps its 250.
    expect(sizes()).toEqual({ a: 300, b: 450, c: 250 });
    wrapper!.unmount();

    // Same storage key, remounted at 800. A live resize of this layout to 800
    // gives a = 30% of 800 = 240 and b = 45% = 360; c keeps what is left, 200.
    containerWidth = 800;
    mountLayout();
    expectWithin(sizes(), { a: 240, b: 360, c: 200 }, 2);
  });

  it('keeps the size the app set (a = 300) when panel c mounts after the layout was restored', () => {
    mountLayout();
    act(() => api().resizePanel('a', 300));
    wrapper!.unmount();

    mountLayout({ lateC: true });
    expect(sizes()).toEqual({ a: 300, b: 700 });
    wrapper!.rerender(layout(true));
    // a keeps its 300 and b the 450 it got when a traded with it; c, which nobody sized, takes the other 250.
    expectWithin(sizes(), { a: 300, b: 450, c: 250 });
  });

  it('fills the group when a saved panel is not shown at load', () => {
    mountLayout();
    const handle = firstHandle();
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    const saved = sizes();
    wrapper!.unmount();

    // c is saved but not rendered: a keeps its size and the last panel, b, takes the rest.
    mountLayout({ lateC: true });
    const restored = sizes();
    expectWithin(restored, { a: saved.a });
    expect(restored.a + restored.b).toBe(1000);
  });

  it('fills the group with a lone panel that has a saved share, and keeps the saved share', () => {
    mountLayout();
    act(() => api().resizePanel('a', 300));
    wrapper!.unmount();
    const savedShare = () => JSON.parse(localStorage.getItem(KEY)!).find((p: { id: string }) => p.id === 'a')
      .manualTargetRatio;
    expect(savedShare()).toBeCloseTo(0.3);

    // Only a is shown: it fills the group, and its 30% share stays saved for the full layout.
    mountElement(loneLayout());
    expect(sizes()).toEqual({ a: 1000 });
    wrapper!.unmount();
    expect(savedShare()).toBeCloseTo(0.3);

    mountLayout();
    expectWithin(sizes(), { a: 300 });
  });

  it('reopens a collapsed panel at its last share after a reload, the same as without a reload', () => {
    mountElement(collapsibleLayout());
    act(() => api().resizePanel('c', 400));
    act(() => api().collapsePanel('c', true));
    act(() => api().collapsePanel('c', false));
    const withoutReload = sizes().c;
    expect(withoutReload).toBe(400);

    act(() => api().collapsePanel('c', true));
    wrapper!.unmount();

    mountElement(collapsibleLayout());
    expect(sizes().c).toBe(0);
    act(() => api().collapsePanel('c', false));

    expect(sizes().c).toBe(withoutReload);
  });

  describe('saved shares and the panels that are shown', () => {
    function mountPair ({ withMenu = false }: { withMenu?: boolean } = {}) {
      mountElement(pairLayout(withMenu));
    }

    function saveConvAndSideAfterThreeSteps () {
      mountPair();
      const handle = firstHandle();
      for (let i = 0; i < 3; i++) {
        fireEvent.keyDown(handle, { key: 'ArrowLeft' });
      }
      const saved = sizes();
      wrapper!.unmount();
      return saved;
    }

    it('restores saved sizes when the shown panels are the saved ones', () => {
      const saved = saveConvAndSideAfterThreeSteps();
      expect(saved).toEqual({ conv: 676, side: 324 });

      mountPair();
      expectWithin(sizes(), { conv: 676, side: 324 });
    });

    it('fits the group when a panel that was not saved is shown first (menu 50 + 676 + 324 would be 1050)', () => {
      const saved = saveConvAndSideAfterThreeSteps();
      expect(saved).toEqual({ conv: 676, side: 324 });

      mountPair({ withMenu: true });
      const restored = sizes();
      // The menu has no saved entry, so it opens at its initial size (20% = 200) and the two
      // saved panels give up the room in their saved proportion: 676 : 324 over the other 800 px.
      expectWithin(restored, { menu: 200, conv: 541, side: 259 }, 2);
      expect(restored.menu + restored.conv + restored.side).toBe(1000);
    });

    it('fits the group after a reload when two saved shares add up to more than the group', () => {
      // resizePanel now trades within the pair, so it can no longer save two 0.6 shares in a
      // two-panel group. The overflowing layout is stored directly, as an older version or
      // another tab could have left it.
      localStorage.setItem(`${KEY}-pair`, JSON.stringify([
        { id: 'conv', pixelSize: 600, manualTargetRatio: 0.6 },
        { id: 'side', pixelSize: 600, manualTargetRatio: 0.6 },
      ]));
      const saved = JSON.parse(localStorage.getItem(`${KEY}-pair`)!);
      expect(saved.map((p: { manualTargetRatio: number }) => p.manualTargetRatio)).toEqual([0.6, 0.6]);

      mountPair();
      const restored = sizes();
      expect(restored.conv + restored.side).toBe(1000);
      expectWithin(restored, { conv: 500, side: 500 });
    });
  });
});
