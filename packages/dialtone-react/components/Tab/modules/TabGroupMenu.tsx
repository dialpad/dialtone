import {
  useCallback,
  useContext,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
} from 'react';
import { cx, type ClassValue } from '../../../common/cx';
import { useI18n } from '../../../common/localization';
import { layoutOverflow, type OverflowMemo } from '../../../common/overflow-layout';
import { useOverflowMeasure } from '../../../common/use-overflow-measure';
import { useOverflowMenu, type OverflowMenuLayout } from '../../../common/use-overflow-menu';
import { DropdownScrollbarDefaultContext, DtDropdown, type DtDropdownHandle } from '../../Dropdown';
import { resolveMenuScrollbar } from '../../Dropdown/dropdown_scrollbar_default';
import { TabOverflowTriggerContext, type TabOverflowTrigger, type TabRecord } from '../TabGroupContext';
import type { TabListSize, TabOrientation, TabSpread } from '../TabsConstants';
import {
  DtTabOverflowMenuRow,
  plainMessage,
  readVisibleText,
  rowId,
  tabDisabled,
  tabName,
  tabPanelId,
  tabRecord,
  type TabInfo,
} from './TabOverflowMenuRow';

// Internal to DtTabGroup: rendered only when `overflow` is `menu`. It measures the tabs and More (useOverflowMeasure),
// decides which tabs show (overflowLayout), and owns the More menu (useOverflowMenu). The group keeps selection, focus
// and events.

// The open menu fits the viewport: a non-modal DtPopover doesn't clamp its own height.
const DEFAULT_MAX_HEIGHT = 'min(var(--dt-layout-500), calc(50dvh - var(--dt-layout-50)))';
const DEFAULT_MAX_WIDTH = 'min(var(--dt-layout-500), calc(100dvw - var(--dt-spacing-200) * 2))';
// Read from the tokens at mount, with this fallback where styles aren't loaded (tests, server render).
const FALLBACK_MENU_OFFSET = 13;

interface MenuLayout extends OverflowMenuLayout {
  pinned: string | null;
  truncate: number;
}

const EMPTY_LAYOUT: MenuLayout = {
  order: [], visible: [], menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
};

/** What the group reads of an `overflowMenuProps` that passed its allowlist. */
export interface TabOverflowMenuProps {
  maxHeight?: string;
  maxWidth?: string;
  placement?: string;
  fallbackPlacements?: string[];
  padding?: 'none' | 'small' | 'large';
  listClass?: ClassValue;
  transition?: string;
  scrollbar?: boolean;
  appendTo?: 'body' | 'parent';
}

/** What the group tells itself about a new layout. */
export interface TabGroupLayoutEvent {
  order: string[];
  visible: string[];
  menu: string[];
  truncate: number;
  selected: string | null;
}

/** What the group calls on the menu: Vue's exposed members. */
export interface TabGroupMenuHandle {
  refresh: () => void;
  focusTrigger: () => void;
  canFocusTrigger: () => boolean;
  registryChanged: () => void;
}

export interface DtTabGroupMenuProps {
  /** 'horizontal' or 'vertical' */
  orientation?: TabOrientation;
  /** The registered DtTabs inside the tablist, in written order. */
  getTabs: () => TabRecord[];
  /** The selected tab's panel id. */
  selectedPanelId?: string;
  spread?: TabSpread;
  size?: TabListSize;
  disabled?: boolean;
  /** The group's label, for the collapsed trigger's name. */
  groupLabel?: string;
  /** The allowlisted overflowMenuProps. */
  menuProps?: TabOverflowMenuProps;
  itemClass?: ClassValue;
  overflowClass?: ClassValue;
  /** Picks a tab from the menu: runs before-change and the selection. Returns false when before-change canceled it. */
  pick: (tab: TabRecord, event: SyntheticEvent) => boolean;
  /** Focuses a tab without scrolling the page. */
  focusTab: (tab: TabRecord) => void;
  onLayout: (layout: TabGroupLayoutEvent) => void;
  onHome: () => void;
  onRove: (id: string) => void;
  /** The tablist, which the head's block size is locked around. */
  children: (scope: { collapsed: boolean }) => ReactNode;
  /** The More trigger. */
  overflow: (scope: { count: number; open: boolean; hiddenTabs: TabInfo[] }) => ReactNode;
  /** What a More menu row shows, instead of the tab's own slots. */
  item?: ((scope: { tab: TabInfo }) => ReactNode) | null;
  ref?: Ref<TabGroupMenuHandle>;
}

const isRow = (el: Element | null | undefined) => el?.getAttribute?.('data-qa') === 'dt-tab-overflow-item';
const isLinkRow = (row: Element | null | undefined) => row?.tagName === 'A' && row.hasAttribute('href');
const hasModifier = (event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

export function DtTabGroupMenu ({
  orientation = 'horizontal',
  getTabs,
  selectedPanelId = '',
  spread = 'none',
  size = 300,
  disabled = false,
  groupLabel = '',
  menuProps = {},
  itemClass = '',
  overflowClass = '',
  pick,
  focusTab,
  onLayout,
  onHome,
  onRove,
  children,
  overflow,
  item = null,
  ref,
}: DtTabGroupMenuProps) {
  const i18n = useI18n();
  const headRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const [moreEl, setMoreEl] = useState<HTMLDivElement | null>(null);
  // A stable callback ref: an inline one is detached and attached on every render, and its state update loops.
  const setMoreWrapper = useCallback((el: HTMLDivElement | null) => {
    moreRef.current = el;
    setMoreEl(el);
  }, []);
  const dropdownRef = useRef<DtDropdownHandle | null>(null);
  const menuId = `dt-tab-overflow-menu-${useId()}`;
  const [pending, setPending] = useState(true);
  const [columnMenuOffset, setColumnMenuOffset] = useState(FALLBACK_MENU_OFFSET);
  const [layout, setLayoutState] = useState<MenuLayout>(EMPTY_LAYOUT);
  const layoutRef = useRef<MenuLayout>(EMPTY_LAYOUT);
  const setLayout = (next: MenuLayout) => {
    layoutRef.current = next;
    setLayoutState(next);
  };
  const isVertical = orientation === 'vertical';

  // The latest props, for the callbacks that observers, listeners and timers hold.
  const propsRef = useRef({ orientation, getTabs, selectedPanelId, spread, size, disabled, groupLabel, menuProps,
    pick, focusTab, onLayout, onHome, onRove });
  propsRef.current = { orientation, getTabs, selectedPanelId, spread, size, disabled, groupLabel, menuProps, pick,
    focusTab, onLayout, onHome, onRove };
  const props = () => propsRef.current;

  // By class, not data-qa: a consumer's data-qa on DtTabOverflow replaces its own, while a class merges.
  const triggerButton = () => moreRef.current?.querySelector<HTMLElement>('.d-tablist__more');

  // The registry isn't reactive: a parent that re-creates the tabs on each render would re-render the group on every
  // registration, and loop. A row acting (click, Enter, Space, the focus after a pick) reads its tab here, from the
  // tabs mounted now.
  const tabsById = () => new Map(props().getTabs().map(tab => [tab.id, tab]));
  const selectedTabId = (tabs: TabRecord[] = props().getTabs()) =>
    tabs.find(tab => tabPanelId(tab) === props().selectedPanelId)?.id ?? null;

  const menu = useOverflowMenu({
    get container () { return headRef.current; },
    get wrapper () { return moreRef.current; },
    dropdown: dropdownRef,
    layout: () => layoutRef.current,
    triggerButton,
    isVertical: () => props().orientation === 'vertical',
    // overflowMenuProps.appendTo: TabGroup passes only 'parent' or 'body'.
    appendTo: () => props().menuProps.appendTo,
    name: 'DtTabGroup',
    isRow,
    rowItemId: el => (el as HTMLElement).dataset.tabId,
    rowId,
    focusItem: id => {
      const tab = tabsById().get(id);
      if (tab) props().focusTab(tab);
    },
    hasItem: id => tabsById().has(id),
    selectedId: () => selectedTabId(),
    // More's arrows back into the row run as the row's own do (DtTabGroup's navigate): Home in the row, with its
    // activation; an arrow onto a tab, which DtTabGroup focuses and, with automatic activation, selects.
    onHome: () => props().onHome(),
    onRove: id => props().onRove(id),
  });
  const { open } = menu;

  // What DtTabOverflow reads.
  const [triggerState, setTriggerState] = useState({
    count: 0,
    collapsedName: '',
    // When only More shows, the default trigger shows the selected tab's label.
    collapsedText: '',
    // ...and the selected tab itself, whose start icon the default trigger shows too.
    collapsedTab: null as TabRecord | null,
  });
  const patchTrigger = (patch: Partial<typeof triggerState>) => {
    setTriggerState(previous => {
      const changed = (Object.keys(patch) as (keyof typeof patch)[]).some(key => previous[key] !== patch[key]);
      return changed ? { ...previous, ...patch } : previous;
    });
  };
  // aria-controls names the menu by the id it has, the server's after hydration.
  const [controls, setControls] = useState(menuId);
  useLayoutEffect(() => {
    if (open) setControls(menu.menuEl()?.id || menuId);
  }, [open, menuId, menu]);

  const latestMenu = useRef({ open, setOpen: menu.setOpen });
  latestMenu.current = { open, setOpen: menu.setOpen };
  const toggle = useCallback(() => {
    if (!propsRef.current.disabled) latestMenu.current.setOpen(!latestMenu.current.open);
  }, []);
  const trigger = useMemo<TabOverflowTrigger>(() => ({
    ...triggerState, open, size, disabled, controls, pending, toggle,
  }), [triggerState, open, size, disabled, controls, pending, toggle]);

  const measure = useOverflowMeasure({
    get container () { return headRef.current; },
    get trigger () { return moreRef.current; },
    // The tablist.
    list: () => headRef.current?.firstElementChild,
    items: () => props().getTabs().map(tab => ({ id: tab.id, el: tab.el as HTMLElement })),
    isVertical: () => props().orientation === 'vertical',
    isOverflowing: () => layoutRef.current.overflow,
    isCollapsed: () => layoutRef.current.collapsed,
    // With spread, a tab's content can change size while its grown box doesn't.
    observesContent: () => props().spread !== 'none' && props().orientation !== 'vertical',
    // A grown (spread) or shortened (the truncated selected tab) tab's box isn't its natural size.
    sizedByContent: () => {
      const truncatedId = layoutRef.current.truncate ? selectedTabId() : null;
      return id => props().orientation !== 'vertical' && (props().spread !== 'none' || id === truncatedId);
    },
    tokens: { band: '--tablist-overflow-band', floor: '--tablist-overflow-floor' },
    name: 'DtTabGroup',
    onMeasured: () => apply(),
    onListChange: () => refresh(),
  });
  const { rowLock, columnLock } = measure;
  const memo = useRef<OverflowMemo | null>(null);
  // Enter was pressed on a link row: the browser's click that follows is a keyboard pick.
  const enterOnLinkRow = useRef(false);

  // Bumped by the group when a tab joins or leaves (registryChanged). Read only by the rows and hiddenTabs.
  const [registryVersion, setRegistryVersion] = useState(0);
  const registryChanged = useCallback(() => setRegistryVersion(version => version + 1), []);
  void registryVersion;
  const byId = tabsById();
  const menuTabs = layout.menu.map(id => byId.get(id)).filter((tab): tab is TabRecord => Boolean(tab));
  // While More is hidden it's measured for its reserve: like the count, the hidden tabs are then every tab, so a
  // trigger that shows something about them is measured at its widest.
  const hiddenTabs = layout.overflow
    ? menuTabs.map(tabRecord)
    : (layout.order.length
        ? layout.order.map(id => byId.get(id)).filter((tab): tab is TabRecord => Boolean(tab))
        : props().getTabs()).map(tabRecord);

  // The row's height lock: the tallest tab measured, so a tall tab moving into More doesn't make the row jump. It's
  // measured, not a per-size value: tab heights vary with icons, slot content and zoom.
  // A column's width lock, while tabs are in the menu: the column's width when every tab was in it, as without
  // overflow. Otherwise hiding a tab narrows the column, which resizes the hidden tabs measured at its width, and the
  // observer loops. Exact, not rounded: a fraction of a pixel's change inside the observer's callback is a loop too.
  // With More alone the column holds that width, so More's label ends in an ellipsis instead of widening the column.
  const lockStyle: CSSProperties | undefined = (() => {
    if (isVertical) {
      if (!layout.overflow || !columnLock) return undefined;
      const width = `${columnLock}px`;
      return layout.collapsed ? { inlineSize: width, minInlineSize: width } : { minInlineSize: width };
    }
    return rowLock ? { minBlockSize: `calc(${rowLock}px + var(--tablist-padding-bottom))` } : undefined;
  })();

  // The Dialtone scrollbar on the menu: the group's overflowMenuProps.scrollbar, else the app's dropdown switch when
  // it's provided as true or false, else on, as for the other components' own menus.
  const appScrollbar = useContext(DropdownScrollbarDefaultContext);
  const scrollbar = resolveMenuScrollbar(menuProps.scrollbar, appScrollbar);

  const placement = menuProps.placement || menu.defaultPlacement;
  // In a column the menu clears the divider (tabs.less); in a row, DtPopover's own offset.
  const menuOffset: [number, number] | undefined = isVertical && !menuProps.placement
    ? [0, columnMenuOffset]
    : undefined;
  const fallbackPlacements = menuProps.fallbackPlacements || menu.defaultFallbackPlacements;

  // ------------------------------------------------------------------ the layout

  function syncTrigger (tabs: TabRecord[], selected: string | null) {
    const current = layoutRef.current;
    const patch: Parameters<typeof patchTrigger>[0] = { count: current.overflow ? current.menu.length : tabs.length };
    if (current.collapsed) {
      const selectedTab = tabs.find(tab => tab.id === selected);
      const text = selectedTab
        ? (tabName(selectedTab) || readVisibleText(selectedTab.el?.querySelector('.d-btn__label') ?? selectedTab.el))
        : i18n.$t('DIALTONE_TAB_OVERFLOW_TRIGGER_TEXT');
      // A group with no label gets the name without it, not an empty field.
      const key = props().groupLabel
        ? 'DIALTONE_TAB_OVERFLOW_COLLAPSED_NAME'
        : 'DIALTONE_TAB_OVERFLOW_COLLAPSED_NAME_UNLABELED';
      patch.collapsedName = plainMessage(i18n.$t(key, { text, groupLabel: props().groupLabel, count: tabs.length }));
      patch.collapsedText = selectedTab ? text : '';
      patch.collapsedTab = selectedTab ?? null;
    } else {
      patch.collapsedName = '';
      patch.collapsedText = '';
      patch.collapsedTab = null;
    }
    patchTrigger(patch);
  }

  /** Decides the row from cached sizes. Runs in the observer's callback, and on a change that needs no measuring. */
  function apply (allTabs: TabRecord[] = props().getTabs()) {
    if (!measure.isMeasured(allTabs)) return;
    const { sizes, available, reserve, band, floor } = measure;
    // The tabs with a box: one the consumer hides is neither in the row nor in the menu.
    const tabs = allTabs.filter(tab => (sizes.get(tab.id) ?? 0) > 0);
    const order = tabs.map(tab => tab.id);
    const tablist = headRef.current?.firstElementChild;
    const vertical = props().orientation === 'vertical';
    const gap = tablist ? parseFloat(getComputedStyle(tablist)[vertical ? 'rowGap' : 'columnGap']) || 0 : 0;

    const selected = selectedTabId(tabs);
    const result = layoutOverflow({
      order,
      sizes,
      available,
      gap,
      reserve,
      band,
      floor,
      selected,
      spread: vertical ? 'none' : props().spread,
      canTruncate: !vertical,
      previous: memo.current,
      // Everything but the available size: the band only holds while none of it changes.
      context: [selected, order.map(id => `${id}:${sizes.get(id)}`).join(), props().spread, props().orientation,
        reserve, gap].join('|'),
    });
    memo.current = result.memo;

    const focus = menu.captureFocus(el => tabs.find(tab => tab.el === el)?.id);
    const next: MenuLayout = {
      order,
      visible: result.visible,
      menu: result.menu,
      overflow: result.overflow,
      pinned: result.pinned,
      collapsed: result.collapsed,
      truncate: result.truncate,
    };
    // The order is part of it: a reorder that keeps the same arrangement still moves the tabs' places in the set.
    const changed = JSON.stringify(next) !== JSON.stringify(layoutRef.current);
    if (changed) setLayout(next);
    setPending(false);
    syncTrigger(tabs, selected);
    if (changed) {
      props().onLayout({ order, visible: result.visible, menu: result.menu, truncate: result.truncate, selected });
    }
    // Focus follows a new layout. An unchanged one moves nothing, which also keeps this from looping: the group
    // refreshes after every render, and following focus renders again.
    if (changed || focus.refocus) menu.followFocus(focus, next);
  }

  // Changes the observer doesn't see: the selection, the tab set or order, spread, orientation.
  function refresh () {
    const tabs = props().getTabs();
    measure.observe(tabs.map(tab => ({ id: tab.id, el: tab.el as HTMLElement })));
    apply(tabs);
  }

  // As on mount: every tab in the row (or column), and no layout until the observer measures it again. The cached
  // sizes are for the old size or orientation, so a layout from them (on the next update) would hide tabs again at
  // once.
  function showEveryTab () {
    const tabs = props().getTabs();
    const order = tabs.map(tab => tab.id);
    measure.remeasure();
    setLayout({ ...EMPTY_LAYOUT, order, visible: order });
    // More follows the layout: from More alone, it's measured again as More, not at the selected tab's label.
    syncTrigger(tabs, selectedTabId(tabs));
    props().onLayout({ order, visible: order, menu: [], truncate: 0, selected: selectedTabId(tabs) });
  }

  // ------------------------------------------------------------------ the menu

  // A disabled group's menu closes.
  useLayoutEffect(() => {
    if (disabled) latestMenu.current.setOpen(false);
  }, [disabled]);

  // More's reserve holds within one size and orientation; a new one measures More afresh, at the total count.
  const previousShape = useRef({ size, orientation });
  const onShapeChange = useEffectEvent(() => {
    const previous = previousShape.current;
    if (previous.size === size && previous.orientation === orientation) return;
    previousShape.current = { size, orientation };
    // The menu's rows can go while the group remeasures (a column shows every tab): it closes.
    menu.closeForRemeasure();
    measure.replaceReserve();
    memo.current = null;
    patchTrigger({ count: props().getTabs().length });
    // A column is measured with every tab in it, as on mount, so its width lock is its width without overflow. So is
    // a row where only More shows: More alone takes the row, so it can't be measured for the new reserve until it's
    // back. And any group that changes orientation: its cached sizes are on the other axis.
    if (orientation === 'vertical' || layoutRef.current.collapsed || orientation !== previous.orientation) {
      showEveryTab();
    }
  });
  useLayoutEffect(() => {
    onShapeChange();
  }, [size, orientation]);

  // The tabs slot renders here, so a keyed reorder or a new tab set updates this component, not the group. Not on
  // mount: the mount effect below starts the measuring.
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (!mounted.current) return;
    refresh();

    // Rows can change while the menu is open: keep the highlight on the same row, by id.
    const dropdown = dropdownRef.current;
    if (!open || !dropdown?.highlightId) return;
    if (dropdown.getItemIndex(dropdown.highlightId) !== dropdown.highlightIndex) {
      dropdown.setHighlightId(dropdown.highlightId);
    }
  });

  // ------------------------------------------------------------------ picking a row

  const afterPick = (id: string, key: string | null) => {
    // A change handler can remove the picked tab: focus then stays with the group, on More.
    menu.afterPick(key, () => {
      const tab = tabsById().get(id);
      if (layoutRef.current.collapsed || !tab) menu.focusTrigger();
      else props().focusTab(tab);
    });
  };

  // Enter and Space on a row reach the group before DtListItem, so each input has one path. Enter on a link row is
  // the browser's: it clicks the link, which comes back through onRowClick. Space doesn't activate a link row.
  // Runs in capture, before DtDropdown opens the menu on a column's Up.
  const onRowKeydownCapture = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (menu.onTriggerArrow(event)) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const row = event.target as HTMLElement;
    if (!isRow(row)) return;
    const consume = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    // A closing menu's rows don't act again.
    if (!open) return consume();
    const tab = tabsById().get(row.dataset.tabId as string);
    if (!tab || event.repeat || tabDisabled(tab) || event.defaultPrevented) return consume();
    if (isLinkRow(row)) {
      if (event.key === ' ') consume();
      // Enter comes back as the link's click: its repeats are swallowed from there.
      else {
        enterOnLinkRow.current = true;
        // The browser's click follows this keydown at once; if it doesn't come (a canceled default), forget the
        // Enter.
        setTimeout(() => { enterOnLinkRow.current = false; });
      }
      return;
    }
    event.stopPropagation();
    if (!props().pick(tab, event)) return;
    event.preventDefault();
    afterPick(tab.id, event.key);
  };

  const onRowClick = (id: string, event: SyntheticEvent<HTMLElement>) => {
    const tab = tabsById().get(id);
    const row = event.currentTarget;
    const fromEnter = enterOnLinkRow.current;
    enterOnLinkRow.current = false;
    if (!open) {
      // A second click on a closing menu's row.
      event.preventDefault();
      return;
    }
    if (!tab || tabDisabled(tab)) return;
    if (isLinkRow(row) && hasModifier(event as unknown as ReactMouseEvent)) {
      // The browser opens the link elsewhere; nothing is selected here.
      menu.setOpen(false);
      menu.focusTrigger();
      return;
    }
    if (!props().pick(tab, event)) {
      event.preventDefault(); // stops the link, native or router, too
      return;
    }
    afterPick(id, fromEnter ? 'Enter' : null);
  };

  // A middle click opens a link row elsewhere; nothing is selected here.
  const onRowAuxclick = (event: ReactMouseEvent<HTMLElement>) => {
    const row = (event.target as Element).closest?.('[data-qa="dt-tab-overflow-item"]');
    if (event.button !== 1 || !isLinkRow(row)) return;
    menu.setOpen(false);
    menu.focusTrigger();
  };

  // ------------------------------------------------------------------ lifecycle

  // Vue's onMounted and onBeforeUnmount.
  const setup = useEffectEvent(() => {
    const head = headRef.current;
    if (!head) return;
    mounted.current = true;
    // The tabs registered in their own layout effects, before this component's ref reached the group: its rows and
    // hiddenTabs read them now.
    registryChanged();
    const style = getComputedStyle(head);
    measure.readTokens(style);
    setColumnMenuOffset(parseFloat(style.getPropertyValue('--tablist-overflow-menu-offset')) || FALLBACK_MENU_OFFSET);
    if (typeof ResizeObserver !== 'undefined') {
      // More is measured hidden at the total count and every tab, its widest, before any decision uses it.
      const order = props().getTabs().map(tab => tab.id);
      setLayout({ ...layoutRef.current, order });
      patchTrigger({ count: order.length });
      measure.start();
    }
  });
  const teardown = useEffectEvent(() => {
    mounted.current = false;
    measure.stop();
    menu.stop();
  });
  useLayoutEffect(() => {
    setup();
    return () => teardown();
  }, []);

  useImperativeHandle(ref, () => ({
    refresh,
    focusTrigger: menu.focusTrigger,
    canFocusTrigger: menu.canFocusTrigger,
    registryChanged,
  }));

  return (
    <div
      ref={headRef}
      className={cx(
        'd-tablist__head',
        {
          'd-tablist__head--vertical': isVertical,
          'd-tablist__head--pending': pending,
          'd-tablist__head--collapsed': layout.collapsed,
        },
      )}
      style={lockStyle}
      data-qa="dt-tab-group-menu"
    >
      {/* The tablist. The head's block size is locked to the tallest tab, so hiding a tall tab can't change it. */}
      {children({ collapsed: layout.collapsed })}
      <div
        ref={setMoreWrapper}
        className={cx('d-tablist__head-more', { 'd-tablist__head-more--hidden': !layout.overflow }, overflowClass)}
        data-qa="dt-tab-group-more"
        onKeyDownCapture={onRowKeydownCapture}
        onAuxClick={onRowAuxclick}
        onBlur={(event: ReactFocusEvent<HTMLElement>) => menu.onWrapperFocusout(event)}
      >
        <TabOverflowTriggerContext.Provider value={trigger}>
          <DtDropdown
            id={menuId}
            apiRef={dropdownRef}
            open={open}
            modal={false}
            appendTo={menu.inBody ? 'body' : (moreEl || 'parent')}
            contentMode={menu.menuMode}
            placement={placement as never}
            fallbackPlacements={fallbackPlacements as never}
            maxHeight={menuProps.maxHeight ?? DEFAULT_MAX_HEIGHT}
            maxWidth={menuProps.maxWidth ?? DEFAULT_MAX_WIDTH}
            offset={menuOffset}
            padding={menuProps.padding}
            transition={menuProps.transition}
            listClass={['d-tablist__menu', menuProps.listClass]}
            scrollbar={scrollbar}
            forwardAnchorArrowKeys
            sticky="reference"
            onOpenChange={menu.onUpdateOpen}
            onOpened={menu.onOpened}
            onKeyDown={menu.onMenuKeydown}
            anchor={() => overflow({ count: triggerState.count, open, hiddenTabs })}
            list={() => menuTabs.map(tab => (
              <DtTabOverflowMenuRow
                key={tab.id}
                tab={tab}
                role={layout.collapsed ? 'menuitemradio' : 'menuitem'}
                checked={tabPanelId(tab) === selectedPanelId}
                itemSlot={item}
                itemClass={itemClass}
                onSelect={event => onRowClick(tab.id, event)}
              />
            ))}
          />
        </TabOverflowTriggerContext.Provider>
      </div>
    </div>
  );
}
