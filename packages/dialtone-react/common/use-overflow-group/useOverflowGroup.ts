import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  layoutOverflow, type LayoutOverflowResult, type OverflowMemo, type OverflowSpread,
} from '../overflow-layout';
import { useOverflowMeasure, type OverflowMeasure } from '../use-overflow-measure';
import {
  useOverflowMenu, type OverflowFocus, type OverflowMenuLayout, type OverflowMenuOptions,
} from '../use-overflow-menu';

// Internal to the overflow core (DtTabGroup's and DtSegmentedControl's overflow="menu"): a group's whole overflow
// cycle. It measures the items (useOverflowMeasure), decides the row (overflowLayout), and owns the More menu
// (useOverflowMenu), with focus kept on its item through each new layout. The group supplies its items, its selection
// and what to do with each layout.

/** The group's layout: overflowLayout's result, with the order. */
export interface OverflowGroupLayout extends OverflowMenuLayout {
  pinned: string | null;
  truncate: number;
}

export const EMPTY_OVERFLOW_LAYOUT: OverflowGroupLayout = {
  order: [], visible: [], menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
};

/** An item as the group reads it: its id and root element. A record can carry more fields for the group's own use. */
export interface OverflowGroupRecord {
  id: string;
  el: HTMLElement;
}

export interface OverflowGroupLayoutUpdate<R extends OverflowGroupRecord> {
  records: R[];
  selected: string | null;
  changed: boolean;
  order: string[];
  result: LayoutOverflowResult;
}

export interface OverflowGroupOptions<R extends OverflowGroupRecord> {
  /** The row (or column). */
  container: HTMLElement | null;
  /** More's wrapper. */
  trigger: HTMLElement | null;
  /** The element holding the items: its gap is the items' gap. */
  list: () => Element | null | undefined;
  /** The items as records, in written order. */
  items: () => R[];
  /** The selected item's id among these records. */
  selectedId: (records: R[]) => string | null;
  /** Whether the items stack in a column. */
  isVertical: () => boolean;
  /** overflowLayout's spread. */
  spread: () => OverflowSpread;
  /** Whether the selected item may be shortened to fit beside More. */
  canTruncate: () => boolean;
  /** Whether only More may show. Default true. */
  canCollapse?: boolean;
  /** Whether the closing menu keeps the rows it had (menuIds). Default false. */
  keepsMenuWhileClosing?: boolean;
  /**
   * Whether a new selection already in the row waits to reflow it until focus leaves the group (a resize still
   * reflows, and never hides the selection). Default false.
   */
  holdsRow?: boolean;
  /**
   * Whether '' is an item's id (an item's value, say). Default false: '' is no item, so a selection of '' is no
   * selection.
   */
  idsMayBeEmpty?: boolean;
  /**
   * The most items the row shows, not counting More (the group's maxVisible, validated). Unset, only the room
   * decides.
   */
  maxVisible?: () => number | undefined;
  /** What else the band depends on, besides the selection, sizes, reserve, gap and cap. */
  contextKeys: () => unknown[];
  /** See useOverflowMeasure. */
  observesContent: () => boolean;
  /** See useOverflowMeasure. */
  sizedByContent: () => (id: string) => boolean;
  /** See useOverflowMeasure. */
  tokens: { band: string; floor: string };
  /** See useOverflowMeasure. */
  observedAttributes?: string[];
  /** Added to the row's height lock, as a CSS length. */
  rowLockPadding?: string;
  /** The group's name, for warnings. */
  name: string;
  /** useOverflowMenu's options, other than those the group passes on. */
  menu: Omit<OverflowMenuOptions, 'container' | 'wrapper' | 'layout' | 'isVertical' | 'name' | 'idsMayBeEmpty'>;
  /** Runs after each layout (overflowLayout's result), before focus follows its item. */
  onLayout: (update: OverflowGroupLayoutUpdate<R>) => void;
}

function blockEdges (style: CSSStyleDeclaration) {
  return (['paddingBlockStart', 'paddingBlockEnd', 'borderBlockStartWidth', 'borderBlockEndWidth'] as const)
    .reduce((sum, key) => sum + (parseFloat(style[key]) || 0), 0);
}

/**
 * dialtone-vue's `useOverflowGroup`, as a hook. `layout`, `pending`, `version`, `menuIds`, `menuRecords` and
 * `lockStyle` are as of this render; the functions read the latest options when they're called.
 */
export function useOverflowGroup<R extends OverflowGroupRecord> (options: OverflowGroupOptions<R>) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const opts = () => optionsRef.current;

  const [layout, setLayoutState] = useState<OverflowGroupLayout>(EMPTY_OVERFLOW_LAYOUT);
  const layoutRef = useRef<OverflowGroupLayout>(EMPTY_OVERFLOW_LAYOUT);
  const setLayout = (next: OverflowGroupLayout) => {
    layoutRef.current = next;
    setLayoutState(next);
  };
  // Until the first layout, which waits for valid measurements.
  const [pending, setPendingState] = useState(true);
  const pendingRef = useRef(true);
  const setPending = (value: boolean) => {
    pendingRef.current = value;
    setPendingState(value);
  };
  const memo = useRef<OverflowMemo | null>(null);
  // The item the last layout pinned: the selection, or with holdsRow the one held while focus stays in the group.
  const heldId = useRef<string | null>(null);
  const stopWatchingFocus = useRef<(() => void) | null>(null);

  const menu = useOverflowMenu({
    ...options.menu,
    get container () { return opts().container; },
    get wrapper () { return opts().trigger; },
    layout: () => layoutRef.current,
    isVertical: () => opts().isVertical(),
    name: options.name,
    idsMayBeEmpty: options.idsMayBeEmpty,
  });

  // The items aren't state (a parent that re-creates them on each render would re-render the group on every
  // registration, and loop): what renders the menu's rows reads version to follow them. itemsChanged bumps it, and
  // refreshes once for every item that joins or leaves before the refresh runs.
  const [version, setVersion] = useState(0);
  const bumpVersion = useCallback(() => setVersion(value => value + 1), []);
  const refreshQueued = useRef(false);
  const itemsChanged = () => {
    rowsChanging();
    bumpVersion();
    if (refreshQueued.current) return;
    refreshQueued.current = true;
    menu.afterCommit(() => {
      refreshQueued.current = false;
      refresh();
    });
  };
  // A focused menu row whose item leaves is removed before the next layout, and focus drops to the page. Noted while
  // the row is still there, so that layout moves focus to the next row, else to the row's selected or first item.
  // Only the refresh that follows uses the note: nothing can move focus between the two, and a row that's still
  // focused by then reads the same as the note.
  const focusBeforeRowsChanged = useRef<OverflowFocus | null>(null);
  /** Call before an item joins or leaves, while the menu's rows are still the old ones. */
  function rowsChanging () {
    focusBeforeRowsChanged.current ??= menu.focusedRow();
  }

  const measure: OverflowMeasure = useOverflowMeasure({
    get container () { return opts().container; },
    get trigger () { return opts().trigger; },
    list: () => opts().list(),
    items: () => opts().items(),
    isVertical: () => opts().isVertical(),
    isOverflowing: () => layoutRef.current.overflow,
    isCollapsed: () => layoutRef.current.collapsed,
    observesContent: () => opts().observesContent(),
    sizedByContent: () => opts().sizedByContent(),
    tokens: options.tokens,
    observedAttributes: options.observedAttributes,
    name: options.name,
    onMeasured: () => apply(),
    onListChange: () => refresh(),
  });

  // The row's height lock: the tallest item measured, so a tall item moving into More doesn't make the row jump. It's
  // measured, not a per-size value: item heights vary with icons, slot content and zoom.
  // A column's width lock, while items are in the menu: the column's width when every item was in it, as without
  // overflow. Otherwise hiding an item narrows the column, which resizes the hidden items measured at its width, and
  // the observer loops. Exact, not rounded: a fraction of a pixel's change inside the observer's callback is a loop
  // too. With More alone the column holds that width, so More's label ends in an ellipsis instead of widening it.
  const lockStyle: CSSProperties | undefined = (() => {
    const { rowLock, columnLock } = measure;
    if (options.isVertical()) {
      if (!layout.overflow || !columnLock) return undefined;
      const width = `${columnLock}px`;
      return layout.collapsed ? { inlineSize: width, minInlineSize: width } : { minInlineSize: width };
    }
    if (!rowLock) return undefined;
    const padding = options.rowLockPadding;
    return { minBlockSize: padding ? `calc(${rowLock}px + ${padding})` : `${rowLock}px` };
  })();

  // In the row, on More, or in the menu, wherever it renders.
  const isFocusWithin = () => {
    const active = menu.activeElement();
    return Boolean(active && (opts().container?.contains(active) || menu.menuEl()?.contains(active)));
  };

  // Once focus leaves the group, the held row is laid out for the selection. Checked after the focus move settles:
  // focus going from the row to the menu, or back, stays within.
  const releaseOnFocusLeave = () => {
    if (stopWatchingFocus.current) return;
    const doc = opts().container?.ownerDocument;
    if (!doc) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onFocusout = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (isFocusWithin()) return;
        stopWatchingFocus.current?.();
        refresh();
      });
    };
    doc.addEventListener('focusout', onFocusout, true);
    stopWatchingFocus.current = () => {
      clearTimeout(timer);
      doc.removeEventListener('focusout', onFocusout, true);
      stopWatchingFocus.current = null;
    };
  };
  useEffect(() => () => stopWatchingFocus.current?.(), []);

  // The items with a box: one the consumer hides is neither in the row nor in the menu.
  const measuredRecords = (records: R[]) => records.filter(record => (measure.sizes.get(record.id) ?? 0) > 0);
  // The items' gap, as the last layout read it.
  const gapRef = useRef(0);

  /** Decides the row from cached sizes. Runs in the observer's callback, and on a change that needs no measuring. */
  function apply (allRecords: R[] = opts().items()) {
    if (!measure.isMeasured(allRecords)) return;
    const { sizes, available, reserve, band, floor } = measure;
    const records = measuredRecords(allRecords);
    const order = records.map(record => record.id);
    const list = opts().list();
    const vertical = opts().isVertical();
    const gap = list ? parseFloat(getComputedStyle(list)[vertical ? 'rowGap' : 'columnGap']) || 0 : 0;
    gapRef.current = gap;

    const selected = opts().selectedId(records);
    const cap = opts().maxVisible?.() ?? Infinity;
    const capped = Number.isFinite(cap) && vertical;
    const current = layoutRef.current;
    // The column's check is keyed on the selection, the items and the cap, so the group's own re-render leaves it be.
    // It reads the heights reported while the menu is open too, even though they don't change the count then.
    let room = capped ? columnRoom(records, available, JSON.stringify([selected, order, cap])) : available;
    // Focus on More holds the check too when its layout would hide More (a cap at the item count): focus would follow
    // the selected item. The group is laid out again once focus leaves it.
    const hidesFocusedMore = cap >= order.length && Boolean(opts().trigger?.contains(menu.activeElement()));
    if (room === Infinity && columnIsPresumed() && hidesFocusedMore) {
      room = available;
      releaseOnFocusLeave();
    }
    // While More's menu is open a capped column keeps its count, or More alone: a new cap or height would move the
    // menu's rows and focus. It applies once the menu closes, which re-renders the group. This comes last: with the
    // menu in More's wrapper, focus on a row is focus on More, and must not let the height budget shrink the count.
    const holdsCount = capped && menu.isOpen() && current.overflow;
    const max = holdsCount ? current.visible.length : cap;
    if (holdsCount) room = current.collapsed ? 0 : Infinity;
    const decide = (pinned: string | null) => layoutOverflow({
      order,
      sizes,
      available: room,
      gap,
      reserve,
      band,
      floor,
      selected: pinned,
      spread: opts().spread(),
      canTruncate: opts().canTruncate(),
      canCollapse: opts().canCollapse,
      idsMayBeEmpty: opts().idsMayBeEmpty,
      previous: memo.current,
      max,
      // Everything but the available size: the band only holds while none of it changes.
      context: [pinned, order.map(id => `${id}:${sizes.get(id)}`).join(), ...opts().contextKeys(), reserve, gap, cap]
        .join('|'),
    });
    // Holding the row: the item laid out last stays pinned while focus is in the group, so a new selection already in
    // the row doesn't reshuffle it. A selection the row would hide (a pick from the menu, a narrower row) is laid out.
    const held = heldId.current;
    const holding = Boolean(opts().holdsRow) && held !== null && held !== selected && order.includes(held) &&
      layoutRef.current.visible.includes(selected as string) && isFocusWithin();
    let pinned = holding ? held : selected;
    let result = decide(pinned);
    if (pinned !== selected && !result.visible.includes(selected as string)) {
      pinned = selected;
      result = decide(pinned);
    }
    heldId.current = pinned;
    if (pinned !== selected) releaseOnFocusLeave();
    // The held layout isn't the group's own decision: its memory would make a cap raised meanwhile look like growth.
    if (!holdsCount) memo.current = result.memo;

    const focus = focusBeforeRowsChanged.current ??
      menu.captureFocus(el => records.find(record => record.el === el)?.id);
    focusBeforeRowsChanged.current = null;
    const next: OverflowGroupLayout = {
      order,
      visible: result.visible,
      menu: result.menu,
      overflow: result.overflow,
      pinned: result.pinned,
      collapsed: result.collapsed,
      truncate: result.truncate,
    };
    // The order is part of it: a reorder that keeps the same arrangement still moves the items' places in the set.
    const changed = JSON.stringify(next) !== JSON.stringify(layoutRef.current);
    const before = layoutRef.current;
    const shownBefore = before.overflow ? before.visible.length : before.order.length;
    if (changed) setLayout(next);
    setPending(false);
    opts().onLayout({ records, selected, changed, order, result });
    // Focus follows a new layout. An unchanged one moves nothing, which also keeps this from looping: the group
    // refreshes after every render, and following focus renders again.
    if (changed || focus.refocus) menu.followFocus(focus, next);
    // A column laid out by the cap alone that now shows more: once that renders, the column must have grown with it. A
    // set height the column got without resizing (equal to its own) shows up only there. Until the check runs, a layout
    // in between (DtTabGroup refreshes after each of its renders) is still part of it.
    if (room === Infinity && result.visible.length > shownBefore) {
      checking.current = true;
      menu.afterCommit(checkColumn);
    }
  }

  // A capped column's room (orientation vertical, maxVisible set): its set height, or none when it has no set height
  // and only the cap decides. Its own size shrinks with the cap's layout, so it's compared with what the items and More
  // it shows need: a mismatch means a set height; a match while items are in the menu can be either (checkColumn).
  const columnFollowsItems = useRef(false);
  const checkedHeight = useRef<number | null>(null);
  const checkedInputs = useRef<string | null>(null);
  const checking = useRef(false);
  // Presumed to have no set height only because its height equals its content, until a layout that showed more confirms
  // it. checkedHeight is set meanwhile; checkColumn (it grew) or columnRoom (another height) clears it.
  const columnIsPresumed = () => columnFollowsItems.current && checkedHeight.current !== null;
  const wasChecked = (height: number, inputs: string) =>
    checkedHeight.current === height && checkedInputs.current === inputs;
  function columnRoom (records: R[], available: number, inputs: string) {
    const column = columnHeights(records);
    if (!column) return available;
    if (Math.abs(column.height - column.content) >= 1) {
      columnFollowsItems.current = false;
      // A different height than the one checked: what was checked says nothing about the next time it matches. Not
      // while a check is under way: its layout shows more and the column, clamped by a maximum height, can read taller
      // than the height checked, which would then be checked again, and again.
      if (!checking.current && checkedHeight.current !== column.height) checkedHeight.current = null;
    } else if (column.shownCount === records.length) {
      columnFollowsItems.current = true;
    } else if (!columnFollowsItems.current && !wasChecked(column.height, inputs)) {
      // Checked once per height and set of inputs: at a set height that the shown items happen to fill, the check
      // returns here. A new selection, cap or item set is a layout that can know the height was removed.
      checkedHeight.current = column.height;
      checkedInputs.current = inputs;
      columnFollowsItems.current = true;
    }
    return columnFollowsItems.current ? Infinity : available;
  }

  // Once a layout that shows more renders in the column: a column that didn't grow with it has a set height.
  function checkColumn () {
    try {
      if (!columnFollowsItems.current) return;
      const column = columnHeights(measuredRecords(opts().items()));
      if (!column) return;
      if (Math.abs(column.height - column.content) < 1) {
        // It grew with the items: no set height.
        checkedHeight.current = null;
        return;
      }
      columnFollowsItems.current = false;
      apply();
    } finally {
      // Not at once: the layout the check just made isn't rendered yet, and the group's refresh that runs right after
      // it still reads the page as the check's layout left it (Vue's refresh runs once that layout has rendered).
      menu.afterCommit(() => { checking.current = false; });
    }
  }

  // The column's content height, and what the items and More it shows need, both read from the page: the hidden items
  // and a hidden More are out of the flow. Null once the column is gone (a refresh queued by an item that left).
  function columnHeights (records: R[]) {
    const { container, trigger } = opts();
    if (!container || !trigger) return null;
    const list = opts().list();
    const containerStyle = getComputedStyle(container);
    const gap = gapRef.current;
    const inFlow = (el: Element) => !['absolute', 'fixed'].includes(getComputedStyle(el).position);
    const items = records.filter(record => inFlow(record.el));
    const itemsSize = items.reduce((sum, record) => sum + (measure.sizes.get(record.id) ?? 0), 0) +
      gap * Math.max(0, items.length - 1);
    // With only More showing, the list leaves the flow (Tabs): More is then the column's only child, with no gap
    // before it and no list edges around nothing.
    const listInFlow = !list || inFlow(list);
    const more = inFlow(trigger)
      ? (listInFlow ? parseFloat(containerStyle.rowGap) || 0 : 0) + trigger.getBoundingClientRect().height
      : 0;
    return {
      height: container.getBoundingClientRect().height - blockEdges(containerStyle),
      content: itemsSize + (list && listInFlow ? blockEdges(getComputedStyle(list)) : 0) + more,
      shownCount: items.length,
    };
  }

  function forgetColumn () {
    columnFollowsItems.current = false;
    checkedHeight.current = null;
  }

  // Changes the observer doesn't see: the selection, the item set or order, and the group's own settings.
  function refresh () {
    const records = opts().items();
    measure.observe(records);
    apply(records);
    // A note the layout couldn't use (the group was hidden, or an item unmeasured) is stale by the next one.
    focusBeforeRowsChanged.current = null;
  }

  /**
   * Before a new size or orientation: closes the menu (its rows can go while the group remeasures), and lets More's
   * next measurement replace its reserve and the band start over.
   */
  const restart = () => {
    menu.closeForRemeasure();
    measure.replaceReserve();
    memo.current = null;
  };

  /**
   * As on mount: every item in the row (or column), and no layout until the observer measures it again. The cached
   * sizes are for the old size or orientation, so a layout from them (on the next update) would hide items again.
   * Returns the order.
   */
  const showEveryItem = () => {
    const order = opts().items().map(record => record.id);
    measure.remeasure();
    forgetColumn();
    setLayout({ ...EMPTY_OVERFLOW_LAYOUT, order, visible: order });
    return order;
  };

  // keepsMenuWhileClosing: the closing menu keeps the rows it had. A pick reflows the row at once, and the fading
  // menu would otherwise show the next hidden set. Released once the menu has closed (onMenuOpened(false)). Vue's
  // watcher runs as open changes; here the render that first sees it closed takes the rows, before the next layout.
  const [closingMenu, setClosingMenu] = useState<string[] | null>(null);
  const [lastOpen, setLastOpen] = useState(menu.open);
  if (lastOpen !== menu.open) {
    setLastOpen(menu.open);
    setClosingMenu(!menu.open && options.keepsMenuWhileClosing ? layoutRef.current.menu.slice() : null);
  }
  /** The ids the menu's rows show: the layout's menu, or the one the closing menu had. */
  const menuIds = closingMenu ?? layout.menu;
  void version;
  const byId = new Map(options.items().map(record => [record.id, record]));
  /** The records of the items the menu shows, in its order. */
  const menuRecords = menuIds.map(id => byId.get(id)).filter((record): record is R => Boolean(record));

  /** DtDropdown's opened event, for the menu engine and the closing rows. */
  const onMenuOpened = (isOpen: boolean) => {
    menu.onOpened(isOpen);
    if (!isOpen) setClosingMenu(null);
  };

  /**
   * Ends the overflow session (a group that turns overflow off): stops measuring, the menu's listeners and the hold's
   * focus watcher, and forgets the layout, so a later session starts as on mount.
   */
  const stop = () => {
    measure.stop();
    // The size or orientation can change before the next session, which then measures More afresh.
    measure.replaceReserve();
    menu.stop();
    stopWatchingFocus.current?.();
    memo.current = null;
    heldId.current = null;
    focusBeforeRowsChanged.current = null;
    forgetColumn();
    setClosingMenu(null);
    setPending(true);
    setLayout(EMPTY_OVERFLOW_LAYOUT);
  };

  /**
   * Starts the overflow session once the group's element is mounted: reads the band and floor tokens, and without
   * ResizeObserver (a server render) stops there. More is measured hidden at every item, its widest, before any
   * decision uses it. Returns the container's style, for the group's own tokens.
   */
  const start = () => {
    const container = opts().container;
    if (!container) return { style: null, measuring: false };
    const style = getComputedStyle(container);
    measure.readTokens(style);
    if (typeof ResizeObserver === 'undefined') return { style, measuring: false };
    setLayout({ ...layoutRef.current, order: opts().items().map(record => record.id) });
    measure.start();
    return { style, measuring: true };
  };

  return {
    layout,
    /** The layout as last set, for callbacks between renders. */
    currentLayout: () => layoutRef.current,
    pending,
    isPending: () => pendingRef.current,
    menu,
    measure,
    lockStyle,
    version,
    bumpVersion,
    menuIds,
    menuRecords,
    itemsChanged,
    rowsChanging,
    onMenuOpened,
    apply,
    refresh,
    restart,
    showEveryItem,
    start,
    stop,
  };
}
