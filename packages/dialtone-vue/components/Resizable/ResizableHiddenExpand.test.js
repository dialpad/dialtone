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
import { defineComponent, nextTick } from 'vue';
import DtResizable from './Resizable.vue';
import DtResizablePanel from './ResizablePanel.vue';
import DtResizableHandle from './ResizableHandle.vue';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

let width;
let observerCallback;

const Layout = defineComponent({
  name: 'HiddenExpandLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  template: `
    <div>
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="a" initial-size="25p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="25p" collapsible collapsed />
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

async function mountAt (initialWidth) {
  width = initialWidth;
  wrapper = mount(Layout, { attachTo: document.body });
  await nextTick();
  await nextTick();
}

beforeEach(() => {
  // Installed here because the shared test setup replaces ResizeObserver per test.
  global.ResizeObserver = class {
    constructor (cb) { observerCallback = cb; }
    observe () {}
    unobserve () {}
    disconnect () {}
  };
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return width; } });
});

afterEach(() => {
  wrapper?.unmount();
  if (originalClientWidth) {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
  } else {
    delete HTMLElement.prototype.clientWidth;
  }
});

describe('collapsePanel(id, false, { size }) while the container is hidden', () => {
  it('opens at the requested size once the container is measured', async () => {
    await mountAt(0);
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
    await mountAt(1000);
    await measure(0);
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    await measure(1000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b).toBe(700);
  });

  it('keeps the requested size when the container comes back at another width', async () => {
    await mountAt(0);
    api().collapsePanel('c', false, { size: 300 });
    await nextTick();
    await measure(2000);
    expect(sizes().c).toBe(300);
    expect(sizes().a + sizes().b).toBe(1700);
    expect(sizes().a).toBe(567);
    expect(sizes().b).toBe(1133);
  });
});
