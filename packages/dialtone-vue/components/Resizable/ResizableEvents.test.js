/**
 * panel-resize and resize-end events.
 *
 * Product rule:
 * - panel-resize(panelId, px, source) fires once per panel for every committed
 *   size change; source is 'drag', 'keyboard', 'api' or 'reset'.
 * - resize-end(handleId, sizes) fires after every user gesture on a handle that
 *   changed sizes (drag end, each key step, a handle reset), and sizes holds
 *   every panel's size in px after the change is committed.
 */

import { mount } from '@vue/test-utils';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { defineComponent, nextTick } from 'vue';
import DtResizable from './Resizable.vue';
import DtResizablePanel from './ResizablePanel.vue';
import DtResizableHandle from './ResizableHandle.vue';

global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
const GROUP_RECT = { left: 0, top: 0, right: 1000, bottom: 400, width: 1000, height: 400, x: 0, y: 0 };

const Layout = defineComponent({
  name: 'EventsLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: {
    onResizeEnd: { type: Function, default: undefined },
    collapseRules: { type: Array, default: undefined },
  },

  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" :collapse-rules="collapseRules" @resize-end="onResizeEnd">
        <dt-resizable-panel id="a" initial-size="25p" user-min-size="10p" :collapsible="!!collapseRules" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" user-min-size="10p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="25p" user-min-size="10p" />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

async function mountLayout (props = {}) {
  wrapper = mount(Layout, { props, attachTo: document.body });
  wrapper.find('.d-resizable').element.getBoundingClientRect = () => GROUP_RECT;
  await nextTick();
}

const resizable = () => wrapper.findComponent(DtResizable);
const events = name => resizable().emitted(name) ?? [];

function stateSizes () {
  return Object.fromEntries(resizable().vm.state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

async function key (name, index = 0) {
  const handle = wrapper.findAll('.d-resizable-handle')[index];
  handle.element.focus();
  await handle.trigger('focus');
  await handle.trigger('keydown', { key: name });
  await nextTick();
}

async function drag (from, to, index = 0) {
  const handle = wrapper.findAll('.d-resizable-handle')[index].element;
  handle.dispatchEvent(new MouseEvent('pointerdown', { clientX: from, clientY: 200, bubbles: true, cancelable: true }));
  await nextTick();
  document.dispatchEvent(new MouseEvent('pointermove', { buttons: 1, clientX: to, clientY: 200, bubbles: true }));
  document.dispatchEvent(new MouseEvent('pointerup', { clientX: to, clientY: 200, bubbles: true }));
  await nextTick();
}

describe('Resizable events', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return 1000; } });
  });

  afterEach(() => {
    wrapper?.unmount();
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  describe('panel-resize', () => {
    it('source api: resizePanel fires once for the panel and once for the neighbor it trades with (id, px, api)', async () => {
      await mountLayout();
      resizable().vm.resizePanel('a', 300);
      await nextTick();
      expect(events('panel-resize')).toEqual([['b', 450, 'api'], ['a', 300, 'api']]);
    });

    it('source drag: a drag end fires for each of the two panels with (id, px, drag)', async () => {
      await mountLayout();
      await drag(250, 300);
      expect(events('panel-resize')).toEqual([['a', 300, 'drag'], ['b', 450, 'drag']]);
    });

    it('source keyboard: a key step fires for each of the two panels with (id, px, keyboard)', async () => {
      await mountLayout();
      await key('ArrowRight');
      expect(events('panel-resize')).toEqual([['a', 258, 'keyboard'], ['b', 492, 'keyboard']]);
    });

    it('source reset: a handle reset fires once per panel with (id, px, reset)', async () => {
      await mountLayout();
      await drag(250, 300);
      const before = events('panel-resize').length;
      await wrapper.findAll('.d-resizable-handle')[0].trigger('dblclick');
      await nextTick();
      const fired = events('panel-resize').slice(before);
      expect(fired.map(e => e[0])).toEqual(['a', 'b']);
      expect(fired.every(e => e[2] === 'reset')).toBe(true);
      const sizes = stateSizes();
      expect(fired.map(e => e[1])).toEqual([sizes.a, sizes.b]);
    });

    it('resizePanel does not fire twice per panel', async () => {
      await mountLayout();
      resizable().vm.resizePanel('b', 400);
      await nextTick();
      expect(events('panel-resize')).toEqual([['c', 350, 'api'], ['b', 400, 'api']]);
    });

    it('a handle reset does not fire twice per panel', async () => {
      await mountLayout();
      await drag(250, 300);
      const before = events('panel-resize').length;
      await wrapper.findAll('.d-resizable-handle')[0].trigger('dblclick');
      await nextTick();
      expect(events('panel-resize').slice(before).map(e => e[0])).toEqual(['a', 'b']);
    });

    it('a handle reset that changes no size fires nothing', async () => {
      await mountLayout();
      await wrapper.findAll('.d-resizable-handle')[0].trigger('dblclick');
      await nextTick();
      expect(events('panel-resize')).toEqual([]);
    });
  });

  describe('resize-end', () => {
    it('drag end: (handleId, sizes of every panel after the change)', async () => {
      await mountLayout();
      await drag(250, 300);
      expect(events('resize-end')).toEqual([['a:b', { a: 300, b: 450, c: 250 }]]);
    });

    it('arrow key step: (handleId, sizes)', async () => {
      await mountLayout();
      await key('ArrowRight');
      expect(events('resize-end')).toEqual([['a:b', { a: 258, b: 492, c: 250 }]]);
    });

    it('Home: (handleId, sizes) with the before panel at its minimum', async () => {
      await mountLayout();
      await key('Home');
      expect(events('resize-end')).toEqual([['a:b', { a: 100, b: 650, c: 250 }]]);
    });

    it('End: (handleId, sizes) with the before panel at its maximum', async () => {
      await mountLayout();
      await key('End');
      expect(events('resize-end')).toEqual([['a:b', { a: 650, b: 100, c: 250 }]]);
    });

    it('handle reset by double-click: (handleId, sizes)', async () => {
      await mountLayout();
      await drag(250, 300);
      const before = events('resize-end').length;
      await wrapper.findAll('.d-resizable-handle')[0].trigger('dblclick');
      await nextTick();
      const fired = events('resize-end').slice(before);
      expect(fired).toHaveLength(1);
      expect(fired[0][0]).toBe('a:b');
      expect(fired[0][1]).toEqual(stateSizes());
    });

    it('handle reset with the R key: (handleId, sizes)', async () => {
      await mountLayout();
      await drag(250, 300);
      const before = events('resize-end').length;
      await key('R');
      const fired = events('resize-end').slice(before);
      expect(fired).toHaveLength(1);
      expect(fired[0][0]).toBe('a:b');
      expect(fired[0][1]).toEqual(stateSizes());
    });

    it('sizes are read after the change is committed, not stale', async () => {
      await mountLayout();
      await key('ArrowRight');
      await key('ArrowRight');
      const [first, second] = events('resize-end');
      expect(first[1].a).toBe(258);
      expect(second[1].a).toBe(266);
      expect(second[1]).toEqual(stateSizes());
    });

    it('does not fire when a key step changes nothing (already at the limit)', async () => {
      await mountLayout();
      await key('Home');
      await key('Home');
      expect(events('resize-end')).toHaveLength(1);
    });

    it('an arrow step against the limit emits nothing (ArrowLeft with a at its minimum)', async () => {
      await mountLayout();
      await key('Home');
      const panelResizes = events('panel-resize').length;
      const resizeEnds = events('resize-end').length;

      await key('ArrowLeft');

      expect(events('panel-resize')).toHaveLength(panelResizes);
      expect(events('resize-end')).toHaveLength(resizeEnds);
      expect(stateSizes()).toEqual({ a: 100, b: 650, c: 250 });
    });

    it('an arrow step against the limit still announces the current sizes', async () => {
      vi.useFakeTimers();
      try {
        await mountLayout();
        await key('Home');
        vi.advanceTimersByTime(2000);
        const region = document.getElementById('d-resizable-announcements');
        expect(region.textContent).toBe('');

        await key('ArrowLeft');
        vi.advanceTimersByTime(100);

        expect(region.textContent).toContain('a');
        expect(region.textContent).toContain('100');
        expect(region.textContent).toContain('650');
        expect(events('panel-resize').filter(e => e[2] === 'keyboard')).toHaveLength(2);
        expect(events('resize-end')).toHaveLength(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it.each(['Home', 'End'])('%s already at its boundary still announces the current sizes and emits nothing', async (name) => {
      vi.useFakeTimers();
      try {
        await mountLayout();
        await key(name);
        vi.advanceTimersByTime(2000);
        const region = document.getElementById('d-resizable-announcements');
        expect(region.textContent).toBe('');
        const resizeEnds = events('resize-end').length;
        const panelResizes = events('panel-resize').length;

        await key(name);
        vi.advanceTimersByTime(100);

        expect(region.textContent).not.toBe('');
        expect(events('resize-end')).toHaveLength(resizeEnds);
        expect(events('panel-resize')).toHaveLength(panelResizes);
      } finally {
        vi.useRealTimers();
      }
    });

    it('handle reset by double-click with nothing to change emits no resize-end', async () => {
      await mountLayout();
      await wrapper.findAll('.d-resizable-handle')[0].trigger('dblclick');
      await nextTick();
      expect(events('resize-end')).toHaveLength(0);
    });

    it('handle reset with the R key with nothing to change emits no resize-end', async () => {
      await mountLayout();
      await key('R');
      expect(events('resize-end')).toHaveLength(0);
    });

    it('a key step that triggers auto-collapse reports sizes with the panel already collapsed', async () => {
      await mountLayout({ collapseRules: [{ panelId: 'a', priority: 1 }] });

      await key('Home');

      const [handleId, sizes] = events('resize-end').at(-1);
      expect(handleId).toBe('a:b');
      expect(sizes.a).toBe(0);
      expect(sizes).toEqual(stateSizes());
      expect(events('panel-collapse').filter(([id, collapsed]) => id === 'a' && collapsed)).toHaveLength(1);
    });

    it('a one-argument listener still gets the handle id first', async () => {
      const listener = vi.fn(handleId => handleId);
      await mountLayout({ onResizeEnd: listener });
      await key('ArrowRight');
      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener.mock.calls[0][0]).toBe('a:b');
    });
  });
});
