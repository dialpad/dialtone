/**
 * Events after a handle reset or a gesture that triggers auto-collapse.
 *
 * Product rule: panel-resize fires once per panel whose size really changed, with
 * the size the layout keeps after the reset. resize-end sizes show the final
 * layout, including every auto-collapse the gesture caused.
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

let containerWidth = 1000;

const Thirds = defineComponent({
  name: 'ThirdsLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  template: `
    <div style="width: 900px; height: 400px;">
      <dt-resizable ref="resizable">
        <dt-resizable-panel id="a" initial-size="300" user-min-size="2p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="300" user-min-size="2p" />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="300" user-min-size="2p" collapsible />
      </dt-resizable>
    </div>
  `,
});

const TwoRules = defineComponent({
  name: 'TwoRulesLayout',
  components: { DtResizable, DtResizablePanel, DtResizableHandle },
  data: () => ({
    rules: [
      { panelId: 'a', priority: 1, minSizeBeforeCollapse: '15p' },
      { panelId: 'b', priority: 2, minSizeBeforeCollapse: '15p' },
    ],
  }),

  template: `
    <div style="width: 1000px; height: 400px;">
      <dt-resizable ref="resizable" :collapse-rules="rules">
        <dt-resizable-panel id="a" initial-size="20p" user-min-size="5p" collapsible />
        <dt-resizable-handle />
        <dt-resizable-panel id="b" initial-size="20p" user-min-size="5p" collapsible />
        <dt-resizable-handle />
        <dt-resizable-panel id="c" initial-size="60p" user-min-size="5p" />
      </dt-resizable>
    </div>
  `,
});

let wrapper;

async function mountLayout (component, width) {
  containerWidth = width;
  wrapper = mount(component, { attachTo: document.body });
  const rect = { left: 0, top: 0, right: width, bottom: 400, width, height: 400, x: 0, y: 0 };
  wrapper.find('.d-resizable').element.getBoundingClientRect = () => rect;
  await nextTick();
  await nextTick();
}

const resizable = () => wrapper.findComponent(DtResizable);
const events = name => resizable().emitted(name) ?? [];

function stateSizes () {
  return Object.fromEntries(resizable().vm.state.panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

async function drag (from, to, index) {
  const handle = wrapper.findAll('.d-resizable-handle')[index].element;
  handle.dispatchEvent(new MouseEvent('pointerdown', { clientX: from, clientY: 200, bubbles: true, cancelable: true }));
  await nextTick();
  document.dispatchEvent(new MouseEvent('pointermove', { buttons: 1, clientX: to, clientY: 200, bubbles: true }));
  document.dispatchEvent(new MouseEvent('pointerup', { clientX: to, clientY: 200, bubbles: true }));
  await nextTick();
}

describe('Resizable events after a reset', () => {
  beforeEach(() => {
    containerWidth = 1000;
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get () { return containerWidth; } });
  });

  afterEach(() => {
    wrapper?.unmount();
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('a reset of all panels reports each changed panel once, with the size the layout keeps', async () => {
    await mountLayout(Thirds, 900);
    await drag(300, 500, 0);
    await drag(600, 700, 1);
    expect(stateSizes()).toEqual({ a: 500, b: 200, c: 200 });
    const before = events('panel-resize').length;

    resizable().vm.resetPanels(undefined, undefined, 'all');
    await nextTick();

    const fired = events('panel-resize').slice(before);
    expect(stateSizes()).toEqual({ a: 300, b: 300, c: 300 });
    expect(fired).toEqual([['a', 300, 'reset'], ['b', 300, 'reset'], ['c', 300, 'reset']]);
  });

  it('a reset of one pair reports every panel the layout moved, with its final size', async () => {
    await mountLayout(Thirds, 900);
    await drag(300, 500, 0);
    await drag(600, 700, 1);
    const sizesBefore = stateSizes();
    const before = events('panel-resize').length;

    await wrapper.findAll('.d-resizable-handle')[0].trigger('dblclick');
    await nextTick();

    const fired = events('panel-resize').slice(before);
    const sizesAfter = stateSizes();
    const changed = Object.keys(sizesAfter).filter(id => sizesAfter[id] !== sizesBefore[id]);
    expect(fired.map(e => e[0]).sort()).toEqual(changed.sort());
    expect(fired.every(([id, px, source]) => px === sizesAfter[id] && source === 'reset')).toBe(true);
  });

  it('a reset of all panels re-opens a collapsed panel without a panel-collapse event', async () => {
    await mountLayout(Thirds, 900);
    resizable().vm.collapsePanel('c', true);
    await nextTick();
    const collapseEvents = events('panel-collapse').length;
    const resizeEvents = events('panel-resize').length;

    resizable().vm.resetPanels(undefined, undefined, 'all');
    await nextTick();

    expect(resizable().vm.state.panels.find(p => p.id === 'c').collapsed).toBe(false);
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
    if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
    document.getElementById('d-resizable-announcements')?.remove();
  });

  it('reports the sizes after every panel that collapses, not only the first', async () => {
    await mountLayout(TwoRules, 1000);
    expect(stateSizes()).toEqual({ a: 200, b: 200, c: 600 });
    // Both panels are now candidates; the next gesture ends with the two of them eligible.
    await wrapper.setData({
      rules: [
        { panelId: 'a', priority: 1, minSizeBeforeCollapse: '25p' },
        { panelId: 'b', priority: 2, minSizeBeforeCollapse: '26.5p' },
      ],
    });

    await drag(400, 410, 1);
    await nextTick();

    const [, sizes] = events('resize-end').at(-1);
    expect(sizes).toEqual(stateSizes());
  });
});
