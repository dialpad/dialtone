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
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
} from 'react';
import { cx, type ClassValue } from '../../../common/cx';
import { useI18n } from '../../../common/localization';
import { plainMessage, readVisibleText } from '../../../common/overflow-row';
import { useOverflowGroup } from '../../../common/use-overflow-group';
import { OVERFLOW_MENU_MAX_HEIGHT, OVERFLOW_MENU_MAX_WIDTH, type OverflowKeyEvent } from '../../../common/use-overflow-menu';
import { DropdownScrollbarDefaultContext, DtDropdown, type DtDropdownHandle } from '../../Dropdown';
import { resolveMenuScrollbar } from '../../Dropdown/dropdown_scrollbar_default';
import { TabOverflowTriggerContext, type TabOverflowTrigger, type TabRecord } from '../TabGroupContext';
import type { TabListSize, TabOrientation, TabSpread } from '../TabsConstants';
import {
  DtTabOverflowMenuRow,
  rowId,
  tabDisabled,
  tabKey,
  tabName,
  tabRecord,
  type TabInfo,
} from './TabOverflowMenuRow';

// Internal to DtTabGroup: rendered only when `overflow` is `menu`. The shared overflow core (useOverflowGroup) measures
// the tabs and More, decides which tabs show, and runs the More menu; this component supplies the tabs, the trigger's
// state and the menu's rows. The group keeps selection, focus and events.

// Read from the tokens at mount, with this fallback where styles aren't loaded (tests, server render).
const FALLBACK_MENU_OFFSET = 13;

/** A tab as the overflow core reads it. */
interface TabItemRecord {
  id: string;
  el: HTMLElement;
  tab: TabRecord;
}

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
  /** Whether More itself has focus (not a row of a menu kept beside it). */
  triggerHasFocus: () => boolean;
  registryChanged: () => void;
}

export interface DtTabGroupMenuProps {
  /** 'horizontal' or 'vertical' */
  orientation?: TabOrientation;
  /** The registered DtTabs inside the tablist, in written order. */
  getTabs: () => TabRecord[];
  /** The group's selection, as tabKey names a tab. */
  selectedKey?: string;
  /** DtTabGroup's navigation: the rows are links to pages, not choices. */
  navigation?: boolean;
  spread?: TabSpread;
  size?: TabListSize;
  /** DtTabGroup's maxVisible, validated. A new cap re-renders this component, which lays it out again. */
  maxVisible?: number;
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
  selectedKey = '',
  navigation = false,
  spread = 'none',
  size = 300,
  maxVisible,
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
  const [columnMenuOffset, setColumnMenuOffset] = useState(FALLBACK_MENU_OFFSET);
  const isVertical = orientation === 'vertical';

  // The latest props, for the callbacks that observers, listeners and timers hold.
  const propsRef = useRef({ orientation, getTabs, selectedKey, navigation, spread, size, maxVisible, disabled,
    groupLabel, menuProps, pick, focusTab, onLayout, onHome, onRove });
  propsRef.current = { orientation, getTabs, selectedKey, navigation, spread, size, maxVisible, disabled, groupLabel,
    menuProps, pick, focusTab, onLayout, onHome, onRove };
  const props = () => propsRef.current;

  // By class, not data-qa: a consumer's data-qa on DtTabOverflow replaces its own, while a class merges.
  const triggerButton = () => moreRef.current?.querySelector<HTMLElement>('.d-tablist__more');

  // The registry isn't reactive: a parent that re-creates the tabs on each render would re-render the group on every
  // registration, and loop. A row acting (click, Enter, Space, the focus after a pick) reads its tab here, from the
  // tabs mounted now.
  const tabsById = () => new Map(props().getTabs().map(tab => [tab.id, tab]));
  const isSelectedTab = (tab: TabRecord) => tabKey(tab, props().navigation) === props().selectedKey;
  const selectedTabId = (tabs: TabRecord[] = props().getTabs()) => tabs.find(isSelectedTab)?.id ?? null;

  const vertical = () => props().orientation === 'vertical';
  const group = useOverflowGroup<TabItemRecord>({
    get container () { return headRef.current; },
    get trigger () { return moreRef.current; },
    // The tablist.
    list: () => headRef.current?.firstElementChild,
    items: () => props().getTabs().map(tab => ({ id: tab.id, el: tab.el as HTMLElement, tab })),
    selectedId: records => selectedTabId(records.map(record => record.tab)),
    isVertical: vertical,
    spread: () => (vertical() ? 'none' : props().spread),
    canTruncate: () => !vertical(),
    maxVisible: () => props().maxVisible,
    contextKeys: () => [props().spread, props().orientation],
    // With spread, a tab's content can change size while its grown box doesn't.
    observesContent: () => props().spread !== 'none' && !vertical(),
    // A grown (spread) or shortened (the truncated selected tab) tab's box isn't its natural size.
    sizedByContent: (): ((id: string) => boolean) => {
      const truncatedId: string | null = group.currentLayout().truncate ? selectedTabId() : null;
      return (id: string) => !vertical() && (props().spread !== 'none' || id === truncatedId);
    },
    tokens: { band: '--tablist-overflow-band', floor: '--tablist-overflow-floor' },
    rowLockPadding: 'var(--tablist-padding-bottom)',
    name: 'DtTabGroup',
    menu: {
      dropdown: dropdownRef,
      triggerButton,
      // overflowMenuProps.appendTo: TabGroup passes only 'parent' or 'body'.
      appendTo: () => props().menuProps.appendTo,
      appendToProp: 'overflowMenuProps.appendTo',
      isRow,
      rowItemId: el => (el as HTMLElement).dataset.tabId,
      rowId,
      focusItem: id => {
        const tab = tabsById().get(id);
        if (tab) props().focusTab(tab);
      },
      hasItem: id => tabsById().has(id),
      selectedId: () => selectedTabId(),
      // With every tab in More, the menu opens on the selected tab's row, not the first.
      openOnSelected: true,
      // More's arrows back into the row run as the row's own do (DtTabGroup's navigate): Home in the row, with its
      // activation; an arrow onto a tab, which DtTabGroup focuses and, with automatic activation, selects.
      onHome: () => props().onHome(),
      onRove: id => props().onRove(id),
      onRowKey: (event, row) => onRowKey(event, row),
    },
    onLayout: ({ records, selected, changed, order, result }) => {
      syncTrigger(records.map(record => record.tab), selected);
      if (changed) {
        props().onLayout({ order, visible: result.visible, menu: result.menu, truncate: result.truncate, selected });
      }
    },
  });
  // refresh: for changes the observer doesn't see (the selection, the tab set or order, spread, orientation).
  const { layout, pending, menu, lockStyle, refresh } = group;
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

  // Enter was pressed on a link row: the browser's click that follows is a keyboard pick.
  const enterOnLinkRow = useRef(false);

  // The group's version, bumped by DtTabGroup when a tab joins or leaves (registryChanged; DtTabGroup refreshes on
  // its own). Read only by the rows and hiddenTabs.
  const registryChanged = () => {
    group.rowsChanging();
    group.bumpVersion();
  };
  const menuTabs = group.menuRecords.map(record => record.tab);
  // While More is hidden it's measured for its reserve: like the count, the hidden tabs are then every tab, so a
  // trigger that shows something about them is measured at its widest.
  const byId = tabsById();
  const hiddenTabs = layout.overflow
    ? menuTabs.map(tabRecord)
    : (layout.order.length
        ? layout.order.map(id => byId.get(id)).filter((tab): tab is TabRecord => Boolean(tab))
        : props().getTabs()).map(tabRecord);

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
    const current = group.currentLayout();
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

  function showEveryTab () {
    const tabs = props().getTabs();
    const order = group.showEveryItem();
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
    group.restart();
    patchTrigger({ count: props().getTabs().length });
    // A column is measured with every tab in it, as on mount, so its width lock is its width without overflow. So is
    // a row where only More shows: More alone takes the row, so it can't be measured for the new reserve until it's
    // back. And any group that changes orientation: its cached sizes are on the other axis.
    if (orientation === 'vertical' || group.currentLayout().collapsed || orientation !== previous.orientation) {
      showEveryTab();
    }
  });
  useLayoutEffect(() => {
    onShapeChange();
  }, [size, orientation]);

  // The cap unset in a column (overflow="menu" stays): the column is measured again with every tab in it, as it was
  // capped, and with no set height it may have shrunk to the cap's tabs.
  const previousMaxVisible = useRef(maxVisible);
  const onMaxVisibleChange = useEffectEvent(() => {
    const previous = previousMaxVisible.current;
    previousMaxVisible.current = maxVisible;
    if (!isVertical || maxVisible !== undefined || previous === undefined) return;
    group.restart();
    showEveryTab();
  });
  useLayoutEffect(() => {
    onMaxVisibleChange();
  }, [maxVisible]);

  // The tabs slot renders here, so a keyed reorder or a new tab set updates this component, not the group. Not on
  // mount: the mount effect below starts the measuring.
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (!mounted.current) return;
    refresh();

    // Rows can change while the menu is open: the highlight stays on the same row.
    menu.resyncHighlight();
  });

  // ------------------------------------------------------------------ picking a row

  const afterPick = (id: string, key: string | null) => {
    // A change handler can remove the picked tab: focus then stays with the group, on More. In a navigation group the
    // pick doesn't select the tab (the route does, if the navigation goes ahead), so it's still in the menu: More too.
    menu.afterPick(key, () => {
      const tab = tabsById().get(id);
      if (props().navigation || group.currentLayout().collapsed || !tab) menu.focusTrigger();
      else props().focusTab(tab);
    });
  };

  // Enter and Space on a row (the engine's onRowKeydown, in capture, hands them here before DtListItem). Enter on a
  // link row is the browser's: it clicks the link, which comes back through onRowClick. Space doesn't activate a link
  // row.
  const onRowKey = (keyEvent: OverflowKeyEvent, row: HTMLElement) => {
    // The wrapper's React keydown, as the engine received it.
    const event = keyEvent as unknown as ReactKeyboardEvent<HTMLElement>;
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
    const { style, measuring } = group.start();
    if (style) {
      setColumnMenuOffset(parseFloat(style.getPropertyValue('--tablist-overflow-menu-offset')) || FALLBACK_MENU_OFFSET);
    }
    // More is measured at the total count, its widest.
    if (measuring) patchTrigger({ count: props().getTabs().length });
  });
  const teardown = useEffectEvent(() => {
    mounted.current = false;
    group.measure.stop();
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
    triggerHasFocus: () => {
      const button = triggerButton();
      return Boolean(button) && (button?.getRootNode() as Document | ShadowRoot).activeElement === button;
    },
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
        onKeyDownCapture={menu.onRowKeydown}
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
            maxHeight={menuProps.maxHeight ?? OVERFLOW_MENU_MAX_HEIGHT}
            maxWidth={menuProps.maxWidth ?? OVERFLOW_MENU_MAX_WIDTH}
            offset={menuOffset}
            padding={menuProps.padding}
            transition={menuProps.transition}
            listClass={['d-tablist__menu', menuProps.listClass]}
            scrollbar={scrollbar}
            initialHighlightId={menu.initialHighlightId}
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
                role={layout.collapsed && !navigation ? 'menuitemradio' : 'menuitem'}
                checked={isSelectedTab(tab) && (!navigation || layout.collapsed)}
                current={navigation ? isSelectedTab(tab) : undefined}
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
