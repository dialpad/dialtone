/**
 * Expanding a panel at a size while the container is hidden.
 *
 * Product rule: a requested size is kept until the container can be measured.
 * When the container measures again, the panel opens at that many pixels and
 * the other panels share the rest. The size is not turned into a weight that
 * the siblings' sizes dilute.
 */

import { mount } from '@vue/test-utils';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { defineComponent, nextTick, watch } from 'vue';
import DtResizable from './Resizable.vue';
import DtResizablePanel from './ResizablePanel.vue';
import DtResizableHandle from './ResizableHandle.vue';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let width;
let observerCallback;

const Layout = defineComponent({
  name: 'HiddenExpandLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: {
    bCollapsible: { type: Boolean, default: false },
    bCollapsed: { type: Boolean, default: false },
    showD: { type: Boolean, default: false },
  },

  template: `
    <div>
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="a" initial-size="25p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" :collapsible="bCollapsible" :collapsed="bCollapsed" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="25p" collapsible collapsed />
        <dt-resizable-handle v-if="showD" />
        <dt-resizable-panel v-if="showD" id="d" initial-size="25p" collapsible collapsed />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

const api = () => wrapper.findComponent(DtResizable).vm;

function sizes () {
  return Object.fromEntries(api().state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

// The container reports a new width the way a ResizeObserver does.
async function measure (next) {
  width = next;
  observerCallback([{ contentRect: { width: next, height: 400 } }]);
  await nextTick();
  await nextTick();
}

describe('collapsePanel(id, false, { size }) while the container is hidden', () => {
  // Fixture values for the next mount; afterEach puts them back.
  let mockWidth = 0;
  let mockProps = {};

  const updateWrapper = async () => {
    // A test that remounts replaces the previous fixture here, not in afterEach.
    wrapper?.unmount();
    width = mockWidth;
    wrapper = mount(Layout, { props: { ...mockProps }, attachTo: document.body });
    await nextTick();
    await nextTick();
  };

  // An explicit remount at another width or with other props, for the paired visible and hidden cases.
  const remountAt = async (initialWidth, props = {}) => {
    mockWidth = initialWidth;
    mockProps = props;
    await updateWrapper();
  };

  beforeEach(async () => {
    // Installed here because the shared test setup replaces ResizeObserver per test.
    global.ResizeObserver = class {
      constructor (cb) { observerCallback = cb; }
      observe () {}
      unobserve () {}
      disconnect () {}
    };
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return width; } });
    await updateWrapper();
  });

  afterEach(() => {
    mockWidth = 0;
    mockProps = {};
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    } else {
      delete HTMLElement.prototype.clientWidth;
    }
  });

  it('opens at the requested size once the container is measured', async () => {
    await remountAt(0);
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    await measure(1000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b).toBe(700);
    // The siblings keep their 25p : 50p proportion, not an equal split.
    expect(sizes().a).toBe(233);
    expect(sizes().b).toBe(467);
  });

  it('keeps the requested size through a hide and show', async () => {
    await remountAt(1000);
    await measure(0);
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    await measure(1000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b).toBe(700);
  });

  it('keeps the requested size when the container comes back at another width', async () => {
    await remountAt(0);
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    await measure(2000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b).toBe(1700);
    expect(sizes().a).toBe(567);
    expect(sizes().b).toBe(1133);
  });

  it('expands a panel that was collapsed, then hidden, at the requested size', async () => {
    await remountAt(1000, { bCollapsible: true });
    api().collapsePanel('b', true);
    await nextTick();
    await measure(0);
    api().collapsePanel('b', false, { size: 300 });
    await nextTick();
    await measure(1000);
    expect(sizes().b).toBe(300);
    expect(sizes().a + sizes().b + sizes().c).toBe(1000);
  });

  it('ends at 167/533/300 when two sizes are requested while hidden, as when visible', async () => {
    // Visible reference: the later expansion rebalances the siblings.
    await remountAt(1000, { bCollapsible: true, bCollapsed: true });
    api().collapsePanel('b', false, { size: 800 });
    await nextTick();
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    expect(sizes()).toEqual({ a: 167, b: 533, c: 300 });
    await remountAt(0, { bCollapsible: true, bCollapsed: true });
    api().collapsePanel('b', false, { size: 800 });
    await nextTick();
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    await measure(1000);
    const result = sizes();
    expect(Math.abs(result.a - 167)).toBeLessThanOrEqual(1);
    expect(Math.abs(result.b - 533)).toBeLessThanOrEqual(1);
    expect(result.c).toBe(300);
    expect(result.a + result.b + result.c).toBe(1000);
  });

  it('keeps a later resizePanel over the size requested while hidden', async () => {
    await remountAt(0);
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    api().resizePanel('c', 400);
    await nextTick();
    await measure(1000);
    expect(sizes().c).toBe(400);
    expect(sizes().a + sizes().b + sizes().c).toBe(1000);
  });

  it('replays a resize after the later expansion, trading with its neighbor as when visible', async () => {
    const steps = () => {
      api().collapsePanel('b', false, { size: 800 });
      api().collapsePanel('c', false, { size: 300 });
      api().resizePanel('b', 400);
    };

    // The resize comes after c's expansion and trades with c, the next open panel.
    await remountAt(1000, { bCollapsible: true, bCollapsed: true });
    steps();
    await nextTick();
    expect(sizes()).toEqual({ a: 167, b: 400, c: 433 });
    await remountAt(0, { bCollapsible: true, bCollapsed: true });
    steps();
    await nextTick();
    await measure(1000);
    expect(sizes()).toEqual({ a: 167, b: 400, c: 433 });
  });

  it('keeps a later collapse of c from restoring the older share of b, as when visible', async () => {
    const steps = () => {
      api().collapsePanel('b', false, { size: 800 });
      api().collapsePanel('c', false, { size: 300 });
      api().collapsePanel('c', true);
    };

    // Visible reference: collapsing c clears the shares, so a and b stay proportional.
    await remountAt(1000, { bCollapsible: true, bCollapsed: true });
    steps();
    await nextTick();
    const visible = sizes();
    expect(visible.c).toBe(0);
    expect(visible.a + visible.b).toBe(1000);
    expect(visible.b).toBeLessThan(800);
    await remountAt(0, { bCollapsible: true, bCollapsed: true });
    steps();
    await nextTick();
    await measure(1000);
    const hidden = sizes();
    expect(hidden.c).toBe(0);
    expect(hidden.a + hidden.b).toBe(1000);
    expect(Math.abs(hidden.a - visible.a)).toBeLessThanOrEqual(1);
    expect(Math.abs(hidden.b - visible.b)).toBeLessThanOrEqual(1);
  });

  it('drops a size requested while hidden when all panels are reset', async () => {
    // a=25p, b=50p, c collapsed: the reset layout is a 333 / b 667.
    await remountAt(1000, { bCollapsible: true });
    api().collapsePanel('b', true);
    await nextTick();
    await measure(0);
    api().collapsePanel('b', false, { size: 300 });
    await nextTick();
    api().resetPanels();
    await nextTick();
    await measure(1000);
    const result = sizes();
    expect(result.c).toBe(0);
    expect(Math.abs(result.b - 667)).toBeLessThanOrEqual(1);
    expect(result.a + result.b).toBe(1000);
  });

  it('keeps a size requested while hidden when a reset names a panel it does not change', async () => {
    await remountAt(0);
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    // The pair needs two panels; with the second one missing the reset does nothing.
    api().resetPanels('c', undefined, 'both');
    await nextTick();
    await measure(1000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b + sizes().c).toBe(1000);
  });

  it('reopens c at its size before the collapse when it is expanded again while hidden', async () => {
    const steps = () => {
      api().collapsePanel('b', false, { size: 800 });
      api().collapsePanel('c', false, { size: 300 });
      api().collapsePanel('c', true);
      api().collapsePanel('c', false);
    };

    await remountAt(1000, { bCollapsible: true, bCollapsed: true });
    steps();
    await nextTick();
    expect(sizes()).toEqual({ a: 167, b: 533, c: 300 });
    await remountAt(0, { bCollapsible: true, bCollapsed: true });
    steps();
    await nextTick();
    await measure(1000);
    const result = sizes();
    expect(Math.abs(result.a - 167)).toBeLessThanOrEqual(1);
    expect(Math.abs(result.b - 533)).toBeLessThanOrEqual(1);
    expect(result.c).toBe(300);
  });

  it('applies a resize made the moment the container turns positive after the older requests', async () => {
    const reported = () => {
      const last = {};
      (wrapper.findComponent(DtResizable).emitted('panel-resize') || []).forEach(([id, size]) => { last[id] = size; });
      return last;
    };

    // Visible reference: c opens at 300, then a is resized to 200 and trades with b.
    await remountAt(1000, { bCollapsible: true });
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    api().resizePanel('a', 200);
    await nextTick();
    expect(sizes()).toEqual({ a: 200, b: 500, c: 300 });
    await remountAt(0, { bCollapsible: true });
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    const stop = watch(() => api().state.containerSize, size => {
      if (size > 0) api().resizePanel('a', 200);
    }, { flush: 'sync' });
    await measure(1000);
    stop();
    const result = sizes();
    expect(Math.abs(result.a - 200)).toBeLessThanOrEqual(1);
    expect(Math.abs(result.b - 500)).toBeLessThanOrEqual(1);
    expect(result.c).toBe(300);
    // The sizes reported by panel-resize are the sizes the layout ends with.
    const last = reported();
    expect(Math.abs(last.a - result.a)).toBeLessThanOrEqual(1);
    expect(Math.abs(last.b - result.b)).toBeLessThanOrEqual(1);
  });

  it('reports panel-resize for a resize made while hidden when the container is measured', async () => {
    await remountAt(0);
    api().resizePanel('a', 200);
    await nextTick();
    expect(wrapper.findComponent(DtResizable).emitted('panel-resize')).toBeUndefined();
    await measure(1000);
    expect(sizes().a).toBe(200);
    const events = wrapper.findComponent(DtResizable).emitted('panel-resize');
    expect(events.filter(([id]) => id === 'a').map(([, size]) => size)).toEqual([200]);
  });

  it('reopens a panel collapsed and expanded again while hidden at the size it has when visible', async () => {
    const steps = () => {
      api().collapsePanel('b', true);
      api().collapsePanel('b', false);
    };

    await remountAt(1000, { bCollapsible: true });
    steps();
    await nextTick();
    expect(sizes()).toEqual({ a: 333, b: 667, c: 0 });
    await remountAt(0, { bCollapsible: true });
    steps();
    await nextTick();
    await measure(1000);
    const result = sizes();
    expect(Math.abs(result.a - 333)).toBeLessThanOrEqual(1);
    expect(Math.abs(result.b - 667)).toBeLessThanOrEqual(1);
    expect(result.c).toBe(0);
  });

  it('expands a panel that mounted after an earlier hidden request at its size', async () => {
    const lateSteps = async () => {
      await wrapper.setProps({ showD: true });
      await nextTick();
      api().collapsePanel('d', false, { size: 300 });
    };

    await remountAt(1000);
    api().resizePanel('a', 200);
    await lateSteps();
    await nextTick();
    const visible = sizes();
    expect(visible.d).toBe(300);
    await remountAt(0);
    api().resizePanel('a', 200);
    await lateSteps();
    await nextTick();
    await measure(1000);
    const hidden = sizes();
    expect(hidden.d).toBe(300);
    ['a', 'b', 'c'].forEach(id => expect(Math.abs(hidden[id] - visible[id])).toBeLessThanOrEqual(1));
  });
});
