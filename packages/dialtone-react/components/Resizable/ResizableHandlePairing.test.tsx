/**
 * Automatic handle pairing (no beforePanelId / afterPanelId).
 *
 * Product rule: a handle resizes the two panels on either side of it in the
 * DOM, now. That holds when panels sit in wrappers or hold nested groups, and
 * after panels and handles mount or unmount later (conditional rendering).
 */

import { act, render, type RenderResult } from '@testing-library/react';
import { createRef, type Ref } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

interface LayoutProps {
  resizable: Ref<DtResizableInstance>;
}

function FlatPanels ({ resizable }: LayoutProps) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="p1" initialSize="33p" userMinSize="5p" />
        <DtResizableHandle />
        <DtResizablePanel id="p2" initialSize="33p" userMinSize="5p" />
        <DtResizableHandle />
        <DtResizablePanel id="p3" initialSize="33p" userMinSize="5p" />
      </DtResizable>
    </div>
  );
}

// Beacon's shape: dev | content (holding a group with two handles) | side
function NestedGroup ({ resizable }: LayoutProps) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="dev" initialSize="20p" userMinSize="5p" />
        <DtResizableHandle />
        <DtResizablePanel id="content" initialSize="50p" userMinSize="5p">
          <DtResizable>
            <DtResizablePanel id="n1" initialSize="33p" userMinSize="5p" />
            <DtResizableHandle />
            <DtResizablePanel id="n2" initialSize="33p" userMinSize="5p" />
            <DtResizableHandle />
            <DtResizablePanel id="n3" initialSize="33p" userMinSize="5p" />
          </DtResizable>
        </DtResizablePanel>
        <DtResizableHandle />
        <DtResizablePanel id="side" initialSize="30p" userMinSize="5p" />
      </DtResizable>
    </div>
  );
}

// A wrapped panel and a wrapped handle (for example a tooltip anchor around a handle).
function Wrapped ({ resizable }: LayoutProps) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="a" initialSize="33p" userMinSize="5p" />
        <DtResizableHandle />
        <div className="wrap"><DtResizablePanel id="b" initialSize="33p" userMinSize="5p" /></div>
        <span className="anchor"><DtResizableHandle /></span>
        <DtResizablePanel id="c" initialSize="33p" userMinSize="5p" />
      </DtResizable>
    </div>
  );
}

// A panel whose own content carries a data-panel-id that is not a panel.
function StrayPanelId ({ resizable }: LayoutProps) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="p1" initialSize="50p" userMinSize="5p">
          <div data-panel-id="content" />
        </DtResizablePanel>
        <DtResizableHandle />
        <DtResizablePanel id="p2" initialSize="50p" userMinSize="5p" />
      </DtResizable>
    </div>
  );
}

// The Feed pattern: conversation | handle (conditional) | sidebar (conditional) | handle (conditional) | right menu
// (conditional)
function LateMount ({ resizable, side = false, menu = false }: LayoutProps & { side?: boolean; menu?: boolean }) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id="conv" initialSize="100p" userMinSize="5p" />
        {side && <DtResizableHandle />}
        {side && <DtResizablePanel id="side" initialSize="30p" userMinSize="5p" />}
        {menu && <DtResizableHandle />}
        {menu && <DtResizablePanel id="menu" initialSize="20p" userMinSize="5p" />}
      </DtResizable>
    </div>
  );
}

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();

function mountLayout (ui: (ref: Ref<DtResizableInstance>) => React.ReactElement) {
  resizable = createRef<DtResizableInstance>();
  wrapper = render(ui(resizable));
  return (next: (ref: Ref<DtResizableInstance>) => React.ReactElement) => wrapper!.rerender(next(resizable));
}

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return 1000; } });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
  document.getElementById('d-resizable-announcements')?.remove();
});

function sizes () {
  return Object.fromEntries(resizable.current!.state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function domPanelIds () {
  return [...wrapper!.container.querySelectorAll<HTMLElement>('[data-panel-id]')].map(el => el.dataset.panelId);
}

/** The handle ids the DOM shows, in DOM order. */
function domHandleIds () {
  return [...wrapper!.container.querySelectorAll<HTMLElement>('.d-resizable-handle')].map(el => el.dataset.handleId);
}

const domHandles = () => [...wrapper!.container.querySelectorAll<HTMLElement>('.d-resizable-handle')];

/** Drag a handle by `delta` px along the row, like a pointer would. */
function dragHandle (
  handleEl: HTMLElement,
  panelsBefore: Record<string, number>,
  beforeIndex: number,
  delta: number,
) {
  const group = wrapper!.container.querySelector('.d-resizable') as HTMLElement;
  const rect = { left: 0, top: 0, right: 1000, bottom: 400, width: 1000, height: 400, x: 0, y: 0 } as DOMRect;
  group.getBoundingClientRect = () => rect;
  // Handle position = sum of the panels before it.
  const ids = domPanelIds() as string[];
  const x = ids.slice(0, beforeIndex + 1).reduce((sum, id) => sum + panelsBefore[id], 0);
  act(() => {
    handleEl.dispatchEvent(new MouseEvent('pointerdown', { clientX: x, clientY: 200, bubbles: true, cancelable: true }));
  });
  act(() => {
    document.dispatchEvent(new MouseEvent('pointermove', { buttons: 1, clientX: x + delta, clientY: 200, bubbles: true }));
    document.dispatchEvent(new MouseEvent('pointerup', { clientX: x + delta, clientY: 200, bubbles: true }));
  });
}

/**
 * Every handle, in DOM order, must carry the id of the panels on either side
 * of it in the DOM, and a 20 px drag on it must move only those two panels.
 */
function expectEveryHandleResizesItsNeighbors ({ drag = true } = {}) {
  const panelIds = domPanelIds() as string[];
  const handleCount = domHandles().length;
  expect(handleCount).toBe(panelIds.length - 1);

  for (let i = 0; i < handleCount; i++) {
    const handle = domHandles()[i];
    expect(handle.dataset.handleId).toBe(`${panelIds[i]}:${panelIds[i + 1]}`);
    if (!drag) continue;
    const before = sizes();
    // Move toward the larger neighbor's side so neither panel hits its minimum.
    const delta = before[panelIds[i + 1]] > before[panelIds[i]] ? 20 : -20;
    dragHandle(handle, before, i, delta);
    const expected = { ...before };
    expected[panelIds[i]] = before[panelIds[i]] + delta;
    expected[panelIds[i + 1]] = before[panelIds[i + 1]] - delta;
    expect(sizes()).toEqual(expected);
  }
}

describe('Automatic handle pairing', () => {
  describe('with always-mounted panels', () => {
    it('3 flat panels: every handle resizes the panels on either side', () => {
      mountLayout(ref => <FlatPanels resizable={ref} />);
      expectEveryHandleResizesItsNeighbors();
    });

    it('pairs a handle beside a wrapped panel and a wrapped handle', () => {
      mountLayout(ref => <Wrapped resizable={ref} />);
      expectEveryHandleResizesItsNeighbors();
    });

    it('ignores a data-panel-id inside a panel that is not a panel', () => {
      mountLayout(ref => <StrayPanelId resizable={ref} />);

      expect(domHandleIds()).toEqual(['p1:p2']);
    });

    it('pairs the root handles of a group whose panel holds a nested group', () => {
      mountLayout(ref => <NestedGroup resizable={ref} />);

      const handlesOf = (group: Element | null) => domHandles()
        .filter(el => el.closest('.d-resizable') === group)
        .map(el => el.dataset.handleId);
      const rootGroup = wrapper!.container.querySelector('.d-resizable');
      const nestedGroup = rootGroup!.querySelector('.d-resizable-panel .d-resizable');

      expect(handlesOf(rootGroup)).toEqual(['dev:content', 'content:side']);
      expect(handlesOf(nestedGroup)).toEqual(['n1:n2', 'n2:n3']);
    });
  });

  describe('with a panel and handle that mount later (v-if)', () => {
    it('pairs the new handle with its neighbors when the sidebar mounts and unmounts', () => {
      const update = mountLayout(ref => <LateMount resizable={ref} />);
      expect(domHandleIds()).toEqual([]);

      update(ref => <LateMount resizable={ref} side />);
      expect(domPanelIds()).toEqual(['conv', 'side']);
      expectEveryHandleResizesItsNeighbors();

      update(ref => <LateMount resizable={ref} />);
      expect(domHandleIds()).toEqual([]);
    });

    it('keeps every handle paired when the right menu mounts after the sidebar', () => {
      const update = mountLayout(ref => <LateMount resizable={ref} />);
      update(ref => <LateMount resizable={ref} side />);
      update(ref => <LateMount resizable={ref} side menu />);
      expect(domPanelIds()).toEqual(['conv', 'side', 'menu']);
      expectEveryHandleResizesItsNeighbors();
    });

    it('repairs the menu handle when the sidebar mounts after it (new panel lands in the middle)', () => {
      const update = mountLayout(ref => <LateMount resizable={ref} />);
      update(ref => <LateMount resizable={ref} menu />);
      expect(domPanelIds()).toEqual(['conv', 'menu']);
      expectEveryHandleResizesItsNeighbors({ drag: false });

      update(ref => <LateMount resizable={ref} side menu />);
      expect(domPanelIds()).toEqual(['conv', 'side', 'menu']);
      expectEveryHandleResizesItsNeighbors();
    });

    it('repairs the menu handle when the sidebar unmounts and leaves conv | menu', () => {
      const update = mountLayout(ref => <LateMount resizable={ref} />);
      update(ref => <LateMount resizable={ref} side menu />);
      expect(domPanelIds()).toEqual(['conv', 'side', 'menu']);

      update(ref => <LateMount resizable={ref} menu />);
      expect(domPanelIds()).toEqual(['conv', 'menu']);
      expectEveryHandleResizesItsNeighbors();
    });
  });
});
