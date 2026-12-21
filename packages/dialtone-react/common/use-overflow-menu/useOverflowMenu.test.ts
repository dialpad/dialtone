import { act, renderHook } from '@testing-library/react';
import {
  useOverflowMenu,
  type OverflowMenuDropdown,
  type OverflowMenuLayout,
  type OverflowMenuOptions,
} from './useOverflowMenu';

// dialtone-vue has no test file of its own for this composable: its behaviour is covered through DtTabGroup's menu
// tests (TabGroupMenu.test.tsx). These test the hook directly, with a group's pieces stood in by plain elements.
describe('useOverflowMenu', () => {
  let container: HTMLElement;
  let wrapper: HTMLElement;
  let trigger: HTMLButtonElement;
  let menu: HTMLElement;
  let layout: OverflowMenuLayout;
  let vertical: boolean;
  let appendTo: string | undefined;
  let onHome: ReturnType<typeof vi.fn>;
  let onRove: ReturnType<typeof vi.fn>;
  let dropdown: OverflowMenuDropdown;

  const options = (): OverflowMenuOptions => ({
    container,
    wrapper,
    dropdown: { current: dropdown },
    layout: () => layout,
    triggerButton: () => trigger,
    isVertical: () => vertical,
    appendTo: () => appendTo,
    name: 'DtTest',
    isRow: el => el.getAttribute('role') === 'menuitem',
    rowItemId: el => el.getAttribute('data-id') ?? undefined,
    rowId: id => `row-${id}`,
    focusItem: () => {},
    hasItem: () => true,
    selectedId: () => null,
    onHome: onHome as unknown as () => void,
    onRove: onRove as unknown as (id: string) => void,
  });

  const setup = () => renderHook(() => useOverflowMenu(options()));
  const key = (name: string, extra: { target?: EventTarget | null; shiftKey?: boolean } = {}) => ({
    key: name,
    target: extra.target ?? trigger,
    shiftKey: extra.shiftKey ?? false,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
  });

  beforeEach(() => {
    container = document.body.appendChild(document.createElement('div'));
    wrapper = container.appendChild(document.createElement('div'));
    trigger = wrapper.appendChild(document.createElement('button'));
    menu = document.body.appendChild(document.createElement('div'));
    menu.setAttribute('role', 'menu');
    layout = { order: ['a', 'b', 'c'], visible: ['a', 'b'], menu: ['c'], overflow: true, collapsed: false };
    vertical = false;
    appendTo = undefined;
    onHome = vi.fn();
    onRove = vi.fn();
    dropdown = {
      popoverContentEl: menu,
      setHighlightId: vi.fn(),
      onHomeKey: vi.fn(),
      onEndKey: vi.fn(),
      highlightId: undefined,
      highlightIndex: -1,
      getItemIndex: () => undefined,
    };
  });

  afterEach(() => {
    container.remove();
    menu.remove();
  });

  it.each([
    [false, 'bottom-end', ['top-end']],
    [true, 'right-end', ['right-start', 'top']],
  ])('places the menu by the direction of the items (column: %s)', (isVertical, placement, fallbacks) => {
    vertical = isVertical;

    const { result } = setup();

    expect([result.current.defaultPlacement, result.current.defaultFallbackPlacements]).toEqual([placement, fallbacks]);
  });

  it('places the menu to the group\'s start side in a right-to-left group', () => {
    container.style.direction = 'rtl';
    const { result } = setup();

    act(() => result.current.setOpen(true));

    expect([result.current.open, result.current.defaultPlacement, menu.getAttribute('dir')])
      .toEqual([true, 'bottom-start', 'rtl']);
  });

  it('opens on Down or Up while closed, and keeps the page from scrolling', () => {
    const { result } = setup();
    const event = key('ArrowDown');

    act(() => result.current.onMenuKeydown(event));

    expect([result.current.open, event.preventDefault.mock.calls.length]).toEqual([true, 1]);
  });

  it('opens on the last row for Up, which DtDropdown starts on', () => {
    layout = { ...layout, menu: ['c', 'd'], order: ['a', 'b', 'c', 'd'] };
    const { result } = setup();

    act(() => result.current.onMenuKeydown(key('ArrowUp')));

    expect(result.current.initialHighlightId).toBe('row-d');
  });

  it('opens on no chosen row for Down, which DtDropdown starts on its own', () => {
    const { result } = setup();

    act(() => result.current.onMenuKeydown(key('ArrowDown')));

    expect(result.current.initialHighlightId).toBeUndefined();
  });

  it('opens on the selected row with openOnSelected, when that row is in the menu', () => {
    layout = { ...layout, menu: ['c', 'd'], order: ['a', 'b', 'c', 'd'] };
    const { result } = renderHook(() => useOverflowMenu({ ...options(), openOnSelected: true, selectedId: () => 'c' }));

    act(() => result.current.setOpen(true));

    expect(result.current.initialHighlightId).toBe('row-c');
  });

  it('opens on no chosen row with openOnSelected when the selected item shows in the row', () => {
    const { result } = renderHook(() => useOverflowMenu({ ...options(), openOnSelected: true, selectedId: () => 'a' }));

    act(() => result.current.setOpen(true));

    expect(result.current.initialHighlightId).toBeUndefined();
  });

  it('closes on Escape and focuses More', () => {
    const { result } = setup();
    act(() => result.current.setOpen(true));

    act(() => result.current.onMenuKeydown(key('Escape', { target: menu })));

    expect([result.current.open, document.activeElement === trigger]).toEqual([false, true]);
  });

  it('sends Shift+Tab from the menu back to More', () => {
    const { result } = setup();
    act(() => result.current.setOpen(true));
    const event = key('Tab', { target: menu, shiftKey: true });

    act(() => result.current.onMenuKeydown(event));

    expect([result.current.open, event.preventDefault.mock.calls.length, document.activeElement === trigger])
      .toEqual([false, 1, true]);
  });

  it('moves on from More for Tab in a menu in the body, to the first tab stop after More', () => {
    const after = document.body.appendChild(document.createElement('button'));
    const { result } = setup();
    act(() => result.current.setOpen(true));

    act(() => result.current.onMenuKeydown(key('Tab', { target: menu })));

    expect([result.current.open, document.activeElement === after]).toEqual([false, true]);
    after.remove();
  });

  it('keeps the menu next to More with appendTo parent', () => {
    appendTo = 'parent';
    const { result } = setup();

    act(() => result.current.setOpen(true));

    expect(result.current.inBody).toBe(false);
  });

  it('keeps the menu next to More inside a shadow root, and says so for appendTo body', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.appendChild(container);
    appendTo = 'body';
    const { result } = setup();

    act(() => result.current.setOpen(true));

    expect([result.current.inBody, warn.mock.calls.length]).toEqual([false, 1]);
    warn.mockRestore();
    host.remove();
  });

  it('gives a menu in the body the color mode of the section around the group', () => {
    const section = document.body.appendChild(document.createElement('section'));
    section.setAttribute('data-dt-mode', 'dark');
    section.appendChild(container);
    const { result } = setup();

    act(() => result.current.setOpen(true));

    expect(result.current.menuMode).toBe('dark');
    section.remove();
  });

  it('closes when focus leaves More\'s wrapper and the menu', () => {
    const { result } = setup();
    act(() => result.current.setOpen(true));
    const elsewhere = document.body.appendChild(document.createElement('button'));

    act(() => result.current.onWrapperFocusout({ relatedTarget: elsewhere }));

    expect(result.current.open).toBe(false);
    elsewhere.remove();
  });

  it('stays open when focus moves into the menu', () => {
    const { result } = setup();
    act(() => result.current.setOpen(true));

    act(() => result.current.onWrapperFocusout({ relatedTarget: menu }));

    expect(result.current.open).toBe(true);
  });

  it('moves from More to the first item for Right and to the last for Left', () => {
    const { result } = setup();
    const right = key('ArrowRight');
    const left = key('ArrowLeft');

    const handled = [result.current.onTriggerArrow(right), result.current.onTriggerArrow(left)];

    expect([handled, onRove.mock.calls]).toEqual([[true, true], [['a'], ['b']]]);
  });

  it('moves from More to the last item for Up in a column, and Down does nothing', () => {
    vertical = true;
    const { result } = setup();

    const handled = [result.current.onTriggerArrow(key('ArrowUp')), result.current.onTriggerArrow(key('ArrowDown'))];

    expect([handled, onRove.mock.calls]).toEqual([[true, false], [['b']]]);
  });

  it('sends Home on More to the row, and keeps End on More', () => {
    const { result } = setup();
    const end = key('End');

    const handled = [result.current.onTriggerArrow(key('Home')), result.current.onTriggerArrow(end)];

    expect([handled, onHome.mock.calls.length, end.preventDefault.mock.calls.length]).toEqual([[true, true], 1, 1]);
  });

  it('leaves the arrows alone when More is collapsed, or focus is not on More', () => {
    layout = { ...layout, collapsed: true };
    const { result } = setup();

    const handled = result.current.onTriggerArrow(key('ArrowRight'));
    layout = { ...layout, collapsed: false };

    expect([handled, result.current.onTriggerArrow(key('ArrowRight', { target: document.body }))]).toEqual([false, false]);
  });

  it('closes after a pick and focuses what the pick chose once the group has updated', () => {
    const { result } = setup();
    act(() => result.current.setOpen(true));
    const focusPicked = vi.fn();

    act(() => result.current.afterPick(null, focusPicked));

    expect([result.current.open, focusPicked.mock.calls.length]).toEqual([false, 1]);
  });

  it('swallows the repeats of a held key after a keyboard pick until it is released', () => {
    const { result } = setup();
    const repeat = () => new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });

    act(() => result.current.afterPick('Enter', () => {}));
    const held = repeat();
    document.body.dispatchEvent(held);
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }));
    const later = repeat();
    document.body.dispatchEvent(later);

    expect([held.defaultPrevented, later.defaultPrevented]).toEqual([true, false]);
  });

  it('stops swallowing on stop', () => {
    const { result } = setup();
    act(() => result.current.afterPick('Enter', () => {}));

    act(() => result.current.stop());
    const repeat = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
    document.body.dispatchEvent(repeat);

    expect(repeat.defaultPrevented).toBe(false);
  });

  it('puts focus back on More when it was in the menu as a new size closed it', () => {
    const row = menu.appendChild(document.createElement('div'));
    row.setAttribute('role', 'menuitem');
    row.setAttribute('data-id', 'c');
    row.tabIndex = -1;
    const { result } = setup();
    act(() => result.current.setOpen(true));
    row.focus();

    act(() => result.current.closeForRemeasure());
    trigger.blur();
    const focus = result.current.captureFocus(() => undefined);

    expect([result.current.open, focus]).toEqual([false, { trigger: true, refocus: true }]);
  });

  it('follows a row\'s item into the row: closes the menu and focuses it', () => {
    const row = menu.appendChild(document.createElement('div'));
    row.setAttribute('role', 'menuitem');
    row.setAttribute('data-id', 'c');
    row.tabIndex = -1;
    const focusItem = vi.fn();
    const { result } = renderHook(() => useOverflowMenu({ ...options(), focusItem }));
    act(() => result.current.setOpen(true));
    row.focus();
    const focus = result.current.captureFocus(() => undefined);

    act(() => result.current.followFocus(focus, { ...layout, visible: ['a', 'b', 'c'], menu: [] }));

    expect([focus, result.current.open, focusItem.mock.calls]).toEqual([{ row: 'c', rowIndex: 0 }, false, [['c']]]);
  });
});
