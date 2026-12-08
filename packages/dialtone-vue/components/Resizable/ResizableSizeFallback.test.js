/**
 * Invalid size props must not become a 0px size. An invalid initialSize falls
 * back to the default size, an invalid limit means "no limit", and the dev
 * error names the panel, the prop and the bad value.
 */

import { mount } from '@vue/test-utils';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { defineComponent, h, inject } from 'vue';
import DtResizable from './Resizable.vue';
import DtResizablePanel from './ResizablePanel.vue';
import DtResizableHandle from './ResizableHandle.vue';
import { RESIZABLE_CONTEXT_KEY } from './ResizableConstants';
import * as publicApi from './index';

global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

const LayoutReader = defineComponent({
  name: 'LayoutReader',
  setup (_, { expose }) {
    const ctx = inject(RESIZABLE_CONTEXT_KEY);
    expose({ position: id => ctx.layout.value.panels.get(id) });
    return () => h('span');
  },
});

const Layout = defineComponent({
  name: 'SizeFallbackLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle, LayoutReader },
  props: { panelId: { type: String, required: true }, panelProps: { type: Object, default: () => ({}) } },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel :id="panelId" v-bind="panelProps" />
        <dt-resizable-handle />
        <dt-resizable-panel id="other" initial-size="50p" />
        <layout-reader ref="reader" />
      </dt-resizable>
    </div>
  `,
});

// A 100 / 200 / fixed 700 group: resetting the first panel to a large initial size must not take more than the pair has.
const ResetLayout = defineComponent({
  name: 'ResetLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="a" initial-size="10p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="20p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="70p" :resizable="false" />
      </dt-resizable>
    </div>
  `,
});

let wrapper;
let errorSpy;
let counter = 0;

// The dev error is reported once per panel, prop and value, so every test uses its own panel id.
async function mountWith (panelProps) {
  const panelId = `panel-${++counter}`;
  wrapper = mount(Layout, { props: { panelId, panelProps }, attachTo: document.body });
  await wrapper.vm.$nextTick();
  const reader = wrapper.vm.$refs.reader;
  return { panelId, position: () => reader.position(panelId) };
}

describe('invalid size props', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 1000 });
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('falls back to the default size for an invalid initialSize', async () => {
    const { position } = await mountWith({ initialSize: '320px' });

    expect(position().width).toBe(500);
  });

  it.each([
    ['userMinSize', 'userMinSizePixels'],
    ['userMaxSize', 'userMaxSizePixels'],
    ['systemMinSize', 'systemMinSizePixels'],
    ['systemMaxSize', 'systemMaxSizePixels'],
    ['collapseSize', 'collapseSizePixels'],
  ])('treats an invalid %s as no limit', async (prop, resolved) => {
    const { position } = await mountWith({ initialSize: '30p', [prop]: '225' });

    expect(position().constraints[resolved]).toBeUndefined();
  });

  it.each([
    ['userMinSize', 'userMinSizePixels'],
    ['userMaxSize', 'userMaxSizePixels'],
    ['collapseSize', 'collapseSizePixels'],
  ])('keeps 0 as a valid %s', async (prop, resolved) => {
    const { position } = await mountWith({ initialSize: '30p', [prop]: '0' });

    expect(position().constraints[resolved]).toBe(0);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('keeps 0 as a valid initialSize', async () => {
    const { position } = await mountWith({ initialSize: '0' });

    expect(position().width).toBe(0);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('names the panel, prop and value in the dev error', async () => {
    const { panelId } = await mountWith({ userMaxSize: '225' });

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining(`panel "${panelId}"`));
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('userMaxSize'));
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('"225"'));
  });

  it('reports a bad value once even though layout runs again', async () => {
    const { position } = await mountWith({ userMinSize: '225' });
    expect(errorSpy).toHaveBeenCalledTimes(1);

    // Sizing the other panel makes the layout recompute with the bad prop still set.
    wrapper.vm.$refs.resizable.resizePanel('other', 400);
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.$refs.reader.position('other').width).toBe(400);
    expect(position().constraints.userMinSizePixels).toBeUndefined();
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it('does not parse-throw on a size prop that cannot be serialized', async () => {
    const circular = {};
    circular.self = circular;

    const { position } = await mountWith({ initialSize: circular });

    expect(position().width).toBe(500);
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it('never saves or reports a negative size when a reset target is larger than the pair', async () => {
    wrapper = mount(ResetLayout, { attachTo: document.body });
    await wrapper.vm.$nextTick();
    const resizable = wrapper.vm.$refs.resizable;
    resizable.state.panels.find(p => p.id === 'a').initialSize = '320px';

    resizable.resetPanels('a', 'b', 'before');
    await wrapper.vm.$nextTick();

    const emitted = wrapper.findComponent(DtResizable).emitted('panel-resize') ?? [];
    expect(emitted.length).toBeGreaterThan(0);
    expect(emitted.every(([, size]) => size >= 0)).toBe(true);
  });

  it('is silent in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');

    const { position } = await mountWith({ userMinSize: '225' });

    expect(errorSpy).not.toHaveBeenCalled();
    expect(position().constraints.userMinSizePixels).toBeUndefined();
  });
});

describe('Resizable public exports', () => {
  it('does not export the internal size parsing helpers', () => {
    expect(publicApi).not.toHaveProperty('parsePanelSize');
    expect(publicApi).not.toHaveProperty('parseInitialPanelSize');
  });
});
