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

const Layout = defineComponent({
  name: 'ExpandSizeLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: { startCollapsed: { type: Boolean, default: false } },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="a" initial-size="25p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" />
        <dt-resizable-handle />
        <dt-resizable-panel
          id="c"
          initial-size="25p"
          user-min-size="10p"
          user-max-size="40p"
          collapsible
          :collapsed="startCollapsed"
        />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

async function mountLayout (props = {}) {
  wrapper = mount(Layout, { props, attachTo: document.body });
  await nextTick();
  await nextTick();
}

const api = () => wrapper.findComponent(DtResizable).vm;

function sizes () {
  return Object.fromEntries(api().state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

async function expand (options) {
  api().collapsePanel('c', false, options);
  await nextTick();
}

async function collapse (options) {
  api().collapsePanel('c', true, options);
  await nextTick();
}

describe('collapsePanel(id, false, { size })', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return 1000; } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    wrapper?.unmount();
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('expands c at 300 and a and b share the other 700 in the ratio they had while c was closed', async () => {
    await mountLayout();
    await collapse();
    const closed = sizes();
    expect(closed.c).toBe(0);

    await expand({ size: 300 });
    const open = sizes();
    expect(open.c).toBe(300);
    expect(open.a + open.b).toBe(700);
    expect(Math.abs(open.a / open.b - closed.a / closed.b)).toBeLessThan(0.02);
  });

  it('keeps the total at the container when a sibling was resized while c was closed (a 800 first)', async () => {
    await mountLayout();
    await collapse();
    api().resizePanel('a', 800);
    await nextTick();

    await expand({ size: 300 });

    const open = sizes();
    expect(open.c).toBe(300);
    expect(open.a + open.b).toBe(700);
  });

  it('keeps the total at the container when both siblings hold a 0.4 and 0.6 share', async () => {
    await mountLayout();
    await collapse();
    api().resizePanel('a', 400);
    api().resizePanel('b', 600);
    await nextTick();

    await expand({ size: 300 });

    const open = sizes();
    expect(open.c).toBe(300);
    expect(open.a + open.b).toBe(700);
  });

  it('clamps a size above the panel maximum (40p = 400)', async () => {
    await mountLayout();
    await collapse();
    await expand({ size: 900 });
    expect(sizes().c).toBe(400);
  });

  it('clamps a size below the panel minimum (10p = 100)', async () => {
    await mountLayout();
    await collapse();
    await expand({ size: 20 });
    expect(sizes().c).toBe(100);
  });

  it('opens a panel that started collapsed at the given size', async () => {
    await mountLayout({ startCollapsed: true });
    expect(sizes().c).toBe(0);
    await expand({ size: 350 });
    expect(sizes().c).toBe(350);
  });

  it('without a size, expands to the size it had before the collapse (unchanged)', async () => {
    await mountLayout();
    const before = sizes();
    await collapse();
    await expand();
    expect(sizes()).toEqual(before);
  });

  it('without a size, a panel that started collapsed opens at its initial size (unchanged)', async () => {
    await mountLayout({ startCollapsed: true });
    await expand();
    expect(sizes().c).toBe(250);
  });

  it('ignores size when collapsing', async () => {
    await mountLayout();
    const before = sizes();
    await collapse({ size: 500 });
    expect(sizes().c).toBe(0);
    await expand();
    expect(sizes()).toEqual(before);
  });

  describe('resizePanel on a collapsed panel', () => {
    it('does nothing and warns in development, pointing to collapsePanel with a size', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      await mountLayout();
      await collapse();
      api().resizePanel('c', 300);
      await nextTick();
      expect(sizes().c).toBe(0);
      expect(warn).toHaveBeenCalledTimes(1);
      const message = warn.mock.calls[0][0];
      expect(message).toContain('collapsePanel');
      expect(message).toContain('size');
    });

    it('does not warn when the size is 0 (closing a panel does this), and warns once per panel', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      await mountLayout();
      await collapse();
      api().resizePanel('c', 0);
      expect(warn).not.toHaveBeenCalled();

      api().resizePanel('c', 300);
      api().resizePanel('c', 320);
      expect(warn).toHaveBeenCalledTimes(1);
    });

    it('does not warn for an open panel', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      await mountLayout();
      api().resizePanel('c', 300);
      await nextTick();
      expect(warn).not.toHaveBeenCalled();
    });
  });
});
