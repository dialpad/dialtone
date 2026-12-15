/**
 * Events after a handle reset or a gesture that triggers auto-collapse.
 *
 * Product rule: panel-resize fires once per panel whose size really changed, with
 * the size the layout keeps after the reset. resize-end sizes show the final
 * layout, including every auto-collapse the gesture caused.
 */

import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { createRef, type Ref } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';
import type { CollapseRule } from './ResizableConstants';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let containerWidth = 1000;

interface LayoutProps {
  resizable: Ref<DtResizableInstance>;
  onPanelResize: (...args: unknown[]) => void;
  onPanelCollapse: (...args: unknown[]) => void;
  onResizeEnd: (...args: unknown[]) => void;
}

function Thirds ({ resizable, ...listeners }: LayoutProps) {
  return (
    <div style={{ width: '900px', height: '400px' }}>
      <DtResizable ref={resizable} {...listeners}>
        <DtResizablePanel id="a" initialSize="300" userMinSize="2p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="300" userMinSize="2p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="300" userMinSize="2p" collapsible />
      </DtResizable>
    </div>
  );
}

const INITIAL_RULES: CollapseRule[] = [
  { panelId: 'a', priority: 1, minSizeBeforeCollapse: '15p' },
  { panelId: 'b', priority: 2, minSizeBeforeCollapse: '15p' },
];

function TwoRules ({ resizable, rules = INITIAL_RULES, ...listeners }: LayoutProps & { rules?: CollapseRule[] }) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} collapseRules={rules} {...listeners}>
        <DtResizablePanel id="a" initialSize="20p" userMinSize="5p" collapsible />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="20p" userMinSize="5p" collapsible />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="60p" userMinSize="5p" />
      </DtResizable>
    </div>
  );
}

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();
let onPanelResize = vi.fn();
let onPanelCollapse = vi.fn();
let onResizeEnd = vi.fn();

function mountLayout<P extends object> (Component: (props: LayoutProps & P) => React.ReactElement, width: number) {
  containerWidth = width;
  resizable = createRef<DtResizableInstance>();
  onPanelResize = vi.fn();
  onPanelCollapse = vi.fn();
  onResizeEnd = vi.fn();
  const element = (extra?: P) => (
    <Component
      {...(extra as P)}
      resizable={resizable}
      onPanelResize={onPanelResize}
      onPanelCollapse={onPanelCollapse}
      onResizeEnd={onResizeEnd}
    />
  );
  wrapper = render(element());
  const rect = { left: 0, top: 0, right: width, bottom: 400, width, height: 400, x: 0, y: 0 } as DOMRect;
  (wrapper.container.querySelector('.d-resizable') as HTMLElement).getBoundingClientRect = () => rect;
  return (extra: P) => wrapper!.rerender(element(extra));
}

const events = (name: 'panel-resize' | 'panel-collapse' | 'resize-end') => {
  const fn = { 'panel-resize': onPanelResize, 'panel-collapse': onPanelCollapse, 'resize-end': onResizeEnd }[name];
  return fn.mock.calls;
};

function stateSizes () {
  return Object.fromEntries(resizable.current!.state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

const handles = () => wrapper!.container.querySelectorAll<HTMLElement>('.d-resizable-handle');

function drag (from: number, to: number, index: number) {
  const handle = handles()[index];
  act(() => {
    handle.dispatchEvent(new MouseEvent('pointerdown', { clientX: from, clientY: 200, bubbles: true, cancelable: true }));
  });
  act(() => {
    document.dispatchEvent(new MouseEvent('pointermove', { buttons: 1, clientX: to, clientY: 200, bubbles: true }));
    document.dispatchEvent(new MouseEvent('pointerup', { clientX: to, clientY: 200, bubbles: true }));
  });
}

describe('Resizable events after a reset', () => {
  beforeEach(() => {
    containerWidth = 1000;
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return containerWidth; } });
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('a reset of all panels reports each changed panel once, with the size the layout keeps', () => {
    mountLayout(Thirds, 900);
    drag(300, 500, 0);
    drag(600, 700, 1);
    expect(stateSizes()).toEqual({ a: 500, b: 200, c: 200 });
    const before = events('panel-resize').length;

    act(() => { resizable.current!.resetPanels(undefined, undefined, 'all'); });

    const fired = events('panel-resize').slice(before);
    expect(stateSizes()).toEqual({ a: 300, b: 300, c: 300 });
    expect(fired).toEqual([['a', 300, 'reset'], ['b', 300, 'reset'], ['c', 300, 'reset']]);
  });

  it('a reset of one pair reports every panel the layout moved, with its final size', () => {
    mountLayout(Thirds, 900);
    drag(300, 500, 0);
    drag(600, 700, 1);
    const sizesBefore = stateSizes();
    const before = events('panel-resize').length;

    fireEvent.doubleClick(handles()[0]);

    const fired = events('panel-resize').slice(before);
    const sizesAfter = stateSizes();
    const changed = Object.keys(sizesAfter).filter(id => sizesAfter[id] !== sizesBefore[id]);
    expect(fired.map(e => e[0]).sort()).toEqual(changed.sort());
    expect(fired.every(([id, px, source]) => px === sizesAfter[id] && source === 'reset')).toBe(true);
  });

  it('a reset of all panels re-opens a collapsed panel without a panel-collapse event', () => {
    mountLayout(Thirds, 900);
    act(() => resizable.current!.collapsePanel('c', true));
    const collapseEvents = events('panel-collapse').length;
    const resizeEvents = events('panel-resize').length;

    act(() => { resizable.current!.resetPanels(undefined, undefined, 'all'); });

    expect(resizable.current!.state.panels.find(p => p.id === 'c')!.collapsed).toBe(false);
    expect(events('panel-collapse')).toHaveLength(collapseEvents);
    expect(events('panel-resize').slice(resizeEvents).map(e => e[0])).toContain('c');
  });
});

describe('Resizable resize-end with two auto-collapse candidates', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return 1000; } });
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('reports the sizes after every panel that collapses, not only the first', () => {
    const update = mountLayout(TwoRules, 1000);
    expect(stateSizes()).toEqual({ a: 200, b: 200, c: 600 });
    // Both panels are now candidates; the next gesture ends with the two of them eligible.
    update({
      rules: [
        { panelId: 'a', priority: 1, minSizeBeforeCollapse: '25p' },
        { panelId: 'b', priority: 2, minSizeBeforeCollapse: '26.5p' },
      ],
    });

    drag(400, 410, 1);

    const [, sizes] = events('resize-end').at(-1)!;
    expect(sizes).toEqual(stateSizes());
  });
});
