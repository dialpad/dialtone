import { act, renderHook } from '@testing-library/react';
import { useOverflowMeasure, type OverflowMeasureOptions } from './useOverflowMeasure';

// dialtone-vue has no test file of its own for this composable: its behaviour is covered through DtTabGroup's menu
// tests (TabGroupMenu.test.tsx). These test the hook directly. jsdom has no layout and no ResizeObserver: this one
// records what is observed, and `report` feeds it the sizes a browser would.
class ResizeObserverStub {
  static instances: ResizeObserverStub[] = [];

  callback: ResizeObserverCallback;
  targets = new Set<Element>();
  disconnected = false;

  constructor (callback: ResizeObserverCallback) {
    this.callback = callback;
    ResizeObserverStub.instances.push(this);
  }

  observe (el: Element) { this.targets.add(el); }
  unobserve (el: Element) { this.targets.delete(el); }
  disconnect () { this.targets.clear(); this.disconnected = true; }
}

const entry = (target: Element, box: { inlineSize: number; blockSize: number }, content = false) =>
  (content
    ? { target, contentBoxSize: [box] }
    : { target, borderBoxSize: [box] }) as unknown as ResizeObserverEntry;

describe('useOverflowMeasure', () => {
  let container: HTMLElement;
  let trigger: HTMLElement;
  let items: { id: string; el: HTMLElement }[];
  let onMeasured: ReturnType<typeof vi.fn>;
  let overflowing: boolean;
  let collapsed: boolean;

  const options = (): OverflowMeasureOptions => ({
    container,
    trigger,
    list: () => container,
    items: () => items,
    isVertical: () => false,
    isOverflowing: () => overflowing,
    isCollapsed: () => collapsed,
    observesContent: () => false,
    sizedByContent: () => () => false,
    tokens: { band: '--band', floor: '--floor' },
    name: 'DtTest',
    onMeasured: onMeasured as unknown as () => void,
    onListChange: () => {},
  });

  const setup = () => {
    const hook = renderHook(() => useOverflowMeasure(options()));
    act(() => hook.result.current.start());
    return hook;
  };
  const observer = () => ResizeObserverStub.instances[0];
  const report = (...entries: ResizeObserverEntry[]) =>
    act(() => observer().callback(entries, observer() as unknown as ResizeObserver));

  beforeEach(() => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    container = document.body.appendChild(document.createElement('div'));
    trigger = document.body.appendChild(document.createElement('div'));
    items = ['a', 'b', 'c'].map(id => ({ id, el: container.appendChild(document.createElement('button')) }));
    onMeasured = vi.fn();
    overflowing = false;
    collapsed = false;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    container.remove();
    trigger.remove();
  });

  it('observes the room, More and each item once started', () => {
    setup();

    expect([...observer().targets]).toEqual([container, trigger, ...items.map(item => item.el)]);
  });

  it('measures nothing without ResizeObserver, as on a server', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const { result } = setup();

    expect([ResizeObserverStub.instances.length, result.current.isMeasured(items)]).toEqual([0, false]);
  });

  it('reads the room and each item along the row, and runs onMeasured', () => {
    const { result } = setup();

    report(
      entry(container, { inlineSize: 300, blockSize: 40 }, true),
      ...items.map((item, i) => entry(item.el, { inlineSize: 80 + i * 10, blockSize: 36 })),
    );

    expect([result.current.available, [...result.current.sizes], result.current.isMeasured(items),
      onMeasured.mock.calls.length]).toEqual([300, [['a', 80], ['b', 90], ['c', 100]], true, 1]);
  });

  it('isn\'t measured until the room and every item have a size', () => {
    const { result } = setup();

    report(
      entry(container, { inlineSize: 300, blockSize: 40 }, true),
      entry(items[0].el, { inlineSize: 80, blockSize: 36 }),
    );

    expect(result.current.isMeasured(items)).toBe(false);
  });

  it('locks the row to the tallest item', () => {
    const { result } = setup();

    report(
      entry(items[0].el, { inlineSize: 80, blockSize: 36 }),
      entry(items[1].el, { inlineSize: 80, blockSize: 44 }),
    );

    expect(result.current.rowLock).toBe(44);
  });

  it('lets More\'s reserve only grow, and replaceReserve lets it shrink once', () => {
    const { result } = setup();

    report(entry(trigger, { inlineSize: 70, blockSize: 36 }));
    report(entry(trigger, { inlineSize: 50, blockSize: 36 }));
    const grown = result.current.reserve;
    act(() => result.current.replaceReserve());
    report(entry(trigger, { inlineSize: 50, blockSize: 36 }));

    expect([grown, result.current.reserve]).toEqual([70, 50]);
  });

  it('ignores More\'s size while only More shows', () => {
    collapsed = true;
    const { result } = setup();

    report(entry(trigger, { inlineSize: 200, blockSize: 36 }));

    expect(result.current.reserve).toBe(0);
  });

  it('leaves an item with no box out of the sizes it lays out from, as 0', () => {
    const { result } = setup();

    report(entry(items[0].el, { inlineSize: 0, blockSize: 0 }));

    expect([result.current.sizes.get('a'), result.current.rowLock]).toEqual([0, 0]);
  });

  it('forgets the sizes of items that are gone when it observes again', () => {
    const { result } = setup();
    report(...items.map(item => entry(item.el, { inlineSize: 80, blockSize: 36 })));

    act(() => result.current.observe(items.slice(0, 2)));

    expect([...result.current.sizes.keys()]).toEqual(['a', 'b']);
  });

  it('keeps an item\'s size under its new id when it is renamed on the same element', () => {
    const { result } = setup();
    report(entry(items[0].el, { inlineSize: 80, blockSize: 36 }));

    act(() => result.current.observe([{ id: 'renamed', el: items[0].el }]));

    expect([...result.current.sizes]).toEqual([['renamed', 80]]);
  });

  it('remeasure forgets every size and observes every element again', () => {
    const { result } = setup();
    report(
      entry(container, { inlineSize: 300, blockSize: 40 }, true),
      ...items.map(item => entry(item.el, { inlineSize: 80, blockSize: 36 })),
    );

    act(() => result.current.remeasure());

    expect([result.current.available, result.current.sizes.size, observer().targets.size]).toEqual([0, 0, 5]);
  });

  it('reads the band and the floor from the tokens, with fallbacks where styles aren\'t loaded', () => {
    const { result } = setup();
    const fallback = [result.current.band, result.current.floor];
    container.style.setProperty('--band', '24');
    container.style.setProperty('--floor', '48');

    act(() => result.current.readTokens(getComputedStyle(container)));

    expect([fallback, [result.current.band, result.current.floor]]).toEqual([[16, 64], [24, 48]]);
  });

  it('disconnects its observers on stop', () => {
    const { result } = setup();

    act(() => result.current.stop());

    expect(observer().disconnected).toBe(true);
  });
});
