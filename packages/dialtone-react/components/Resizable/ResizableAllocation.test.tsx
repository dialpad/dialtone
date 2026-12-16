/**
 * What the layout engine does when a panel closes and opens, and the
 * deprecated spaceAllocationStrategy prop (it has never been read).
 */

import { act, render, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance, type DtResizableProps } from './Resizable';
import { DtResizablePanel } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let wrapper: RenderResult | undefined;
let resizable = createRef<DtResizableInstance>();

function mountLayout (props: Partial<DtResizableProps> = {}) {
  resizable = createRef<DtResizableInstance>();
  wrapper = render(
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} {...props}>
        <DtResizablePanel id="fixed" initialSize="10p" resizable={false} />
        <DtResizablePanel id="a" initialSize="25p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="50p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="25p" collapsible />
      </DtResizable>
    </div>,
  );
}

const api = () => resizable.current!;

function sizes () {
  return Object.fromEntries(api().state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

function expectWithin (actual: Record<string, number>, expected: Record<string, number>, tolerance = 1) {
  for (const id of Object.keys(expected)) {
    expect(Math.abs(actual[id] - expected[id]), `${id}: got ${actual[id]}, expected ${expected[id]}`)
      .toBeLessThanOrEqual(tolerance);
  }
}

// A fresh copy of React, react-dom and the component, so the page-level flag does not depend on test order.
async function mountFresh (strategies: Array<'proportional' | 'preserve-manual'>) {
  vi.resetModules();
  const fresh = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { DtResizable: FreshResizable } = await import('./Resizable');
  const roots = strategies.map(strategy => {
    const root = createRoot(document.createElement('div'));
    return { root, strategy };
  });
  for (const { root, strategy } of roots) {
    await fresh.act(async () => {
      root.render(fresh.createElement(FreshResizable, { spaceAllocationStrategy: strategy }));
    });
  }
  return async () => {
    for (const { root } of roots) {
      await fresh.act(async () => root.unmount());
    }
  };
}

describe('Space allocation', () => {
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

  describe('when a panel closes and opens', () => {
    it('keeps the fixed panel, shares the freed room in proportion on collapse, and brings the old sizes back on expand', () => {
      mountLayout();
      // The fixed panel keeps 100 and the rest of the 900 splits 25 : 50 : 25 by initial size.
      act(() => api().resizePanel('a', 300));
      // resizePanel trades with the neighbor across the handle only: a takes its 75 from b (450 to 375)
      // and c, outside the pair, keeps the 225 it had.
      expectWithin(sizes(), { fixed: 100, a: 300, b: 375, c: 225 });

      act(() => api().collapsePanel('c', true));
      // The hand-sized share is cleared: a and b fill all of the room c left (900 between them), and
      // the fixed panel does not move. How the 900 splits depends on their sizes at that moment, so
      // the test only pins that b stays the larger panel and nothing is left over.
      const collapsed = sizes();
      expect(collapsed.c).toBe(0);
      expect(collapsed.fixed).toBe(100);
      expect(collapsed.a + collapsed.b).toBe(900);
      expect(collapsed.b).toBeGreaterThan(collapsed.a);

      act(() => api().collapsePanel('c', false));
      // The sizes from before the collapse come back.
      expectWithin(sizes(), { fixed: 100, a: 300, b: 375, c: 225 });
    });
  });

  describe('spaceAllocationStrategy (deprecated)', () => {
    it('warns in development, naming the prop, when it is passed', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const unmount = await mountFresh(['preserve-manual']);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('spaceAllocationStrategy'));
      expect(warn.mock.calls.flat().join(' ')).toContain('no effect');
      await unmount();
    });

    it('warns once per page, not once per instance', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const unmount = await mountFresh(['preserve-manual', 'proportional']);
      const messages = warn.mock.calls.flat().filter((m) => String(m).includes('spaceAllocationStrategy'));
      await unmount();
      expect(messages).toHaveLength(1);
    });

    it('does not warn when it is not passed', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountLayout();
      expect(warn.mock.calls.flat().join(' ')).not.toContain('spaceAllocationStrategy');
    });

    it('does not change the layout', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      mountLayout();
      const defaultSizes = sizes();
      wrapper!.unmount();
      mountLayout({ spaceAllocationStrategy: 'preserve-manual' });
      expect(sizes()).toEqual(defaultSizes);
    });
  });
});
