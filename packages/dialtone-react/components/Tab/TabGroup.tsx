import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
} from 'react';
import { cx, type ClassValue } from '../../common/cx';
import { devWarn } from '../../common/dev';
import { createOverflowRegistry } from '../../common/overflow-registry';
import type { SlotProp } from '../../common/slots';
import { useIndicatorAnimation, type IndicatorSnapshot } from '../../common/use-indicator-animation';
import { DtIconChevronDown, DtIconChevronRight } from '../../icons';
import { DtTabOverflow } from './TabOverflow';
import {
  DEFAULT_TAB_OVERFLOW_STATE,
  TabGroupContext,
  type TabGroupContextValue,
  type TabGroupState,
  type TabOverflowState,
  type TabRecord,
  type TabRegistryApi,
} from './TabGroupContext';
import { DtTabGroupMenu, type TabGroupLayoutEvent, type TabGroupMenuHandle, type TabOverflowMenuProps } from './modules/TabGroupMenu';
import { DtTabGroupScroll, type TabGroupScrollHandle } from './modules/TabGroupScroll';
import { tabDisabled, tabPanelId, type TabInfo } from './modules/TabOverflowMenuRow';
import {
  TAB_LIST_IMPORTANCE_MODIFIERS,
  TAB_LIST_SIZE_MODIFIERS,
  TAB_ORIENTATION_MODIFIERS,
  TAB_OVERFLOW_MENU_APPEND_TO_VALUES,
  TAB_OVERFLOW_MENU_PROPS,
  TAB_SPREAD_MODIFIERS,
  type TabActivationMode,
  type TabGroupKind,
  type TabListSize,
  type TabOrientation,
  type TabOverflow,
  type TabSpread,
} from './TabsConstants';

/** The event that asked for a tab change: a click on the tab list or a More menu row, or Enter or Space on them. */
export type DtTabGroupChangeEvent = MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>;

/** What `onChange` reports: the group's state after the change, as Vue's `change` event does. */
export type DtTabGroupChangePayload = TabGroupState;

/** Props for the tab list: any attribute or handler of a `<div>`, as Vue's `v-bind` object takes. */
export type DtTabListChildProps = HTMLAttributes<HTMLDivElement> & Record<string, unknown>;

/** What the `overflowTrigger` slot gets. */
export interface DtTabGroupOverflowScope {
  /** How many tabs are in the menu. */
  count: number;
  /** Whether the menu is open. */
  open: boolean;
  /**
   * The tabs in the menu, in written order, as `{ id, panelId, label, disabled }`; label is the tab's label prop, empty
   * for a tab named by its text. While More is hidden, count and hiddenTabs cover every tab, so More is measured at its
   * widest.
   */
  hiddenTabs: TabInfo[];
}

/** What the `overflowItem` slot gets. */
export interface DtTabGroupOverflowItemScope {
  /** The row's tab, as `{ id, panelId, label, disabled }`; label is the tab's label prop, empty for a tab named by its text. */
  tab: TabInfo;
}

/**
 * For overflow="menu": how the More menu looks and where it opens. Takes DtDropdown's maxHeight, maxWidth, placement,
 * fallbackPlacements (DtDropdown's physical placement names), padding, listClass and transition; the group owns the
 * rest, and any other key is ignored with a warning. scrollbar is on by default: a menu with more tabs than fit shows
 * the Dialtone scrollbar (DtDropdown's scrollbar); false keeps the native one. Unset, it follows the app's dropdown
 * switch (`DropdownScrollbarDefaultContext`) when the app provides true or false. appendTo is where the menu renders:
 * 'body' (the default) renders it in the page's body (inside a native dialog, in the dialog), so a container that
 * clips (overflow hidden or auto, a card, a dialog) doesn't cut it off; its rows then follow the page's content in the
 * reading order, while focus still moves from More into the menu and back, and the menu keeps the group's direction and
 * the color mode of a section around the group (useModeRegion, DtModeIsland), read as it opens. 'parent' keeps it in
 * More's wrapper, next to More in the reading order, for a group with no ancestor that clips. Inside a shadow root the
 * menu always renders in More's wrapper, so it keeps the shadow tree's tab order and styles ('body' there is ignored
 * with a warning); a container that clips inside the shadow root can then cut it off. Any other value is ignored with
 * a warning.
 */
export type DtTabGroupOverflowMenuProps = TabOverflowMenuProps & Record<string, unknown>;

interface DtTabGroupOwnProps {
  /** Identifies the tab group */
  label?: string;

  /** The id of the selected tab panel which should be displayed */
  selected?: string;

  /**
   * If true, disables the tab group
   * @values true, false
   */
  disabled?: boolean;

  /**
   * If true, applies borderless styles to the tab group
   * @values true, false
   */
  borderless?: boolean;

  /**
   * Controls how tabs distribute available space within the tab list.
   * @values none, grow, equal
   */
  spread?: TabSpread;

  /**
   * The orientation of the tab list
   * @values horizontal, vertical
   */
  orientation?: TabOrientation;

  /**
   * If provided, applies size styles to the tab group
   * @values 100, 200, 300, 400, 500
   */
  size?: TabListSize;

  /** Pass through classes, used to customize the tab list */
  tabsClass?: ClassValue;

  /**
   * Pass through classes, used to customize the tab list
   * @deprecated Use tabsClass
   */
  tabListClass?: ClassValue;

  /** Pass through props, used to customize the tab list */
  tabListChildProps?: DtTabListChildProps;

  /**
   * The visual style kind applied to tabs within this group.
   * Maps to specific DtButton kind/importance combinations for selected/unselected states.
   * @values default, muted
   */
  kind?: TabGroupKind;

  /**
   * If true, the selected tab renders with outlined importance instead of clear.
   * @values true, false
   */
  outlined?: boolean;

  /**
   * Controls whether tabs are selected on focus (auto) or on click/keypress (manual)
   * @values auto, manual
   */
  activationMode?: TabActivationMode;

  /**
   * If true, the selection indicator animates between tabs on click.
   * @values true, false
   */
  showIndicatorTransition?: boolean;

  /**
   * What happens when the tabs don't fit. Unset, the group behaves as it always has, as `wrap` does: tabs wrap onto
   * more rows (one row with `spread`), and a vertical column grows. `scroll` keeps one row or column that scrolls,
   * with edge fades. `menu` moves the tabs that don't fit into a More menu.
   * @values wrap, scroll, menu
   */
  overflow?: TabOverflow;

  /** For overflow="menu": how the More menu looks and where it opens (see `DtTabGroupOverflowMenuProps`). */
  overflowMenuProps?: DtTabGroupOverflowMenuProps;

  /** Additional class name for the More trigger's container (the `overflowTrigger` slot), for overflow="menu". */
  overflowClass?: ClassValue;

  /** Additional class name for a More menu row's content (the `overflowItem` slot), for overflow="menu". */
  overflowItemClass?: ClassValue;

  /** Slot for Tabs */
  tabs?: ReactNode;

  /**
   * Vue's `#overflow` slot (a prop here, since `overflow` is the mode): your own More trigger, for overflow="menu": one
   * DtTabOverflow. Leave it out for "More" with a chevron.
   */
  overflowTrigger?: SlotProp<DtTabGroupOverflowScope>;

  /**
   * What a More menu row shows, instead of the tab's own slots. The row keeps its role, focus, link and activation.
   */
  overflowItem?: (scope: DtTabGroupOverflowItemScope) => ReactNode;

  /** Default slot for Panel */
  children?: ReactNode;

  /** Change tab event with the arguments: selected id of the current tab and disabled value */
  onChange?: (payload: DtTabGroupChangePayload) => void;

  /**
   * Before change tab event, useful to perform validations and prevent changing tabs if necessary.
   * Receives the originating event (call `event.preventDefault()` to cancel the change) and the target tab's panel id
   * as `selected`. Emitted only for a click or an Enter/Space selection. With `activationMode="auto"`, arrow, Home and
   * End select the focused tab without emitting it, so those changes can't be cancelled (only `onChange` fires).
   */
  onBeforeChange?: (event: DtTabGroupChangeEvent, payload: { selected: string }) => void;

  /** The root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

export type DtTabGroupProps = DtTabGroupOwnProps & Omit<HTMLAttributes<HTMLDivElement>, keyof DtTabGroupOwnProps>;

interface TabItem {
  context: HTMLElement;
  panelId: string | undefined;
  tabId: string | undefined;
  isSelected: boolean;
  isDisabled: boolean;
}

const modifierOf = (modifiers: Readonly<Record<string, string>>, key: string) =>
  (Object.hasOwn(modifiers, key) ? modifiers[key] : undefined);

// Why the group ignores an overflowMenuProps entry, or null when it passes the entry on.
function menuPropProblem (key: string, value: unknown): string | null {
  if (key === 'appendTo' && !(TAB_OVERFLOW_MENU_APPEND_TO_VALUES as readonly unknown[]).includes(value)) {
    const values = TAB_OVERFLOW_MENU_APPEND_TO_VALUES.map(v => `'${v}'`).join(' or ');
    return `overflowMenuProps.appendTo takes only ${values} and is ignored.`;
  }
  return (TAB_OVERFLOW_MENU_PROPS as readonly string[]).includes(key)
    ? null
    : `overflowMenuProps.${key} isn't supported and is ignored.`;
}

/**
 * The tablist and its panels: selection, keyboard, and what happens when the tabs don't fit (`overflow`: `scroll` or
 * `menu`).
 * @see https://dialtone.dialpad.com/components/tabs.html
 */
export function DtTabGroup ({
  label = '',
  selected = '',
  disabled = false,
  borderless = false,
  spread = 'none',
  orientation = 'horizontal',
  size = 300,
  tabsClass = '',
  tabListClass,
  tabListChildProps = {},
  kind = 'default',
  outlined = false,
  activationMode = 'manual',
  showIndicatorTransition = true,
  overflow,
  overflowMenuProps = {},
  overflowClass = '',
  overflowItemClass = '',
  tabs,
  overflowTrigger,
  overflowItem,
  children,
  className,
  onChange,
  onBeforeChange,
  ref,
  ...attrs
}: DtTabGroupProps) {
  const [tabList, setTabList] = useState<HTMLDivElement | null>(null);
  // The tablist as the registry reads it, current as soon as it mounts (the state above follows one render later).
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const setTabListElement = useCallback((el: HTMLDivElement | null) => {
    tabListRef.current = el;
    setTabList(el);
  }, []);
  const hasHorizontalUnderline = orientation === 'horizontal' && !outlined && kind !== 'muted';
  const indicator = useIndicatorAnimation(tabList, '--tab-indicator-duration', '--tab-indicator-easing');
  const isScroll = overflow === 'scroll';
  const isMenu = overflow === 'menu';
  const scrollerRef = useRef<TabGroupScrollHandle | null>(null);
  const menuRef = useRef<TabGroupMenuHandle | null>(null);

  // The displayed panel: the `selected` prop, a tab mounted `selected`, or the user's choice, whichever came last.
  const [selectedPanel, setSelectedPanel] = useState(selected);
  const [focusedTabId, setFocusedTabId] = useState<string | null>(null);
  // Vue's `selected` watcher: a new `selected` prop overrides the current selection and resets the roving tabindex.
  const [prevSelected, setPrevSelected] = useState(selected);
  if (selected !== prevSelected) {
    setPrevSelected(selected);
    setSelectedPanel(selected);
    setFocusedTabId(null);
  }

  // The DtTabs that registered with this group. Not state: a parent that re-creates the tabs on each render would
  // otherwise re-render the group on every registration, and loop.
  const registryRef = useRef(createOverflowRegistry<TabRecord>());
  const registry = registryRef.current;

  // Each unsupported key warns once: an inline object is a new object on every parent render.
  const warnedMenuProps = useRef(new Set<string>());
  for (const [key, entry] of Object.entries(overflowMenuProps ?? {})) {
    const problem = warnedMenuProps.current.has(key) ? null : menuPropProblem(key, entry);
    if (!problem) continue;
    warnedMenuProps.current.add(key);
    devWarn(`DtTabGroup: ${problem}`);
  }
  const allowedOverflowMenuProps = (() => {
    const allowed: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(overflowMenuProps ?? {})) {
      if (!menuPropProblem(key, value)) allowed[key] = value;
    }
    return allowed as TabOverflowMenuProps;
  })();

  // spread keeps one row, so an explicit overflow="wrap" can't wrap it.
  const hasSpreadWrapConflict = overflow === 'wrap' && spread !== 'none' && orientation !== 'vertical';
  const warnedSpreadConflict = useRef(false);
  if (hasSpreadWrapConflict && !warnedSpreadConflict.current) {
    warnedSpreadConflict.current = true;
    devWarn('DtTabGroup: spread keeps one row, so overflow="wrap" has no effect with it.');
  }

  // overflow="menu": what the layout decided. Read by DtTab through the overflow context. `menuState` is the latest,
  // for the key handlers.
  const [menuLayout, setMenuLayout] = useState({
    laidOut: false,
    visible: [] as string[],
    hidden: {} as Record<string, true>,
    positions: {} as TabOverflowState['positions'],
    truncate: null as TabOverflowState['truncate'],
  });
  const menuLayoutRef = useRef(menuLayout);
  menuLayoutRef.current = menuLayout;

  const groupContext = useMemo<TabGroupState>(() => ({
    selected: selectedPanel,
    disabled,
    size,
    kind,
    outlined,
    orientation,
    spread,
    focusedTabId,
  }), [selectedPanel, disabled, size, kind, outlined, orientation, spread, focusedTabId]);

  // The tabs in the tablist, in DOM order, as the records the tabs registered.
  const getMenuTabs = (): TabRecord[] =>
    registry.items(tabListRef.current, el => el.getAttribute('role') === 'tab');

  // The registered tabs inside the tablist, in DOM order. Read from each tab's rendered element, so the records match
  // what's on screen, including attributes passed through to the tab.
  const getTabChildren = (): TabItem[] => getMenuTabs().map(({ el }) => ({
    context: el as HTMLElement,
    panelId: el?.getAttribute('aria-controls')?.replace('dt-panel-', ''),
    tabId: el?.getAttribute('id')?.replace('dt-tab-', ''),
    isSelected: el?.getAttribute('aria-selected') === 'true',
    isDisabled: el?.getAttribute('aria-disabled') === 'true',
  }));

  // In menu mode, the one tab Tab reaches: the focused tab if it's still in the row, else the selected one, else the
  // first enabled one, else the first. undefined until the menu's first layout; null when no tab is in the row.
  const menuTabStopId = (() => {
    if (!isMenu || !menuLayout.laidOut) return undefined;
    const visible = new Set(menuLayout.visible);
    const menuTabs = menuLayout.visible.length ? getMenuTabs() : [];
    if (focusedTabId && visible.has(focusedTabId)) return focusedTabId;
    const selectedTab = menuTabs.find(tab => tabPanelId(tab) === selectedPanel && visible.has(tab.id));
    if (selectedTab) return selectedTab.id;
    const byId = new Map(menuTabs.map(tab => [tab.id, tab]));
    return menuLayout.visible.find(id => byId.has(id) && !tabDisabled(byId.get(id) as TabRecord)) ??
      menuLayout.visible[0] ?? null;
  })();

  // Read by DtTab in overflow="menu" only. Kept out of groupContext, which `onChange` reports.
  const overflowContext = useMemo<TabOverflowState>(() => (isMenu
    ? {
        menu: true,
        hidden: menuLayout.hidden,
        truncate: menuLayout.truncate,
        positions: menuLayout.positions,
        tabStopId: menuTabStopId,
      }
    : DEFAULT_TAB_OVERFLOW_STATE),
  [isMenu, menuLayout.hidden, menuLayout.truncate, menuLayout.positions, menuTabStopId]);

  // Back to menu later, the tab stop follows the usual rule until the new menu's first layout.
  useLayoutEffect(() => {
    if (isMenu) return;
    setMenuLayout(previous => (previous.laidOut
      ? { laidOut: false, visible: [], hidden: {}, positions: {}, truncate: null }
      : previous));
  }, [isMenu]);

  // The registry isn't reactive, and nothing the group renders reads it: only the menu's rows follow it. One refresh
  // for every tab that registers or leaves before it runs.
  const menuRefreshQueued = useRef(false);
  const onMenuRegistryChange = useCallback(() => {
    menuRef.current?.registryChanged();
    if (menuRefreshQueued.current) return;
    menuRefreshQueued.current = true;
    queueMicrotask(() => {
      menuRefreshQueued.current = false;
      menuRef.current?.refresh();
    });
  }, []);
  const isMenuRef = useRef(isMenu);
  isMenuRef.current = isMenu;
  const tabRegistry = useMemo<TabRegistryApi>(() => ({
    register: tab => {
      registryRef.current.register(tab);
      if (isMenuRef.current) onMenuRegistryChange();
    },
    // A tab leaving through a transition stays in the registry until its element is gone.
    unregister: tab => {
      if (registryRef.current.unregister(tab) && isMenuRef.current) onMenuRegistryChange();
    },
    changed: () => {
      if (!isMenuRef.current) return;
      onMenuRegistryChange();
      // Called from a tab's layout effect while the menu's handle is detached (a layout pass clears and re-sets it),
      // the call above can miss it: once the pass is done, it reaches the menu and the rows re-render.
      queueMicrotask(() => menuRef.current?.registryChanged());
    },
  }), [onMenuRegistryChange]);

  const getSelectedTabElement = () => registry.all()
    .map(tab => tab.el)
    .find(el => el?.nodeType === Node.ELEMENT_NODE && el.getAttribute('aria-selected') === 'true' &&
      tabListRef.current?.contains(el)) as HTMLElement | undefined;

  // A new selection, from a pick or from outside, before the next paint: scroll mode scrolls it into view. (Menu mode
  // re-decides the row from cached sizes in its own update.)
  const selectionMounted = useRef(false);
  useLayoutEffect(() => {
    if (!selectionMounted.current) {
      selectionMounted.current = true;
      return;
    }
    if (isScroll) scrollerRef.current?.reveal(getSelectedTabElement());
  }, [selectedPanel]);

  const setFocus = useCallback((focusId: string | null) => setFocusedTabId(focusId), []);
  const contextValue = useMemo<TabGroupContextValue>(
    () => ({ groupContext, setFocus, setSelected: setSelectedPanel, tabRegistry, overflowContext }),
    [groupContext, setFocus, tabRegistry, overflowContext],
  );

  // Vue animates on $nextTick, once the new selection is in the DOM: the pending animation waits for that commit.
  const pendingAnimation = useRef<{ old: IndicatorSnapshot; newEl: HTMLElement } | null>(null);
  useLayoutEffect(() => {
    const pending = pendingAnimation.current;
    if (!pending) return;
    pendingAnimation.current = null;
    const { old, newEl } = pending;
    // The new tab can be gone by the time the selection commits (a changed tab list).
    if (!tabList?.contains(newEl)) return;

    let hideProps: Keyframe = { backgroundColor: 'transparent' };
    let indicatorExtra: Keyframe = {};
    let pseudoElement: '::before' | '::after' = '::after';

    if (outlined) {
      hideProps = { borderColor: 'transparent', backgroundColor: 'transparent' };
      indicatorExtra = { boxShadow: `inset 0 0 0 ${old.style.borderWidth} ${old.style.borderColor}` };
      pseudoElement = '::before';
    } else if (kind === 'muted') {
      indicatorExtra = { backgroundColor: old.style.backgroundColor };
      pseudoElement = '::before';
    }

    indicator.animate({
      oldRect: old.rect,
      newEl,
      orientation,
      checkRowOverlap: orientation === 'horizontal',
      hideProps,
      indicatorExtra,
      pseudoElement,
    });
  });

  const emitChange = (item: TabItem) => {
    // Vue emits its provide object after the change: the new panel, and the tab that was just focused.
    onChange?.({ ...groupContext, selected: item.panelId ?? '', focusedTabId: item.tabId ?? null });
  };

  const transitionIndicator = (panelId: string, newContext: HTMLElement | null) => {
    if (!newContext || !showIndicatorTransition) {
      setSelectedPanel(panelId);
      return;
    }
    const old = indicator.snapshot(getSelectedTabElement());
    setSelectedPanel(panelId);
    if (old) pendingAnimation.current = { old, newEl: newContext };
  };

  // In scroll mode, focus without the browser's own scrolling, which can move the page, then scroll the viewport.
  const focusTab = (el: HTMLElement) => {
    if (!isScroll && !isMenu) {
      el.focus();
      return;
    }
    el.focus({ preventScroll: true });
    scrollerRef.current?.reveal(el);
  };

  // A tab can be added, removed or moved without this group re-rendering (by a wrapper inside the tabs slot), so each
  // key or click reads the tabs again. In menu mode, keys rove over the tabs in the row, then More.
  const getTabItems = (): TabItem[] => {
    const items = getTabChildren();
    const hidden = menuLayoutRef.current.hidden;
    return isMenu ? items.filter(item => !Object.hasOwn(hidden, item.tabId as string)) : items;
  };

  // The focused tab, or else the selected one, or else the first.
  const getFocusedTabIndex = (items: TabItem[]) => {
    if (!items.length) return -1;
    const index = items.findIndex(item => (focusedTabId ? item.tabId === focusedTabId : item.isSelected));
    return index === -1 ? 0 : index;
  };

  const selectFocusOnTab = (items: TabItem[], index: number) => {
    const item = items[index];
    focusTab(item.context);
    if (activationMode === 'auto' && !item.isDisabled) {
      indicator.cancel();
      setSelectedPanel(item.panelId ?? '');
      emitChange(item);
    }
  };

  // With More showing, the arrow cycle ends at More: past either end of the row, focus goes to More (selecting
  // nothing), and More's own arrows come back (TabGroupMenu). A disabled group's More can't take focus: the row wraps.
  const navigate = (direction: 1 | -1) => {
    const items = getTabItems();
    const index = getFocusedTabIndex(items);
    if (index === -1) return;

    const pastEnd = direction === 1 ? index === items.length - 1 : index === 0;
    if (pastEnd && menuRef.current?.canFocusTrigger()) {
      menuRef.current.focusTrigger();
      return;
    }
    selectFocusOnTab(items, (index + direction + items.length) % items.length);
  };

  const selectTab = (event: DtTabGroupChangeEvent) => {
    const items = getTabItems();
    const tabEl = (event.target as Element).closest('[role="tab"]');
    const index = tabEl ? items.findIndex(item => item.context === tabEl) : getFocusedTabIndex(items);

    if (index === -1) return;
    const item = items[index];
    if (!item || item.isDisabled) return;
    if (selectedPanel === item.panelId) {
      if (isScroll) scrollerRef.current?.reveal(item.context);
      return;
    }

    const panelId = item.panelId ?? '';
    onBeforeChange?.(event, { selected: panelId });
    if (event.isDefaultPrevented() || event.nativeEvent.defaultPrevented) return;

    // Prevent keyboard defaults (Space scroll, Enter form submit) after confirming the tab change will proceed
    event.preventDefault();

    // Scroll first, so the indicator's slide starts from where the old tab is after the scroll.
    if (isScroll) scrollerRef.current?.reveal(item.context);
    transitionIndicator(panelId, item.context);
    focusTab(item.context);
    emitChange(item);
  };

  // A pick from the More menu runs as a click on the tab in the row does: the tab's own click listener, then
  // before-change, then the change. Either cancels it by preventing default. Returns false when canceled.
  const pickFromMenu = (tab: TabRecord, event: SyntheticEvent): boolean => {
    if (tabDisabled(tab)) return false;
    const panelId = tabPanelId(tab);
    tab.onClick?.(event);
    const prevented = () => event.isDefaultPrevented() || event.nativeEvent.defaultPrevented;
    // Like a click on the selected tab in the row: no change, so nothing to ask before.
    if (selectedPanel === panelId) return !prevented();
    // As in the row (selectTab), before-change runs even when the tab's own click was prevented.
    onBeforeChange?.(event as DtTabGroupChangeEvent, { selected: panelId });
    if (prevented()) return false;
    // No indicator slide: the picked tab joins the row where the layout puts it.
    indicator.cancel();
    setSelectedPanel(panelId);
    onChange?.({ ...groupContext, selected: panelId });
    return true;
  };

  const onMenuLayout = ({ order, visible, menu, truncate, selected: selectedId }: TabGroupLayoutEvent) => {
    const hidden = Object.fromEntries(menu.map(id => [id, true as const]));
    const positions = Object.fromEntries(order.map((id, i) => [id, { posinset: i + 1, setsize: order.length }]));
    const truncated = truncate && selectedId ? { id: selectedId, size: truncate } : null;
    const changed = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
    // The latest, for the key handlers that run before the next render.
    const next = {
      laidOut: true,
      visible: changed(menuLayoutRef.current.visible, visible) ? visible : menuLayoutRef.current.visible,
      hidden: changed(menuLayoutRef.current.hidden, hidden) ? hidden : menuLayoutRef.current.hidden,
      positions: changed(menuLayoutRef.current.positions, positions) ? positions : menuLayoutRef.current.positions,
      truncate: changed(menuLayoutRef.current.truncate, truncated) ? truncated : menuLayoutRef.current.truncate,
    };
    menuLayoutRef.current = next;
    setMenuLayout(previous => (
      previous.laidOut && previous.visible === next.visible && previous.hidden === next.hidden &&
      previous.positions === next.positions && previous.truncate === next.truncate
        ? previous
        : next
    ));
  };

  const onHomeButton = () => {
    const items = getTabItems();
    if (items.length) selectFocusOnTab(items, 0);
  };

  // An arrow on More back into the row: as an arrow onto that tab, with its activation.
  const onMenuRove = (id: string) => {
    const items = getTabItems();
    const index = items.findIndex(item => item.tabId === id);
    if (index !== -1) selectFocusOnTab(items, index);
  };

  // With More showing, End goes to More, the end of the arrow cycle, selecting nothing; to the last tab when More can't
  // take focus (a disabled group).
  const onEndButton = () => {
    const items = getTabItems();
    if (!items.length) return;
    if (menuRef.current?.canFocusTrigger()) {
      menuRef.current.focusTrigger();
      return;
    }
    selectFocusOnTab(items, items.length - 1);
  };

  // In scroll mode the arrow keys would also scroll the viewport natively, fighting the group's own scrolling.
  const preventScrollKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isScroll) event.preventDefault();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    switch (event.key) {
      case 'ArrowLeft':
        if (orientation === 'horizontal') {
          preventScrollKey(event);
          navigate(-1);
        }
        break;
      case 'ArrowRight':
        if (orientation === 'horizontal') {
          preventScrollKey(event);
          navigate(1);
        }
        break;
      case 'ArrowUp':
        if (orientation === 'vertical') {
          event.preventDefault();
          navigate(-1);
        }
        break;
      case 'ArrowDown':
        if (orientation === 'vertical') {
          event.preventDefault();
          navigate(1);
        }
        break;
      case 'Enter':
      case ' ':
        selectTab(event);
        break;
      case 'Home':
        event.preventDefault();
        onHomeButton();
        break;
      case 'End':
        event.preventDefault();
        onEndButton();
        break;
    }
    tabListChildProps.onKeyDown?.(event);
  };

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    selectTab(event);
    tabListChildProps.onClick?.(event);
  };

  const {
    className: childClassName,
    onKeyDown: _onKeyDown,
    onClick: _onClick,
    ...childProps
  } = tabListChildProps;

  // The tablist's classes, its mode's first: the same tablist renders alone, in the scroll viewport or in the menu's
  // head.
  const renderTabList = (modeClasses: ClassValue = '') => (
    <div
      {...childProps}
      ref={setTabListElement}
      className={cx(
        'd-tablist',
        modeClasses,
        modifierOf(TAB_LIST_SIZE_MODIFIERS, String(size)),
        modifierOf(TAB_ORIENTATION_MODIFIERS, orientation),
        orientation !== 'vertical' && modifierOf(TAB_SPREAD_MODIFIERS, spread),
        {
          'd-tablist--horizontal-underline': hasHorizontalUnderline,
          [TAB_LIST_IMPORTANCE_MODIFIERS.borderless]: borderless,
        },
        tabListClass ?? tabsClass,
        childClassName,
      )}
      role="tablist"
      aria-label={label}
      aria-orientation={orientation}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
    >
      {tabs}
    </div>
  );

  const renderOverflowTrigger = (scope: DtTabGroupOverflowScope): ReactNode => {
    if (overflowTrigger !== undefined) return typeof overflowTrigger === 'function' ? overflowTrigger(scope) : overflowTrigger;
    return (
      <DtTabOverflow
        endIcon={({ iconSize }) => (
          // Down in a row; toward the inline end in a column, where the menu opens.
          orientation === 'vertical'
            ? <DtIconChevronRight className="d-tablist__more-chevron" size={iconSize as never} />
            : <DtIconChevronDown className="d-tablist__more-chevron" size={iconSize as never} />
        )}
      />
    );
  };

  let tablist: ReactNode;
  if (isMenu) {
    tablist = (
      <DtTabGroupMenu
        ref={menuRef}
        orientation={orientation}
        getTabs={getMenuTabs}
        selectedPanelId={selectedPanel}
        spread={spread}
        size={size}
        disabled={disabled}
        groupLabel={label}
        menuProps={allowedOverflowMenuProps}
        itemClass={overflowItemClass}
        overflowClass={overflowClass}
        pick={pickFromMenu}
        focusTab={tab => { if (tab.el) focusTab(tab.el); }}
        onLayout={onMenuLayout}
        onHome={onHomeButton}
        onRove={onMenuRove}
        overflow={renderOverflowTrigger}
        item={overflowItem}
      >
        {({ collapsed }) => renderTabList(['d-tablist--overflow-menu', { 'd-tablist--overflow-collapsed': collapsed }])}
      </DtTabGroupMenu>
    );
  } else if (isScroll) {
    tablist = (
      <DtTabGroupScroll
        ref={scrollerRef}
        orientation={orientation}
        selectedTab={getSelectedTabElement}
        hostClass={{ 'd-tablist__scroll--no-border': borderless }}
      >
        {renderTabList('d-tablist--overflow-scroll')}
      </DtTabGroupScroll>
    );
  } else {
    tablist = renderTabList();
  }

  return (
    <TabGroupContext.Provider value={contextValue}>
      <div
        data-qa="dt-tab-group"
        className={cx('d-tab-neux', { 'd-tab-neux--vertical': orientation === 'vertical' }, className)}
        {...attrs}
        ref={ref}
      >
        {tablist}
        {children}
      </div>
    </TabGroupContext.Provider>
  );
}
