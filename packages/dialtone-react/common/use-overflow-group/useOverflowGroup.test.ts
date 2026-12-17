import { act, renderHook } from '@testing-library/react';
import {
  EMPTY_OVERFLOW_LAYOUT, useOverflowGroup, type OverflowGroupOptions, type OverflowGroupRecord,
} from './useOverflowGroup';

type Options = OverflowGroupOptions<OverflowGroupRecord>;

// React-only: dialtone-vue has no tests of its own for useOverflowGroup; DtTabGroup's and DtSegmentedControl's
// overflow tests cover its whole cycle.
const options = (patch: Partial<Options> = {}): Options => ({
  container: null,
  trigger: null,
  list: () => null,
  items: () => [],
  selectedId: () => null,
  isVertical: () => false,
  spread: () => 'none',
  canTruncate: () => false,
  contextKeys: () => [],
  observesContent: () => false,
  sizedByContent: () => () => false,
  tokens: { band: '--band', floor: '--floor' },
  name: 'DtGroup',
  menu: {
    dropdown: { current: null },
    triggerButton: () => null,
    appendTo: () => undefined,
    isRow: () => false,
    rowItemId: () => undefined,
    rowId: id => `row-${id}`,
    focusItem: () => {},
    hasItem: () => false,
    selectedId: () => null,
    onHome: () => {},
    onRove: () => {},
  },
  onLayout: () => {},
  ...patch,
});

describe('useOverflowGroup', () => {
  it('starts pending, with the empty layout, until it lays the items out', () => {
    const { result } = renderHook(() => useOverflowGroup(options()));

    expect([result.current.pending, result.current.layout, result.current.menuIds])
      .toEqual([true, EMPTY_OVERFLOW_LAYOUT, []]);
  });

  it('measures nothing and locks no style when it starts without a container', () => {
    const { result } = renderHook(() => useOverflowGroup(options()));

    expect(result.current.start()).toEqual({ style: null, measuring: false });
  });

  it('bumps its version for the menu rows to follow the items', () => {
    const { result } = renderHook(() => useOverflowGroup(options()));
    const before = result.current.version;

    act(() => { result.current.bumpVersion(); });

    expect(result.current.version).toBe(before + 1);
  });
});
