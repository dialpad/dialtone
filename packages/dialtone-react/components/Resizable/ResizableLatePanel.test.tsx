/**
 * A panel that mounts after the user sized its neighbors by hand.
 *
 * Product rule: when every other panel was sized by hand, the late panel
 * opens at its initial size and those panels make room by shrinking, each
 * down to its minimum at most. When it closes, they grow back. A panel nobody
 * sized still shares the space with the late panel, as before.
 */

import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { createRef, type ComponentType } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';
import type { CollapseRule } from './ResizableConstants';

let width = 1000;
let observerCallback: (entries: unknown[]) => void = () => {};

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let resizable = createRef<DtResizableInstance>();
let onResizeEnd = vi.fn();

interface LateMenuProps {
  showMenu?: boolean;
  showExtra?: boolean;
  minSize?: string;
  menuSize?: string;
  menuSystemMax?: string;
  storageKey?: string;
  showFixed?: boolean;
  collapsibleB?: boolean;
  collapsibleMenu?: boolean;
  collapseRules?: CollapseRule[];
  showSide?: boolean;
}

function LateMenu ({
  showMenu = false,
  showExtra = false,
  minSize = '10p',
  menuSize = '20p',
  menuSystemMax,
  storageKey,
  showFixed = false,
  collapsibleB = false,
  collapsibleMenu = false,
  collapseRules = [],
  showSide = false,
}: LateMenuProps) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} storageKey={storageKey} collapseRules={collapseRules} onResizeEnd={onResizeEnd}>
        {showFixed && <DtResizablePanel id="fixed" initialSize="10p" resizable={false} />}
        <DtResizablePanel id="a" initialSize="50p" userMinSize={minSize} />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" userMinSize={minSize} collapsible={collapsibleB} />
        {showMenu && <DtResizableHandle />}
        {showMenu && (
          <DtResizablePanel
            id="menu"
            initialSize={menuSize}
            systemMaxSize={menuSystemMax}
            collapsible={collapsibleMenu}
          />
        )}
        {showExtra && <DtResizableHandle />}
        {showExtra && <DtResizablePanel id="extra" initialSize="20p" />}
        {showSide && <DtResizableHandle />}
        {showSide && <DtResizablePanel id="side" initialSize="20p" collapsible collapsed />}
      </DtResizable>
    </div>
  );
}

interface ThreePanelsProps {
  showB?: boolean;
  showC?: boolean;
  showMenu?: boolean;
  minA?: string;
  minB?: string;
  minC?: string;
  maxA?: string;
  menuSize?: string;
  cCollapseSize?: string;
  storageKey?: string;
}

// Three panels the user sized by hand (from a saved layout), and a menu that opens later.
function ThreePanels ({
  showB = true,
  showC = true,
  showMenu = false,
  minA,
  minB,
  minC,
  maxA,
  menuSize = '15p',
  cCollapseSize,
  storageKey,
}: ThreePanelsProps) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} storageKey={storageKey} onResizeEnd={onResizeEnd}>
        <DtResizablePanel id="a" initialSize="40p"userMinSize={minA} userMaxSize={maxA} />
        {showB && <DtResizableHandle />}
        {showB && <DtResizablePanel id="b" initialSize="30p" userMinSize={minB} />}
        {showC && <DtResizableHandle />}
        {showC && (
          <DtResizablePanel
            id="c"
            initialSize="30p"
            userMinSize={minC}
            collapsible={!!cCollapseSize}
            collapseSize={cCollapseSize}
          />
        )}
        {showMenu && <DtResizableHandle />}
        {showMenu && <DtResizablePanel id="menu" initialSize={menuSize} />}
      </DtResizable>
    </div>
  );
}

// Two hand-sized panels just above 100 px at their minimums, and a wide fixed panel that opens later.
function WideFixedLate ({ showFixed = false, storageKey }: { showFixed?: boolean; storageKey?: string }) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} storageKey={storageKey}>
        <DtResizablePanel id="a" initialSize="70p" userMinSize="10.02p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="30p" userMinSize="10.02p" />
        {showFixed && <DtResizableHandle />}
        {showFixed && <DtResizablePanel id="fixed" initialSize="79.9p" resizable={false} />}
      </DtResizable>
    </div>
  );
}

let wrapper: RenderResult | undefined;
let currentComponent: ComponentType<never> | undefined;
let currentProps: object = {};

// Mounts a layout, as Vue's `mount(Component, { props })`.
function mount<P extends object> (Component: ComponentType<P>, props: P = {} as P) {
  resizable = createRef<DtResizableInstance>();
  onResizeEnd = vi.fn();
  currentComponent = Component as ComponentType<never>;
  currentProps = props;
  wrapper = render(<Component {...props} />);
}

function unmount () {
  wrapper?.unmount();
  wrapper = undefined;
}

// Vue's `wrapper.setProps`: the next render of the same layout with the props merged in.
async function setProps (props: object) {
  currentProps = { ...currentProps, ...props };
  const Component = currentComponent as ComponentType<object>;
  await act(async () => {
    wrapper!.rerender(<Component {...currentProps} />);
  });
}

function stored (key: string): Record<string, { pixelSize: number; manualTargetRatio: number }> {
  return Object.fromEntries(JSON.parse(localStorage.getItem(key)!).map((e: { id: string }) => [e.id, e]));
}

function sizes () {
  return Object.fromEntries(resizable.current!.state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

// Flushes what is pending after a change, as Vue's nextTick does.
async function settle () {
  await act(async () => {});
  await act(async () => {});
  await act(async () => {});
}

// The container reports a new width the way a ResizeObserver does.
async function measure (next: number) {
  width = next;
  await act(async () => observerCallback([{ contentRect: { width: next, height: 400 } }]));
  await settle();
}

const handles = () => wrapper!.container.querySelectorAll<HTMLElement>('[data-qa="dt-resizable-handle"]');

async function key (index: number, name: string) {
  const handle = handles()[index];
  act(() => handle.focus());
  fireEvent.keyDown(handle, { key: name });
  await act(async () => {});
}

describe('A panel that mounts after a hand resize', () => {
  beforeEach(() => {
    width = 1000;
    // Installed here so the group's observer reports to this file's callback.
    globalThis.ResizeObserver = class {
      constructor (cb: (entries: unknown[]) => void) { observerCallback = cb; }
      observe () {}
      unobserve () {}
      disconnect () {}
    } as unknown as typeof ResizeObserver;
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get () { return width; },
    });
  });

  afterEach(() => {
    unmount();
    localStorage.clear();
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    } else {
      delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
    }
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('opens at its initial size; the hand-sized panels shrink to make room', async () => {
    mount(LateMenu);
    await settle();
    await key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 508, b: 492 });

    await setProps({ showMenu: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(200);
    expect(s.a + s.b).toBe(800);
  });

  it('gives the space back when the late panel closes again', async () => {
    mount(LateMenu);
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    await setProps({ showMenu: false });
    await settle();
    // Back to the sizes the user set.
    expect(sizes()).toEqual({ a: 508, b: 492 });
  });

  it('takes no more than the hand-sized panels can give above their minimums', async () => {
    mount(LateMenu, { minSize: '45p' });
    await settle();
    await key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 508, b: 492 });

    await setProps({ showMenu: true });
    await settle();
    // a can give 58 and b 42 before they reach 450: the menu gets 100.
    expect(sizes()).toEqual({ a: 450, b: 450, menu: 100 });
  });

  it('keeps the sizes after a remount with the same storage key', async () => {
    mount(LateMenu, { storageKey: 'late-menu' });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    const before = sizes();
    expect(before.menu).toBe(200);
    expect(before.a + before.b).toBe(800);
    unmount();

    mount(LateMenu, { storageKey: 'late-menu', showMenu: true });
    await settle();
    const after = sizes();
    for (const id of ['a', 'b', 'menu']) {
      expect(Math.abs(after[id] - before[id])).toBeLessThanOrEqual(3);
    }
    // The menu opened late on the first layout, so closing it brings back the user's split.
    await setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 508, b: 492 });
  });

  it('reopens a panel the user resized at that size, and the group still fits', async () => {
    mount(LateMenu);
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    act(() => resizable.current!.resizePanel('menu', 250));
    await settle();
    const menuSize = sizes().menu;
    expect(menuSize).toBe(250);
    await setProps({ showMenu: false });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(menuSize);
    expect(s.a + s.b + s.menu).toBe(1000);
  });

  it('opens two panels that mount together at their initial sizes', async () => {
    mount(LateMenu);
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true, showExtra: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(200);
    expect(s.extra).toBe(200);
    expect(s.a + s.b).toBe(600);
  });

  it('opens a shown panel with no saved entry at its initial size on the first layout, after a close and a later save', async () => {
    mount(LateMenu, { storageKey: 'late-menu-saved' });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    await setProps({ showMenu: false });
    await settle();
    // Any later hand resize saves the layout without the closed panel.
    await key(0, 'ArrowRight');
    unmount();

    mount(LateMenu, { storageKey: 'late-menu-saved', showMenu: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(200);
    expect(s.a + s.b).toBe(800);
  });

  it('does not change the saved layout when a late panel opens, so a reload without it keeps the split', async () => {
    mount(LateMenu, { storageKey: 'late-menu-reload' });
    await settle();
    await key(0, 'ArrowRight');
    const before = sizes();
    await setProps({ showMenu: true });
    await settle();
    unmount();

    mount(LateMenu, { storageKey: 'late-menu-reload' });
    await settle();
    const after = sizes();
    expect(Math.abs(after.a - before.a)).toBeLessThanOrEqual(3);
    expect(Math.abs(after.b - before.b)).toBeLessThanOrEqual(3);
  });

  it('opens a panel that replaces another in the same tick at its own initial size', async () => {
    mount(LateMenu, { showExtra: true, menuSize: '30p' });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showExtra: false, showMenu: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(300);
    expect(s.a + s.b).toBe(700);
  });

  it('restores a panel the user never touched at the size it had, not at its initial size', async () => {
    mount(LateMenu, { showExtra: true, storageKey: 'late-untouched' });
    await settle();
    // One drag-sized pair saves only a and b; extra has no saved entry.
    await key(0, 'ArrowRight');
    const before = sizes();
    unmount();

    mount(LateMenu, { showExtra: true, storageKey: 'late-untouched' });
    await settle();
    const after = sizes();
    for (const id of ['a', 'b', 'extra']) {
      expect(Math.abs(after[id] - before[id]), id).toBeLessThanOrEqual(2);
    }
  });

  it('does not count a collapsed saved panel when it checks whether the saved panels fill the group', async () => {
    // a and b were saved at 45% each; the collapsed menu keeps the 300 px it had.
    localStorage.setItem('late-collapsed', JSON.stringify([
      { id: 'a', pixelSize: 450, manualTargetRatio: 0.45 },
      { id: 'b', pixelSize: 450, manualTargetRatio: 0.45 },
      { id: 'menu', pixelSize: 300, collapsed: true },
    ]));
    mount(LateMenu, { showExtra: true, storageKey: 'late-collapsed' });
    await settle();
    // extra was on screen with the 100 px the saved panels leave: it restores as saved.
    expect(sizes()).toEqual({ a: 450, b: 450, extra: 100 });
  });

  it('shrinks hand-sized panels in proportion to their room above their minimums', async () => {
    mount(LateMenu, { minSize: '40p' });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    // a has 108 px above its 400 minimum, b has 92: the 200 px the menu needs is all of it.
    expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
  });

  it('lets a panel that opened earlier share with the next one that opens', async () => {
    mount(LateMenu);
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    const before = sizes();
    await setProps({ showExtra: true });
    await settle();
    const after = sizes();
    // The menu was never sized by hand, so it shares with the new panel; a and b do not give more.
    expect(after.a).toBe(before.a);
    expect(after.b).toBe(before.b);
    expect(after.menu + after.extra).toBe(before.menu);
  });

  it('shares with a panel nobody sized instead of shrinking the hand-sized ones', async () => {
    mount(LateMenu, { showExtra: true });
    await settle();
    // resizePanel trades only a and b; extra keeps the size it has and stays unsized.
    act(() => resizable.current!.resizePanel('a', 300));
    await settle();
    const before = sizes();
    expect(before.a).toBe(300);
    await setProps({ showMenu: true });
    await settle();
    const after = sizes();
    // The two hand-sized panels keep their sizes; extra and the menu share what is left.
    expect(after.a).toBe(before.a);
    expect(after.b).toBe(before.b);
    expect(after.a + after.b + after.extra + after.menu).toBe(1000);
    expect(after.menu).toBeGreaterThan(0);
    expect(after.extra).toBeGreaterThan(0);
  });

  it('opens next to a fixed panel at its initial size and leaves the fixed panel alone', async () => {
    mount(LateMenu, { showFixed: true });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    const s = sizes();
    expect(s.fixed).toBe(100);
    expect(s.menu).toBe(200);
    expect(s.a + s.b).toBe(700);
  });

  it('reserves an unsized late panel at no more than its system maximum', async () => {
    mount(LateMenu, { menuSystemMax: '10p' });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    const s = sizes();
    expect(s.menu).toBe(100);
    expect(s.a + s.b).toBe(900);
  });

  it('does not save a hand-sized panel under its minimum after a keyboard step while the late panel is open', async () => {
    mount(LateMenu, { minSize: '45p', storageKey: 'late-min-save' });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    expect(sizes()).toEqual({ a: 450, b: 450, menu: 100 });
    await key(1, 'ArrowRight');
    const saved = stored('late-min-save');
    expect(saved.a.manualTargetRatio).toBeGreaterThanOrEqual(0.45);
    expect(saved.b.manualTargetRatio).toBeGreaterThanOrEqual(0.45);
  });

  it('saves the sizes on screen when the user resizes the late panel itself, so a reload with it matches', async () => {
    mount(LateMenu, { storageKey: 'late-resize-open' });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    await key(1, 'ArrowRight');
    const before = sizes();
    const saved = Object.values(stored('late-resize-open'));
    expect(saved.reduce((sum, e) => sum + e.manualTargetRatio, 0)).toBeCloseTo(1, 2);
    unmount();

    mount(LateMenu, { storageKey: 'late-resize-open', showMenu: true });
    await settle();
    const after = sizes();
    for (const id of ['a', 'b', 'menu']) {
      expect(Math.abs(after[id] - before[id]), id).toBeLessThanOrEqual(1);
    }
  });

  it('brings back the sizes from before a collapse when a sibling expands while the late panel is open', async () => {
    mount(LateMenu, { collapsibleB: true });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    const before = sizes();
    act(() => resizable.current!.collapsePanel('b', true));
    await settle();
    expect(sizes().b).toBe(0);
    act(() => resizable.current!.collapsePanel('b', false));
    await settle();
    const after = sizes();
    for (const id of ['a', 'b', 'menu']) {
      expect(Math.abs(after[id] - before[id]), id).toBeLessThanOrEqual(1);
    }
  });

  it('keeps the user\'s split when the late panel opens below its own collapse rule and collapses', async () => {
    const collapseRules = [{ panelId: 'menu', priority: 1, minSizeBeforeCollapse: '15p' }];
    mount(LateMenu, { minSize: '45p', collapsibleMenu: true, collapseRules });
    await settle();
    act(() => resizable.current!.resizePanel('a', 540));
    await settle();
    expect(sizes()).toEqual({ a: 540, b: 460 });
    // a and b can give 100 above their 450 minimums, so the menu would open at its 150 px rule.
    await setProps({ showMenu: true });
    await settle();
    expect(sizes()).toEqual({ a: 540, b: 460, menu: 0 });
    await setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 540, b: 460 });
  });

  describe('when the late panel closes', () => {
    it('gives back exactly what the open took when it stopped at the minimums', async () => {
      mount(LateMenu, { minSize: '45p' });
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 508, b: 492 });
    });

    it('brings back a split that a panel held at its minimum during the open', async () => {
      localStorage.setItem('late-three-min', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 250, manualTargetRatio: 0.25 },
        { id: 'c', pixelSize: 350, manualTargetRatio: 0.35 },
      ]));
      mount(ThreePanels, { minA: '30p', minB: '25p', minC: '30p', storageKey: 'late-three-min' });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 250, c: 350 });
      await setProps({ showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 300, b: 250, c: 300, menu: 150 });
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 250, c: 350 });
    });

    it('keeps a saved split that leaves room when a panel opens and closes', async () => {
      // x was saved but is not shown, so b fills the rest of the group.
      localStorage.setItem('late-room', JSON.stringify([
        { id: 'a', pixelSize: 350, manualTargetRatio: 0.35 },
        { id: 'b', pixelSize: 350, manualTargetRatio: 0.35 },
        { id: 'x', pixelSize: 300, manualTargetRatio: 0.3 },
      ]));
      mount(LateMenu, { storageKey: 'late-room' });
      await settle();
      expect(sizes()).toEqual({ a: 350, b: 650 });
      await setProps({ showMenu: true });
      await settle();
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 350, b: 650 });
    });

    it('fills the group from the last panel, as before, when a panel that was open at load closes', async () => {
      mount(LateMenu, { showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 417, b: 417, menu: 166 });
      await key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 425, b: 409, menu: 166 });
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 425, b: 575 });
      // It reopens as a late panel at its initial size, and closing it again keeps the user's split.
      await setProps({ showMenu: true });
      await settle();
      expect(sizes().menu).toBe(200);
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 425, b: 575 });
    });

    it('restores the split when two hand-sized panels close and reopen in the same tick', async () => {
      localStorage.setItem('late-same-tick', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 300, manualTargetRatio: 0.3 },
        { id: 'c', pixelSize: 300, manualTargetRatio: 0.3 },
      ]));
      mount(ThreePanels, { storageKey: 'late-same-tick' });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 300, c: 300 });
      await setProps({ showB: false, showC: false });
      await settle();
      await setProps({ showB: true, showC: true });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 300, c: 300 });
    });
  });

  it('does not collapse a sibling through a collapse rule or save anything when a panel opens', async () => {
    const collapseRules = [{ panelId: 'b', priority: 1, minSizeBeforeCollapse: '40p' }];
    mount(LateMenu, { collapsibleB: true, collapseRules, storageKey: 'late-rule' });
    await settle();
    await key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 508, b: 492 });
    const saved = localStorage.getItem('late-rule');
    await setProps({ showMenu: true });
    await settle();
    const open = sizes();
    expect(open.menu).toBe(200);
    expect(open.b).toBeGreaterThan(400);
    expect(localStorage.getItem('late-rule')).toBe(saved);
    await setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 508, b: 492 });
    expect(localStorage.getItem('late-rule')).toBe(saved);
  });

  it('opens the late panel smaller rather than take a sibling to its collapse rule', async () => {
    const collapseRules = [{ panelId: 'b', priority: 1, minSizeBeforeCollapse: '47p' }];
    mount(LateMenu, { minSize: '45p', collapsibleB: true, collapseRules });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    // a can give 58 above its 450 minimum, b 21 above the 470 px where the rule collapses it.
    expect(sizes()).toEqual({ a: 450, b: 471, menu: 79 });
  });

  it('cuts the late panel\'s saved share to what is left, so the siblings stay above their collapse rule', async () => {
    const collapseRules = [{ panelId: 'b', priority: 1, minSizeBeforeCollapse: '40p' }];
    // The menu was last sized to 80%, which the saved siblings cannot give up room for.
    localStorage.setItem('late-big-share', JSON.stringify([
      { id: 'a', pixelSize: 500, manualTargetRatio: 0.5 },
      { id: 'b', pixelSize: 500, manualTargetRatio: 0.5 },
      { id: 'menu', pixelSize: 800, manualTargetRatio: 0.8 },
    ]));
    mount(LateMenu, { collapsibleB: true, collapseRules, storageKey: 'late-big-share' });
    await settle();
    expect(sizes()).toEqual({ a: 500, b: 500 });
    await setProps({ showMenu: true });
    await settle();
    // a goes to its 100 px minimum, b to 401 (one above where the rule collapses it); the menu gets the rest.
    expect(sizes()).toEqual({ a: 100, b: 401, menu: 499 });
    await setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 500, b: 500 });
  });

  it('ignores a saved panel that is not shown when it checks whether the saved panels fill the group', async () => {
    // x is saved without a share and not shown; the 40% menu has no saved entry.
    localStorage.setItem('late-absent', JSON.stringify([
      { id: 'a', pixelSize: 408, manualTargetRatio: 0.408 },
      { id: 'b', pixelSize: 292, manualTargetRatio: 0.292 },
      { id: 'x', pixelSize: 300 },
    ]));
    mount(LateMenu, { menuSize: '40p', showMenu: true, storageKey: 'late-absent' });
    await settle();
    // a and b leave 300 px, so the menu was on screen when they were saved: the layout restores as saved.
    expect(sizes()).toEqual({ a: 408, b: 292, menu: 300 });
  });

  describe('while the container is hidden', () => {
    it('opens a panel that replaces another while hidden at its own initial size', async () => {
      mount(LateMenu, { menuSize: '30p' });
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      await measure(0);
      await setProps({ showMenu: false, showExtra: true });
      await settle();
      await measure(1000);
      const s = sizes();
      expect(s.extra).toBe(200);
      expect(s.a + s.b).toBe(800);
    });

    it('opens a panel that mounts at its initial size once the container is measured', async () => {
      mount(LateMenu);
      await settle();
      await key(0, 'ArrowRight');
      await measure(0);
      await setProps({ showMenu: true });
      await settle();
      await measure(1000);
      const s = sizes();
      expect(s.menu).toBe(200);
      expect(s.a + s.b).toBe(800);
    });

    it('gives the space of a panel that closes back once the container is measured', async () => {
      mount(LateMenu);
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      await measure(0);
      await setProps({ showMenu: false });
      await settle();
      await measure(1000);
      expect(sizes()).toEqual({ a: 508, b: 492 });
    });

    it('keeps the room made for a late panel that is still open when another closes while hidden', async () => {
      mount(LateMenu);
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      await setProps({ showExtra: true });
      await settle();
      await measure(0);
      await setProps({ showExtra: false });
      await settle();
      await measure(1000);
      const s = sizes();
      expect(s.menu).toBe(200);
      expect(s.a + s.b).toBe(800);
    });

    it('collapses a sibling while hidden the same way as while shown, with the late panel open', async () => {
      mount(LateMenu, { collapsibleB: true });
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      act(() => resizable.current!.collapsePanel('b', true));
      await settle();
      const expected = sizes();
      unmount();

      mount(LateMenu, { collapsibleB: true, storageKey: 'late-hidden-collapse' });
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      await measure(0);
      act(() => resizable.current!.collapsePanel('b', true));
      await settle();
      expect(stored('late-hidden-collapse').a.pixelSize).toBeGreaterThan(0);
      await measure(1000);
      expect(sizes()).toEqual(expected);
    });

    it('keeps the saved split when a panel closes while hidden and another expands on measure', async () => {
      width = 800;
      // c collapsed on its own below 896 px (the 1400 token); a and b hold the user's shares.
      localStorage.setItem('late-hidden-expand', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.5 },
        { id: 'b', pixelSize: 400, manualTargetRatio: 0.5 },
        { id: 'c', pixelSize: 240, collapsed: true, autoCollapsed: true },
      ]));
      mount(ThreePanels, { cCollapseSize: '1400', storageKey: 'late-hidden-expand' });
      await settle();
      expect(sizes().c).toBe(0);
      await measure(0);
      await setProps({ showB: false });
      await settle();
      await measure(1000);
      expect(sizes().c).toBeGreaterThan(0);
      expect(stored('late-hidden-expand').a.manualTargetRatio).toBe(0.5);
    });

    it('restores the split when a panel closes and comes back under the same id before the measurement', async () => {
      localStorage.setItem('late-hidden-return', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 200, manualTargetRatio: 0.2 },
        { id: 'c', pixelSize: 400, manualTargetRatio: 0.4 },
      ]));
      mount(ThreePanels, { maxA: '45p', storageKey: 'late-hidden-return' });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 200, c: 400 });
      await measure(0);
      await setProps({ showB: false });
      await settle();
      await setProps({ showB: true });
      await settle();
      await measure(1000);
      expect(sizes()).toEqual({ a: 400, b: 200, c: 400 });
    });
  });

  describe('when the user resizes the panels that made room while the late panel is open', () => {
    async function openAfterHandResize (storageKey: string) {
      mount(LateMenu, { storageKey });
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 406, b: 394, menu: 200 });
    }

    async function drag (from: number, to: number, index: number) {
      (wrapper!.container.querySelector('.d-resizable') as HTMLElement).getBoundingClientRect = () => (
        { left: 0, right: 1000, top: 0, bottom: 400, width: 1000, height: 400, x: 0, y: 0 } as DOMRect
      );
      const handle = handles()[index];
      act(() => {
        handle.dispatchEvent(new MouseEvent('pointerdown', { clientX: from, clientY: 200, bubbles: true, cancelable: true }));
      });
      await act(async () => {});
      act(() => {
        document.dispatchEvent(new MouseEvent('pointermove', { buttons: 1, clientX: to, clientY: 200, bubbles: true }));
        document.dispatchEvent(new MouseEvent('pointerup', { clientX: to, clientY: 200, bubbles: true }));
      });
      await settle();
    }

    async function openBesideMax (storageKey: string, props: ThreePanelsProps = {}) {
      localStorage.setItem(storageKey, JSON.stringify([
        { id: 'a', pixelSize: 440, manualTargetRatio: 0.44 },
        { id: 'b', pixelSize: 280, manualTargetRatio: 0.28 },
        { id: 'c', pixelSize: 280, manualTargetRatio: 0.28 },
      ]));
      mount(ThreePanels, { maxA: '45p', storageKey, ...props });
      await settle();
      await setProps({ showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 374, b: 238, c: 238, menu: 150 });
    }

    it('applies a keyboard step to the user\'s split, so closing the late panel keeps the step and not the squeezed sizes', async () => {
      await openAfterHandResize('late-step-user');
      await key(0, 'ArrowRight');
      // The step lands where it would on screen: a and b had given 3/4 of their room above the minimum.
      expect(sizes()).toEqual({ a: 414, b: 386, menu: 200 });
      // 8 px on screen is 8 / 0.75 on the user's split.
      const saved = stored('late-step-user');
      expect(saved.a.manualTargetRatio).toBeCloseTo(0.5187, 3);
      expect(saved.b.manualTargetRatio).toBeCloseTo(0.4813, 3);
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 519, b: 481 });
    });

    it('applies a keyboard step to the user\'s split with a panel in the group that starts collapsed', async () => {
      mount(LateMenu, { storageKey: 'late-step-collapsed', showSide: true });
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 406, b: 394, menu: 200, side: 0 });
      await key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 414, b: 386, menu: 200, side: 0 });
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 519, b: 481, side: 0 });
    });

    it('applies a keyboard step to the user\'s split after a panel that made room closes when there is no storage', async () => {
      mount(ThreePanels, { menuSize: '30p' });
      await settle();
      await key(0, 'ArrowRight');
      await key(1, 'ArrowRight');
      expect(sizes()).toEqual({ a: 408, b: 300, c: 292 });
      await setProps({ showMenu: true });
      await settle();
      await setProps({ showC: false });
      await settle();
      expect(sizes()).toEqual({ a: 403, b: 297, menu: 300 });
      await key(0, 'ArrowRight');
      expect(sizes()).toEqual({ a: 411, b: 289, menu: 300 });
      // Nothing is saved, so no reload has to match: the step stays on the user's split.
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 416, b: 584 });
    });

    it('applies a drag to the user\'s split the same way', async () => {
      await openAfterHandResize('late-drag-user');
      await drag(406, 456, 0);
      expect(sizes()).toEqual({ a: 456, b: 344, menu: 200 });
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 575, b: 425 });
    });

    it('reloads the user\'s split, and with the late panel shown, the sizes that were on screen', async () => {
      await openAfterHandResize('late-step-reload');
      await key(0, 'ArrowRight');
      unmount();

      mount(LateMenu, { storageKey: 'late-step-reload' });
      await settle();
      expect(sizes()).toEqual({ a: 519, b: 481 });
      unmount();

      mount(LateMenu, { storageKey: 'late-step-reload', showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 414, b: 386, menu: 200 });
    });

    it('saves the sizes on screen when the user\'s share would pass its maximum, so the screen stays where the drag left it', async () => {
      await openBesideMax('late-drag-max');
      // On the user's split a would need 51%, past its 45% maximum.
      await drag(374, 434, 0);
      expect(sizes()).toEqual({ a: 434, b: 178, c: 238, menu: 150 });
      expect(onResizeEnd.mock.calls.at(-1)![1]).toEqual({ a: 434, b: 178, c: 238, menu: 150 });
      const saved = stored('late-drag-max');
      expect(saved.a.manualTargetRatio).toBeCloseTo(0.434, 3);
      expect(saved.b.manualTargetRatio).toBeCloseTo(0.178, 3);
      await setProps({ showMenu: false });
      await settle();
      expect(sizes()).toEqual({ a: 434, b: 178, c: 388 });
    });

    it('saves the sizes on screen when the app resizes a panel that made room', async () => {
      mount(LateMenu, { storageKey: 'late-api-resize' });
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showFixed: true });
      await settle();
      expect(sizes()).toEqual({ fixed: 100, a: 457, b: 443 });
      act(() => resizable.current!.resizePanel('a', 470));
      await settle();
      expect(sizes()).toEqual({ fixed: 100, a: 470, b: 430 });
      const saved = stored('late-api-resize');
      expect(saved.a.manualTargetRatio).toBeCloseTo(0.47, 3);
      await setProps({ showFixed: false });
      await settle();
      expect(sizes()).toEqual({ a: 470, b: 530 });
    });

    it('saves the sizes on screen when the late panel has a saved entry, so a reload with it shown matches', async () => {
      mount(LateMenu, { storageKey: 'late-saved-entry' });
      await settle();
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      await key(1, 'ArrowLeft');
      await setProps({ showMenu: false });
      await settle();
      await key(0, 'ArrowRight');
      await key(0, 'ArrowRight');
      await key(0, 'ArrowRight');
      await setProps({ showMenu: true });
      await settle();
      await key(0, 'ArrowRight');
      await settle();
      expect(sizes()).toEqual({ a: 352, b: 440, menu: 208 });
      unmount();

      mount(LateMenu, { storageKey: 'late-saved-entry', showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 352, b: 440, menu: 208 });
    });

    it('saves the sizes on screen after a panel that made room closes, so a reload without it matches', async () => {
      localStorage.setItem('late-donor-reload', JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'c', pixelSize: 200, manualTargetRatio: 0.2 },
      ]));
      mount(ThreePanels, { menuSize: '30p', storageKey: 'late-donor-reload' });
      await settle();
      await setProps({ showMenu: true });
      await settle();
      await setProps({ showC: false });
      await settle();
      expect(sizes()).toEqual({ a: 350, b: 350, menu: 300 });
      await key(0, 'ArrowRight');
      await settle();
      expect(sizes()).toEqual({ a: 358, b: 342, menu: 300 });
      unmount();

      mount(ThreePanels, { menuSize: '30p', storageKey: 'late-donor-reload', showC: false, showMenu: true });
      await settle();
      expect(sizes()).toEqual({ a: 358, b: 342, menu: 300 });
    });

    it('saves the sizes on screen when the user\'s share would turn negative, so a reload keeps the layout', async () => {
      localStorage.setItem('late-negative', JSON.stringify([
        { id: 'a', pixelSize: 700, manualTargetRatio: 0.7 },
        { id: 'b', pixelSize: 300, manualTargetRatio: 0.3 },
      ]));
      mount(WideFixedLate, { storageKey: 'late-negative' });
      await settle();
      await setProps({ showFixed: true });
      await settle();
      expect(sizes()).toEqual({ a: 101, b: 100, fixed: 799 });
      await drag(101, 0, 0);
      const screen = sizes();
      const saved = stored('late-negative');
      expect(saved.a.manualTargetRatio).toBeGreaterThanOrEqual(0);
      expect(saved.b.manualTargetRatio).toBeGreaterThanOrEqual(0);
      unmount();

      mount(WideFixedLate, { storageKey: 'late-negative', showFixed: true });
      await settle();
      expect(localStorage.getItem('late-negative')).not.toBeNull();
      expect(sizes()).toEqual(screen);
    });
  });

  it('closes a panel nobody sized as before while a late panel is open: the hand-sized panels give nothing', async () => {
    localStorage.setItem('late-unsized-close', JSON.stringify([
      { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
    ]));
    mount(ThreePanels, { menuSize: '30p', storageKey: 'late-unsized-close' });
    await settle();
    await setProps({ showMenu: true });
    await settle();
    await setProps({ showC: false });
    await settle();
    expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
  });

  it('keeps the room made for a late panel that is still open when a panel that made room closes and comes back', async () => {
    localStorage.setItem('late-donor-return', JSON.stringify([
      { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'c', pixelSize: 200, manualTargetRatio: 0.2 },
    ]));
    mount(ThreePanels, { menuSize: '20p', storageKey: 'late-donor-return' });
    await settle();
    await setProps({ showMenu: true });
    await settle();
    expect(sizes()).toEqual({ a: 320, b: 320, c: 160, menu: 200 });
    await setProps({ showC: false });
    await settle();
    expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
    await setProps({ showC: true });
    await settle();
    // As if c had never closed.
    expect(sizes()).toEqual({ a: 320, b: 320, c: 160, menu: 200 });
  });

  it('works the room out again from the saved split when a panel that made room closes', async () => {
    localStorage.setItem('late-donor-close', JSON.stringify([
      { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
      { id: 'c', pixelSize: 200, manualTargetRatio: 0.2 },
    ]));
    mount(ThreePanels, { menuSize: '20p', storageKey: 'late-donor-close' });
    await settle();
    await setProps({ showMenu: true });
    await settle();
    expect(sizes()).toEqual({ a: 320, b: 320, c: 160, menu: 200 });
    await setProps({ showC: false });
    await settle();
    // The same as closing c before the menu opened.
    expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
  });

  describe('a late panel that got a saved entry after a fixed late panel opened', () => {
    function saveMenu (storageKey: string) {
      localStorage.setItem(storageKey, JSON.stringify([
        { id: 'a', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'b', pixelSize: 400, manualTargetRatio: 0.4 },
        { id: 'menu', pixelSize: 200, manualTargetRatio: 0.2 },
      ]));
    }

    it('opens at its saved size, and keeps it when the fixed panel closes', async () => {
      saveMenu('late-saved-after-fixed');
      mount(LateMenu, { storageKey: 'late-saved-after-fixed' });
      await settle();
      await setProps({ showFixed: true });
      await settle();
      expect(sizes()).toEqual({ fixed: 100, a: 400, b: 500 });
      await setProps({ showMenu: true });
      await settle();
      expect(sizes().menu).toBe(200);
      await setProps({ showFixed: false });
      await settle();
      expect(sizes()).toEqual({ a: 400, b: 400, menu: 200 });
    });
  });

  it('applies a keyboard step to the user\'s split when a panel that starts collapsed mounts after the first layout', async () => {
    mount(LateMenu, { storageKey: 'late-collapsed-later' });
    await settle();
    await key(0, 'ArrowRight');
    await setProps({ showMenu: true });
    await settle();
    await setProps({ showSide: true });
    await settle();
    expect(sizes()).toEqual({ a: 406, b: 394, menu: 200, side: 0 });
    await key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 414, b: 386, menu: 200, side: 0 });
    await setProps({ showMenu: false });
    await settle();
    expect(sizes()).toEqual({ a: 519, b: 481, side: 0 });
  });
});
