/**
 * resizePanel trades space only with the neighbor across the panel's handle,
 * as a drag on that handle would, so panels the call did not involve keep
 * their size.
 */

import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { createRef, type ReactNode } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';

const CONTAINER = 1000;

let wrapper: RenderResult | undefined;
let group = createRef<DtResizableInstance>();

function mountGroup (children: ReactNode) {
  group = createRef<DtResizableInstance>();
  wrapper = render(
    <div>
      <DtResizable ref={group}>{children}</DtResizable>
    </div>,
  );
  return group.current!;
}

function sizes () {
  const { panels } = group.current!.state;
  return Object.fromEntries(panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function pressArrow (handle: HTMLElement, key: string, times: number) {
  for (let i = 0; i < times; i++) {
    fireEvent.keyDown(handle, { key });
  }
}

const threePanels = () => (
  <>
    <DtResizablePanel id="a" initialSize="20p" />
    <DtResizableHandle />
    <DtResizablePanel id="b" initialSize="50p" />
    <DtResizableHandle />
    <DtResizablePanel id="c" initialSize="30p" />
  </>
);

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get () { return CONTAINER; },
  });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  // jsdom defines clientWidth on Element.prototype, so removing the override restores it.
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
  document.getElementById('d-resizable-announcements')?.remove();
});

describe('resizePanel takes space only from the neighbor across the handle', () => {
  it('gives space freed by a hand-sized side panel back to the content area, not to a closed panel', () => {
    // A dev tools panel (closed at 0), a content area and a side panel, as in an app shell.
    const resizable = mountGroup(
      <>
        <DtResizablePanel id="dev" initialSize="0" userMinSize="0" userMaxSize="80p" />
        <DtResizableHandle disabled />
        <DtResizablePanel id="content" initialSize="100p" userMinSize="50p" userMaxSize="100p" />
        <DtResizableHandle />
        <DtResizablePanel id="side" initialSize="0" userMinSize="0" userMaxSize="50p" />
      </>,
    );
    act(() => resizable.resizePanel('side', 400));
    expect(sizes()).toEqual({ dev: 0, content: 600, side: 400 });

    // Resize by hand toward the 500 max, so the content area holds a hand-set size too.
    const handle = wrapper!.container.querySelectorAll<HTMLElement>('.d-resizable-handle')[1];
    act(() => handle.focus());
    pressArrow(handle, 'ArrowLeft', 12);
    expect(sizes()).toEqual({ dev: 0, content: 504, side: 496 });

    act(() => resizable.resizePanel('side', 400));
    expect(sizes()).toEqual({ dev: 0, content: 600, side: 400 });

    // Later arrow presses on the same handle keep trading with the content area only.
    pressArrow(handle, 'ArrowLeft', 10);
    expect(sizes()).toEqual({ dev: 0, content: 520, side: 480 });
  });

  it('takes space for the last panel from the panel before it', () => {
    const resizable = mountGroup(threePanels());
    act(() => resizable.resizePanel('c', 400));
    expect(sizes()).toEqual({ a: 200, b: 400, c: 400 });
  });

  it('takes space for the first panel from the panel after it', () => {
    const resizable = mountGroup(threePanels());
    act(() => resizable.resizePanel('a', 300));
    expect(sizes()).toEqual({ a: 300, b: 400, c: 300 });
  });

  it('takes space for a middle panel from the panel after it', () => {
    const resizable = mountGroup(threePanels());
    act(() => resizable.resizePanel('b', 600));
    expect(sizes()).toEqual({ a: 200, b: 600, c: 200 });
  });

  it('stops where the neighbor reaches a limit instead of leaving a gap or moving another panel', () => {
    const resizable = mountGroup(
      <>
        <DtResizablePanel id="a" initialSize="20p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" userMinSize="45p" userMaxSize="55p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="30p" />
      </>,
    );
    act(() => resizable.resizePanel('c', 500));
    expect(sizes()).toEqual({ a: 200, b: 450, c: 350 });

    act(() => resizable.resizePanel('c', 100));
    expect(sizes()).toEqual({ a: 200, b: 550, c: 250 });
  });

  it('trades with the panel before a middle panel when the panel after it cannot move', () => {
    const resizable = mountGroup(
      <>
        <DtResizablePanel id="a" initialSize="30p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="40p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="30p" userMinSize="30p" />
      </>,
    );
    act(() => resizable.resizePanel('b', 600));
    expect(sizes()).toEqual({ a: 100, b: 600, c: 300 });
  });

  it('changes nothing when the move would push the neighbor past a limit, so no gap opens', () => {
    // Both panels hit their max, so the layout already stretches b past its max to fill the group.
    const resizable = mountGroup(
      <>
        <DtResizablePanel id="a" initialSize="30p" userMaxSize="30p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" userMaxSize="50p" />
      </>,
    );
    const before = sizes();
    act(() => resizable.resizePanel('b', 450));
    expect(sizes()).toEqual(before);
    act(() => resizable.resizePanel('a', 200));
    expect(sizes()).toEqual(before);
  });

  it('passes over a collapsed neighbor and leaves the panels beyond it alone', () => {
    const resizable = mountGroup(
      <>
        <DtResizablePanel id="z" initialSize="20p" />
        <DtResizableHandle />
        <DtResizablePanel id="a" initialSize="30p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="20p" collapsible />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="30p" />
      </>,
    );
    act(() => resizable.collapsePanel('b', true));
    const before = sizes();
    expect(before.b).toBe(0);

    act(() => resizable.resizePanel('c', before.c - 75));
    expect(sizes()).toEqual({ z: before.z, a: before.a + 75, b: 0, c: before.c - 75 });
  });

  it('passes over a fixed panel between two flexible panels and trades with the next flexible one', () => {
    const panels = () => (
      <>
        <DtResizablePanel id="sidebar" initialSize="25p" />
        <DtResizableHandle />
        <DtResizablePanel id="rail" initialSize="50" resizable={false} />
        <DtResizableHandle />
        <DtResizablePanel id="main" />
      </>
    );
    const resizable = mountGroup(panels());
    act(() => resizable.resizePanel('main', 600));
    expect(sizes()).toEqual({ sidebar: 368, rail: 32, main: 600 });

    wrapper!.unmount();
    const second = mountGroup(panels());
    act(() => second.resizePanel('sidebar', 400));
    expect(sizes()).toEqual({ sidebar: 400, rail: 32, main: 568 });
  });

  it('changes nothing next to a fixed panel when no flexible panel lies beyond it', () => {
    const resizable = mountGroup(
      <>
        <DtResizablePanel id="sidebar" initialSize="25p" />
        <DtResizableHandle />
        <DtResizablePanel id="rail" initialSize="50" resizable={false} />
      </>,
    );
    const before = sizes();
    act(() => resizable.resizePanel('sidebar', 400));
    expect(sizes()).toEqual(before);
  });

  it('leaves a lone panel alone because no panel can give or take the space', () => {
    const resizable = mountGroup(<DtResizablePanel id="only" />);
    act(() => resizable.resizePanel('only', 400));
    expect(sizes()).toEqual({ only: CONTAINER });
  });
});

describe('resizePanel keeps panels outside the resized pair at their current sizes', () => {
  it('does not re-split the remaining space by the other panels\' initial shares', () => {
    // The first panel starts at its 35p minimum, so the layout opens as [350, 150, 150, 350].
    const resizable = mountGroup(
      <>
        <DtResizablePanel id="a" initialSize="20p" userMinSize="35p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="20p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="20p" />
        <DtResizableHandle />
        <DtResizablePanel id="d" initialSize="40p" />
      </>,
    );
    expect(sizes()).toEqual({ a: 350, b: 150, c: 150, d: 350 });

    act(() => resizable.resizePanel('a', 400));
    expect(sizes()).toEqual({ a: 400, b: 100, c: 150, d: 350 });
  });

  it('keeps a panel outside the pair at its size when a collapsed panel lies beside the pair', () => {
    // z opens at its 20p minimum, not at its 10p share, so a re-split by initial shares would move it.
    const resizable = mountGroup(
      <>
        <DtResizablePanel id="z" initialSize="10p" userMinSize="20p" />
        <DtResizableHandle />
        <DtResizablePanel id="y" initialSize="20p" />
        <DtResizableHandle />
        <DtResizablePanel id="x" initialSize="30p" />
        <DtResizableHandle />
        <DtResizablePanel id="a" initialSize="30p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="20p" collapsible />
        <DtResizableHandle />
        <DtResizablePanel id="d" initialSize="40p" />
      </>,
    );
    act(() => resizable.collapsePanel('c', true));
    const before = sizes();
    expect(before.c).toBe(0);

    act(() => resizable.resizePanel('a', before.a + 50));
    expect(sizes()).toEqual({ z: before.z, y: before.y, x: before.x, a: before.a + 50, c: 0, d: before.d - 50 });
  });

  it('keeps a panel outside the pair at its size when a fixed panel lies outside the pair', () => {
    const resizable = mountGroup(
      <>
        <DtResizablePanel id="rail" initialSize="50" resizable={false} />
        <DtResizableHandle />
        <DtResizablePanel id="z" initialSize="10p" userMinSize="20p" />
        <DtResizableHandle />
        <DtResizablePanel id="y" initialSize="20p" />
        <DtResizableHandle />
        <DtResizablePanel id="x" initialSize="30p" />
        <DtResizableHandle />
        <DtResizablePanel id="a" initialSize="30p" />
        <DtResizableHandle />
        <DtResizablePanel id="d" initialSize="40p" />
      </>,
    );
    const before = sizes();

    act(() => resizable.resizePanel('a', before.a + 50));
    expect(sizes()).toEqual({
      rail: before.rail, z: before.z, y: before.y, x: before.x, a: before.a + 50, d: before.d - 50,
    });
  });
});
