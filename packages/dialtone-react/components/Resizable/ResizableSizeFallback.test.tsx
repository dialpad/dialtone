/**
 * Invalid size props must not become a 0px size. An invalid initialSize falls
 * back to the default size, an invalid limit means "no limit", and the dev
 * error names the panel, the prop and the bad value.
 */

import { act, render, type RenderResult } from '@testing-library/react';
import { createRef } from 'react';
import { DtResizable, type DtResizableInstance } from './Resizable';
import { DtResizablePanel, type DtResizablePanelProps } from './ResizablePanel';
import { DtResizableHandle } from './ResizableHandle';
import { useResizableContext, type ResizableContext } from './ResizableConstants';
import * as publicApi from './index';
import type { MockInstance } from 'vitest';

const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

// The context of the group, as of its last render.
const reader: { context: ResizableContext | null } = { context: null };

function LayoutReader () {
  reader.context = useResizableContext();
  return <span />;
}

let resizable = createRef<DtResizableInstance>();
let onPanelResize = vi.fn();

function layout (panelId: string, panelProps: Partial<DtResizablePanelProps>) {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable}>
        <DtResizablePanel id={panelId} {...panelProps} />
        <DtResizableHandle />
        <DtResizablePanel id="other" initialSize="50p" />
        <LayoutReader />
      </DtResizable>
    </div>
  );
}

// A 100 / 200 / fixed 700 group: resetting the first panel to a large initial size must not take more than the pair has.
function resetLayout () {
  return (
    <div style={{ width: '1000px', height: '400px' }}>
      <DtResizable ref={resizable} onPanelResize={onPanelResize}>
        <DtResizablePanel id="a" initialSize="10p" />
        <DtResizableHandle />
        <DtResizablePanel id="b" initialSize="20p" />
        <DtResizableHandle />
        <DtResizablePanel id="c" initialSize="70p" resizable={false} />
      </DtResizable>
    </div>
  );
}

let wrapper: RenderResult | undefined;
let errorSpy: MockInstance;
let counter = 0;

// The dev error is reported once per panel, prop and value, so every test uses its own panel id.
function mountWith (panelProps: Partial<DtResizablePanelProps>) {
  const panelId = `panel-${++counter}`;
  resizable = createRef<DtResizableInstance>();
  wrapper = render(layout(panelId, panelProps));
  return { panelId, position: () => reader.context!.layout.panels.get(panelId)! };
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

  it('falls back to the default size for an invalid initialSize', () => {
    const { position } = mountWith({ initialSize: '320px' });

    expect(position().width).toBe(500);
  });

  it.each([
    ['userMinSize', 'userMinSizePixels'],
    ['userMaxSize', 'userMaxSizePixels'],
    ['systemMinSize', 'systemMinSizePixels'],
    ['systemMaxSize', 'systemMaxSizePixels'],
    ['collapseSize', 'collapseSizePixels'],
  ] as const)('treats an invalid %s as no limit', (prop, resolved) => {
    const { position } = mountWith({ initialSize: '30p', [prop]: '225' });

    expect(position().constraints[resolved]).toBeUndefined();
  });

  it.each([
    ['userMinSize', 'userMinSizePixels'],
    ['userMaxSize', 'userMaxSizePixels'],
    ['collapseSize', 'collapseSizePixels'],
  ] as const)('keeps 0 as a valid %s', (prop, resolved) => {
    const { position } = mountWith({ initialSize: '30p', [prop]: '0' });

    expect(position().constraints[resolved]).toBe(0);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('keeps 0 as a valid initialSize', () => {
    const { position } = mountWith({ initialSize: '0' });

    expect(position().width).toBe(0);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('names the panel, prop and value in the dev error', () => {
    const { panelId } = mountWith({ userMaxSize: '225' });

    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining(`panel "${panelId}"`));
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('userMaxSize'));
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('"225"'));
  });

  it('reports a bad value once even though layout runs again', () => {
    const { position } = mountWith({ userMinSize: '225' });
    expect(errorSpy).toHaveBeenCalledTimes(1);

    // Sizing the other panel makes the layout recompute with the bad prop still set.
    act(() => resizable.current!.resizePanel('other', 400));

    expect(reader.context!.layout.panels.get('other')!.width).toBe(400);
    expect(position().constraints.userMinSizePixels).toBeUndefined();
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it('does not parse-throw on a size prop that cannot be serialized', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    const { position } = mountWith({ initialSize: circular as unknown as string });

    expect(position().width).toBe(500);
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it('never saves or reports a negative size when a reset target is larger than the pair', () => {
    onPanelResize = vi.fn();
    resizable = createRef<DtResizableInstance>();
    wrapper = render(resetLayout());
    const panelA = resizable.current!.state.panels.find(p => p.id === 'a')!;
    panelA.initialSize = '320px';

    act(() => { resizable.current!.resetPanels('a', 'b', 'before'); });

    const emitted = onPanelResize.mock.calls;
    expect(emitted.length).toBeGreaterThan(0);
    expect(emitted.every(([, size]) => size >= 0)).toBe(true);
  });

  it('is silent in production', () => {
    vi.stubEnv('NODE_ENV', 'production');

    const { position } = mountWith({ userMinSize: '225' });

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
