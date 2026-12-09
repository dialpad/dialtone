/**
 * resizePanel trades space only with the neighbor across the panel's handle,
 * as a drag on that handle would, so panels the call did not involve keep
 * their size.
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

const CONTAINER = 1000;

let wrapper;

function mountGroup (template) {
  const Group = defineComponent({
    name: 'ResizePanelGroup',
    components: { DtResizable, DtResizablePanel, DtResizableHandle },
    template: `<div><dt-resizable ref="group">${template}</dt-resizable></div>`,
  });
  wrapper = mount(Group, { attachTo: document.body });
  return wrapper.vm.$refs.group;
}

function sizes () {
  const { panels } = wrapper.vm.$refs.group.state;
  return Object.fromEntries(panels.map(p => [p.id, Math.round(p.pixelSize)]));
}

async function settle () {
  await nextTick();
  await nextTick();
  await nextTick();
}

async function pressArrow (handle, key, times) {
  for (let i = 0; i < times; i++) {
    await handle.trigger('keydown', { key });
    await nextTick();
  }
  await settle();
}

const THREE_PANELS = `
  <dt-resizable-panel id="a" initial-size="20p" />
  <dt-resizable-handle />
  <dt-resizable-panel id="b" initial-size="50p" />
  <dt-resizable-handle />
  <dt-resizable-panel id="c" initial-size="30p" />
`;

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
  delete HTMLElement.prototype.clientWidth;
  document.getElementById('d-resizable-announcements')?.remove();
});

describe('resizePanel takes space only from the neighbor across the handle', () => {
  it('gives space freed by a hand-sized side panel back to the content area, not to a closed panel', async () => {
    // A dev tools panel (closed at 0), a content area and a side panel, as in an app shell.
    const resizable = mountGroup(`
      <dt-resizable-panel id="dev" initial-size="0" user-min-size="0" user-max-size="80p" />
      <dt-resizable-handle disabled />
      <dt-resizable-panel id="content" initial-size="100p" user-min-size="50p" user-max-size="100p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="side" initial-size="0" user-min-size="0" user-max-size="50p" />
    `);
    await settle();
    resizable.resizePanel('side', 400);
    await settle();
    expect(sizes()).toEqual({ dev: 0, content: 600, side: 400 });

    // Resize by hand toward the 500 max, so the content area holds a hand-set size too.
    const handle = wrapper.findAll('.d-resizable-handle')[1];
    handle.element.focus();
    await handle.trigger('focus');
    await pressArrow(handle, 'ArrowLeft', 12);
    expect(sizes()).toEqual({ dev: 0, content: 504, side: 496 });

    resizable.resizePanel('side', 400);
    await settle();
    expect(sizes()).toEqual({ dev: 0, content: 600, side: 400 });

    // Later arrow presses on the same handle keep trading with the content area only.
    await pressArrow(handle, 'ArrowLeft', 10);
    expect(sizes()).toEqual({ dev: 0, content: 520, side: 480 });
  });

  it('takes space for the last panel from the panel before it', async () => {
    const resizable = mountGroup(THREE_PANELS);
    await settle();
    resizable.resizePanel('c', 400);
    await settle();
    expect(sizes()).toEqual({ a: 200, b: 400, c: 400 });
  });

  it('takes space for the first panel from the panel after it', async () => {
    const resizable = mountGroup(THREE_PANELS);
    await settle();
    resizable.resizePanel('a', 300);
    await settle();
    expect(sizes()).toEqual({ a: 300, b: 400, c: 300 });
  });

  it('takes space for a middle panel from the panel after it', async () => {
    const resizable = mountGroup(THREE_PANELS);
    await settle();
    resizable.resizePanel('b', 600);
    await settle();
    expect(sizes()).toEqual({ a: 200, b: 600, c: 200 });
  });

  it('stops where the neighbor reaches a limit instead of leaving a gap or moving another panel', async () => {
    const resizable = mountGroup(`
      <dt-resizable-panel id="a" initial-size="20p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="b" initial-size="50p" user-min-size="45p" user-max-size="55p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="c" initial-size="30p" />
    `);
    await settle();
    resizable.resizePanel('c', 500);
    await settle();
    expect(sizes()).toEqual({ a: 200, b: 450, c: 350 });

    resizable.resizePanel('c', 100);
    await settle();
    expect(sizes()).toEqual({ a: 200, b: 550, c: 250 });
  });

  it('trades with the panel before a middle panel when the panel after it cannot move', async () => {
    const resizable = mountGroup(`
      <dt-resizable-panel id="a" initial-size="30p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="b" initial-size="40p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="c" initial-size="30p" user-min-size="30p" />
    `);
    await settle();
    resizable.resizePanel('b', 600);
    await settle();
    expect(sizes()).toEqual({ a: 100, b: 600, c: 300 });
  });

  it('changes nothing when the move would push the neighbor past a limit, so no gap opens', async () => {
    // Both panels hit their max, so the layout already stretches b past its max to fill the group.
    const resizable = mountGroup(`
      <dt-resizable-panel id="a" initial-size="30p" user-max-size="30p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="b" initial-size="50p" user-max-size="50p" />
    `);
    await settle();
    const before = sizes();
    resizable.resizePanel('b', 450);
    await settle();
    expect(sizes()).toEqual(before);
    resizable.resizePanel('a', 200);
    await settle();
    expect(sizes()).toEqual(before);
  });

  it('passes over a collapsed neighbor and leaves the panels beyond it alone', async () => {
    const resizable = mountGroup(`
      <dt-resizable-panel id="z" initial-size="20p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="a" initial-size="30p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="b" initial-size="20p" collapsible />
      <dt-resizable-handle />
      <dt-resizable-panel id="c" initial-size="30p" />
    `);
    await settle();
    resizable.collapsePanel('b', true);
    await settle();
    const before = sizes();
    expect(before.b).toBe(0);

    resizable.resizePanel('c', before.c - 75);
    await settle();
    expect(sizes()).toEqual({ z: before.z, a: before.a + 75, b: 0, c: before.c - 75 });
  });

  it('passes over a fixed panel between two flexible panels and trades with the next flexible one', async () => {
    const group = `
      <dt-resizable-panel id="sidebar" initial-size="25p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="rail" initial-size="50" :resizable="false" />
      <dt-resizable-handle />
      <dt-resizable-panel id="main" />
    `;
    const resizable = mountGroup(group);
    await settle();
    resizable.resizePanel('main', 600);
    await settle();
    expect(sizes()).toEqual({ sidebar: 368, rail: 32, main: 600 });

    wrapper.unmount();
    const second = mountGroup(group);
    await settle();
    second.resizePanel('sidebar', 400);
    await settle();
    expect(sizes()).toEqual({ sidebar: 400, rail: 32, main: 568 });
  });

  it('changes nothing next to a fixed panel when no flexible panel lies beyond it', async () => {
    const resizable = mountGroup(`
      <dt-resizable-panel id="sidebar" initial-size="25p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="rail" initial-size="50" :resizable="false" />
    `);
    await settle();
    const before = sizes();
    resizable.resizePanel('sidebar', 400);
    await settle();
    expect(sizes()).toEqual(before);
  });

  it('leaves a lone panel alone because no panel can give or take the space', async () => {
    const resizable = mountGroup('<dt-resizable-panel id="only" />');
    await settle();
    resizable.resizePanel('only', 400);
    await settle();
    expect(sizes()).toEqual({ only: CONTAINER });
  });
});

describe('resizePanel keeps panels outside the resized pair at their current sizes', () => {
  it('does not re-split the remaining space by the other panels\' initial shares', async () => {
    // The first panel starts at its 35p minimum, so the layout opens as [350, 150, 150, 350].
    const resizable = mountGroup(`
      <dt-resizable-panel id="a" initial-size="20p" user-min-size="35p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="b" initial-size="20p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="c" initial-size="20p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="d" initial-size="40p" />
    `);
    await settle();
    expect(sizes()).toEqual({ a: 350, b: 150, c: 150, d: 350 });

    resizable.resizePanel('a', 400);
    await settle();
    expect(sizes()).toEqual({ a: 400, b: 100, c: 150, d: 350 });
  });

  it('keeps a panel outside the pair at its size when a collapsed panel lies beside the pair', async () => {
    // z opens at its 20p minimum, not at its 10p share, so a re-split by initial shares would move it.
    const resizable = mountGroup(`
      <dt-resizable-panel id="z" initial-size="10p" user-min-size="20p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="y" initial-size="20p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="x" initial-size="30p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="a" initial-size="30p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="c" initial-size="20p" collapsible />
      <dt-resizable-handle />
      <dt-resizable-panel id="d" initial-size="40p" />
    `);
    await settle();
    resizable.collapsePanel('c', true);
    await settle();
    const before = sizes();
    expect(before.c).toBe(0);

    resizable.resizePanel('a', before.a + 50);
    await settle();
    expect(sizes()).toEqual({ z: before.z, y: before.y, x: before.x, a: before.a + 50, c: 0, d: before.d - 50 });
  });

  it('keeps a panel outside the pair at its size when a fixed panel lies outside the pair', async () => {
    const resizable = mountGroup(`
      <dt-resizable-panel id="rail" initial-size="50" :resizable="false" />
      <dt-resizable-handle />
      <dt-resizable-panel id="z" initial-size="10p" user-min-size="20p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="y" initial-size="20p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="x" initial-size="30p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="a" initial-size="30p" />
      <dt-resizable-handle />
      <dt-resizable-panel id="d" initial-size="40p" />
    `);
    await settle();
    const before = sizes();

    resizable.resizePanel('a', before.a + 50);
    await settle();
    expect(sizes()).toEqual({
      rail: before.rail, z: before.z, y: before.y, x: before.x, a: before.a + 50, d: before.d - 50,
    });
  });
});
