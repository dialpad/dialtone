/**
 * Keyboard resize on a handle that is not the first one in the group.
 *
 * Product rule: a key step on handle N moves only the two panels beside it.
 * Every panel before the handle keeps its size and position.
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

const ThreePanels = defineComponent({
  name: 'ThreePanels',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  props: {
    storageKey: { type: String, default: null },
    cMax: { type: String, default: undefined },
  },

  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" :storage-key="storageKey">
        <dt-resizable-panel id="a" initial-size="25p" user-min-size="10p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" user-min-size="10p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="25p" user-min-size="10p" :user-max-size="cMax" />
      </dt-resizable>
    </div>
  `,
});

// No user limits at all: only the built-in panel floor applies.
const NoLimits = defineComponent({
  name: 'NoLimits',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="a" initial-size="25p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="50p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="25p" />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

function mountLayout (props = {}) {
  wrapper = mount(ThreePanels, { props, attachTo: document.body });
  return wrapper;
}

function sizes (w = wrapper) {
  const state = w.findComponent(DtResizable).vm.state;
  return Object.fromEntries(state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

async function key (index, name, opts = {}) {
  const handle = wrapper.findAll('.d-resizable-handle')[index];
  handle.element.focus();
  await handle.trigger('focus');
  await handle.trigger('keydown', { key: name, ...opts });
  await nextTick();
}

describe('Keyboard resize on a later handle', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get () { return 1000; },
    });
  });

  afterEach(() => {
    wrapper?.unmount();
    localStorage.clear();
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    }
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('starts at 250 / 500 / 250', async () => {
    mountLayout();
    await nextTick();
    expect(sizes()).toEqual({ a: 250, b: 500, c: 250 });
  });

  it('ArrowRight on handle 2 keeps a at 250, b grows by 8, c shrinks by 8', async () => {
    mountLayout();
    await nextTick();
    await key(1, 'ArrowRight');
    expect(sizes()).toEqual({ a: 250, b: 508, c: 242 });
  });

  it('ArrowLeft on handle 2 keeps a at 250, b shrinks by 8, c grows by 8', async () => {
    mountLayout();
    await nextTick();
    await key(1, 'ArrowLeft');
    expect(sizes()).toEqual({ a: 250, b: 492, c: 258 });
  });

  it('ArrowRight on handle 1 changes a and b only', async () => {
    mountLayout();
    await nextTick();
    await key(0, 'ArrowRight');
    expect(sizes()).toEqual({ a: 258, b: 492, c: 250 });
  });

  it('Home on handle 2 sets b to its min (100), a stays 250, c takes the rest', async () => {
    mountLayout();
    await nextTick();
    await key(1, 'Home');
    expect(sizes()).toEqual({ a: 250, b: 100, c: 650 });
  });

  it('End on handle 2 gives c its min (100), a stays 250, b takes the rest', async () => {
    mountLayout();
    await nextTick();
    await key(1, 'End');
    expect(sizes()).toEqual({ a: 250, b: 650, c: 100 });
  });

  it('keeps sizes within 3 px after key steps on both handles and a remount with the same storage key', async () => {
    mountLayout({ storageKey: 'later-handle' });
    await nextTick();
    await key(0, 'ArrowRight');
    await key(0, 'ArrowRight');
    await key(1, 'ArrowRight');
    // handle 1 twice: a 266, b 484 (c 250); handle 2 once: b 492, c 258
    const before = sizes();
    expect(before).toEqual({ a: 266, b: 492, c: 242 });
    wrapper.unmount();

    mountLayout({ storageKey: 'later-handle' });
    await nextTick();
    const after = sizes();
    for (const id of ['a', 'b', 'c']) {
      expect(Math.abs(after[id] - before[id])).toBeLessThanOrEqual(3);
    }
  });
});

describe('Keyboard resize on a later handle when the after panel reaches its max', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get () { return 1000; },
    });
  });

  afterEach(() => {
    wrapper?.unmount();
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    }
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('ArrowLeft grows c up to its 300 max, then nothing moves; a stays 250', async () => {
    mountLayout({ cMax: '30p' });
    await nextTick();
    const seen = [];
    for (let i = 0; i < 9; i++) {
      await key(1, 'ArrowLeft');
      seen.push(sizes());
    }
    // 258, 266 ... 298, then 300 (the last step is cut to 2 px), then no change.
    expect(seen[5]).toEqual({ a: 250, b: 452, c: 298 });
    expect(seen[6]).toEqual({ a: 250, b: 450, c: 300 });
    expect(seen[8]).toEqual({ a: 250, b: 450, c: 300 });
    expect(seen.every(s => s.a === 250)).toBe(true);
  });
  it('End on handle 2 with no user limits leaves the last panel at the 10 px floor', async () => {
    wrapper = mount(NoLimits, { attachTo: document.body });
    await nextTick();
    await key(1, 'End');
    expect(sizes()).toEqual({ a: 250, b: 740, c: 10 });
  });
});
