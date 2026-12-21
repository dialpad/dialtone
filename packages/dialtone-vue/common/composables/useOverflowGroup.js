import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { layoutOverflow } from './overflowLayout';
import { useOverflowMeasure } from './useOverflowMeasure';
import { useOverflowMenu } from './useOverflowMenu';

// Internal to the overflow core (DtTabGroup's and DtSegmentedControl's overflow="menu"): a group's whole overflow
// cycle. It measures the items (useOverflowMeasure), decides the row (overflowLayout), and owns the More menu
// (useOverflowMenu), with focus kept on its item through each new layout. The group supplies its items, its selection
// and what to do with each layout.

/**
 * @param {object} options
 * @param {import('vue').Ref<HTMLElement|null>} options.container The row (or column).
 * @param {import('vue').Ref<HTMLElement|null>} options.trigger More's wrapper.
 * @param {() => Element|null|undefined} options.list The element holding the items: its gap is the items' gap.
 * @param {() => { id: string, el: HTMLElement }[]} options.items The items as records, in written order. A record can
 *   carry more fields for the group's own use.
 * @param {(records: object[]) => string|null} options.selectedId The selected item's id among these records.
 * @param {() => boolean} options.isVertical Whether the items stack in a column.
 * @param {() => string} options.spread overflowLayout's spread.
 * @param {() => boolean} options.canTruncate Whether the selected item may be shortened to fit beside More.
 * @param {boolean} [options.canCollapse] Whether only More may show. Default true.
 * @param {boolean} [options.keepsMenuWhileClosing] Whether the closing menu keeps the rows it had (menuIds).
 *   Default false.
 * @param {boolean} [options.holdsRow] Whether a new selection already in the row waits to reflow it until focus
 *   leaves the group (a resize still reflows, and never hides the selection). Default false.
 * @param {boolean} [options.idsMayBeEmpty] Whether '' is an item's id (an item's value, say). Default false: '' is no
 *   item, so a selection of '' is no selection.
 * @param {() => number|undefined} [options.maxVisible] The most items the row shows, not counting More (the group's
 *   maxVisible, validated). Unset, only the room decides.
 * @param {() => Array} options.contextKeys What else the band depends on, besides the selection, sizes, reserve, gap
 *   and cap.
 * @param {() => boolean} options.observesContent See useOverflowMeasure.
 * @param {() => (id: string) => boolean} options.sizedByContent See useOverflowMeasure.
 * @param {{ band: string, floor: string }} options.tokens See useOverflowMeasure.
 * @param {string[]} [options.observedAttributes] See useOverflowMeasure.
 * @param {string} [options.rowLockPadding] Added to the row's height lock, as a CSS length.
 * @param {string} options.name The group's name, for warnings.
 * @param {object} options.menu useOverflowMenu's options, other than container, wrapper, layout, isVertical, name and
 *   idsMayBeEmpty, which the group passes on.
 * @param {(update: { records: object[], selected: string|null, changed: boolean, order: string[], result: object })
 *   => void} options.onLayout Runs after each layout (overflowLayout's result), before focus follows its item.
 */
export function useOverflowGroup (options) {
  const layout = reactive({
    order: [], visible: [], menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
  });
  // Until the first layout, which waits for valid measurements.
  const pending = ref(true);
  let gap = 0;
  let memo = null;
  // The item the last layout pinned: the selection, or with holdsRow the one held while focus stays in the group.
  let heldId = null;
  let stopWatchingFocus = null;

  const menu = useOverflowMenu({
    ...options.menu,
    container: options.container,
    wrapper: options.trigger,
    layout,
    isVertical: options.isVertical,
    name: options.name,
    idsMayBeEmpty: options.idsMayBeEmpty,
  });

  // The items aren't reactive (a parent that re-creates them on each render would re-render the group on every
  // registration, and loop): what renders the menu's rows reads version to follow them. itemsChanged bumps it, and
  // refreshes once for every item that joins or leaves before the refresh runs.
  const version = ref(0);
  let refreshQueued = false;
  function itemsChanged () {
    rowsChanging();
    version.value += 1;
    if (refreshQueued) return;
    refreshQueued = true;
    nextTick(() => {
      refreshQueued = false;
      refresh();
    });
  }
  // A focused menu row whose item leaves is removed before the next layout, and focus drops to the page. Noted while
  // the row is still there, so that layout moves focus to the next row, else to the row's selected or first item.
  // Only the refresh that follows uses the note: nothing can move focus between the two, and a row that's still
  // focused by then reads the same as the note.
  let focusBeforeRowsChanged = null;
  /** Call before an item joins or leaves, while the menu's rows are still the old ones. */
  function rowsChanging () {
    focusBeforeRowsChanged ??= menu.focusedRow();
  }

  /** The records of the items the menu shows, in its order. */
  const menuRecords = computed(() => {
    void version.value;
    const byId = new Map(options.items().map(record => [record.id, record]));
    return menuIds.value.map(id => byId.get(id)).filter(Boolean);
  });

  const measure = useOverflowMeasure({
    container: options.container,
    trigger: options.trigger,
    list: options.list,
    items: options.items,
    isVertical: options.isVertical,
    isOverflowing: () => layout.overflow,
    isCollapsed: () => layout.collapsed,
    observesContent: options.observesContent,
    sizedByContent: options.sizedByContent,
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
  const lockStyle = computed(() => {
    const { rowLock, columnLock } = measure;
    if (options.isVertical()) {
      if (!layout.overflow || !columnLock.value) return undefined;
      const width = `${columnLock.value}px`;
      return layout.collapsed ? { inlineSize: width, minInlineSize: width } : { minInlineSize: width };
    }
    if (!rowLock.value) return undefined;
    const padding = options.rowLockPadding;
    return { minBlockSize: padding ? `calc(${rowLock.value}px + ${padding})` : `${rowLock.value}px` };
  });

  // The items with a box: one the consumer hides is neither in the row nor in the menu.
  const measuredRecords = records => records.filter(record => measure.sizes.get(record.id) > 0);

  /** Decides the row from cached sizes. Runs in the observer's callback, and on a change that needs no measuring. */
  function apply (allRecords = options.items()) {
    if (!measure.isMeasured(allRecords)) return;
    const { sizes, available, reserve, band, floor } = measure;
    const records = measuredRecords(allRecords);
    const order = records.map(record => record.id);
    const list = options.list();
    gap = list ? parseFloat(getComputedStyle(list)[options.isVertical() ? 'rowGap' : 'columnGap']) || 0 : 0;

    const selected = options.selectedId(records);
    const cap = options.maxVisible?.() ?? Infinity;
    const capped = Number.isFinite(cap) && options.isVertical();
    // The column's check is keyed on the selection, the items and the cap, so the group's own re-render leaves it be.
    // It reads the heights reported while the menu is open too, even though they don't change the count then.
    let room = capped ? columnRoom(records, available, JSON.stringify([selected, order, cap])) : available;
    // Focus on More holds the check too when its layout would hide More (a cap at the item count): focus would follow
    // the selected item. The group is laid out again once focus leaves it.
    const hidesFocusedMore = cap >= order.length && options.trigger.value?.contains(menu.activeElement());
    if (room === Infinity && columnIsPresumed() && hidesFocusedMore) {
      room = available;
      releaseOnFocusLeave();
    }
    // While More's menu is open a capped column keeps its count, or More alone: a new cap or height would move the
    // menu's rows and focus. It applies once the menu closes, which re-renders the group. This comes last: with the
    // menu in More's wrapper, focus on a row is focus on More, and must not let the height budget shrink the count.
    const holdsCount = capped && menu.open.value && layout.overflow;
    const max = holdsCount ? layout.visible.length : cap;
    if (holdsCount) room = layout.collapsed ? 0 : Infinity;
    const decide = pinned => layoutOverflow({
      order,
      sizes,
      available: room,
      gap,
      reserve,
      band,
      floor,
      selected: pinned,
      spread: options.spread(),
      canTruncate: options.canTruncate(),
      canCollapse: options.canCollapse,
      idsMayBeEmpty: options.idsMayBeEmpty,
      previous: memo,
      max,
      // Everything but the available size: the band only holds while none of it changes.
      context: [pinned, order.map(id => `${id}:${sizes.get(id)}`).join(), ...options.contextKeys(), reserve, gap, cap]
        .join('|'),
    });
    // Holding the row: the item laid out last stays pinned while focus is in the group, so a new selection already in
    // the row doesn't reshuffle it. A selection the row would hide (a pick from the menu, a narrower row) is laid out.
    const holding = options.holdsRow && heldId !== null && heldId !== selected && order.includes(heldId) &&
      layout.visible.includes(selected) && isFocusWithin();
    let pinned = holding ? heldId : selected;
    let result = decide(pinned);
    if (pinned !== selected && !result.visible.includes(selected)) {
      pinned = selected;
      result = decide(pinned);
    }
    heldId = pinned;
    if (pinned !== selected) releaseOnFocusLeave();
    // The held layout isn't the group's own decision: its memory would make a cap raised meanwhile look like growth.
    if (!holdsCount) memo = result.memo;

    const focus = focusBeforeRowsChanged ?? menu.captureFocus(el => records.find(record => record.el === el)?.id);
    focusBeforeRowsChanged = null;
    const next = {
      order,
      visible: result.visible,
      menu: result.menu,
      overflow: result.overflow,
      pinned: result.pinned,
      collapsed: result.collapsed,
      truncate: result.truncate,
    };
    // The order is part of it: a reorder that keeps the same arrangement still moves the items' places in the set.
    const changed = JSON.stringify(next) !== JSON.stringify(layout);
    const shownBefore = layout.overflow ? layout.visible.length : layout.order.length;
    if (changed) Object.assign(layout, next);
    pending.value = false;
    options.onLayout({ records, selected, changed, order, result });
    menu.followFocus(focus, result);
    // A column laid out by the cap alone that now shows more: once that renders, the column must have grown with it. A
    // set height the column got without resizing (equal to its own) shows up only there. Until the check runs, a layout
    // in between (DtTabGroup refreshes after each of its renders) is still part of it.
    if (room === Infinity && result.visible.length > shownBefore) {
      checking = true;
      nextTick(checkColumn);
    }
  }

  // A capped column's room (orientation vertical, maxVisible set): its set height, or none when it has no set height
  // and only the cap decides. Its own size shrinks with the cap's layout, so it's compared with what the items and More
  // it shows need: a mismatch means a set height; a match while items are in the menu can be either (checkColumn).
  let columnFollowsItems = false;
  let checkedHeight = null;
  let checkedInputs = null;
  let checking = false;
  // Presumed to have no set height only because its height equals its content, until a layout that showed more confirms
  // it. checkedHeight is set meanwhile; checkColumn (it grew) or columnRoom (another height) clears it.
  const columnIsPresumed = () => columnFollowsItems && checkedHeight !== null;
  const wasChecked = (height, inputs) => checkedHeight === height && checkedInputs === inputs;
  function columnRoom (records, available, inputs) {
    const column = columnHeights(records);
    if (!column) return available;
    if (Math.abs(column.height - column.content) >= 1) {
      columnFollowsItems = false;
      // A different height than the one checked: what was checked says nothing about the next time it matches. Not
      // while a check is under way: its layout shows more and the column, clamped by a maximum height, can read taller
      // than the height checked, which would then be checked again, and again.
      if (!checking && checkedHeight !== column.height) checkedHeight = null;
    } else if (column.shownCount === records.length) {
      columnFollowsItems = true;
    } else if (!columnFollowsItems && !wasChecked(column.height, inputs)) {
      // Checked once per height and set of inputs: at a set height that the shown items happen to fill, the check
      // returns here. A new selection, cap or item set is a layout that can know the height was removed.
      checkedHeight = column.height;
      checkedInputs = inputs;
      columnFollowsItems = true;
    }
    return columnFollowsItems ? Infinity : available;
  }

  // Once a layout that shows more renders in the column: a column that didn't grow with it has a set height.
  function checkColumn () {
    try {
      if (!columnFollowsItems) return;
      const column = columnHeights(measuredRecords(options.items()));
      if (!column) return;
      if (Math.abs(column.height - column.content) < 1) {
        // It grew with the items: no set height.
        checkedHeight = null;
        return;
      }
      columnFollowsItems = false;
      apply();
    } finally {
      checking = false;
    }
  }

  // The column's content height, and what the items and More it shows need, both read from the page: the hidden items
  // and a hidden More are out of the flow. Null once the column is gone (a refresh queued by an item that left).
  function columnHeights (records) {
    const container = options.container.value;
    const trigger = options.trigger.value;
    if (!container || !trigger) return null;
    const list = options.list();
    const containerStyle = getComputedStyle(container);
    const inFlow = el => !['absolute', 'fixed'].includes(getComputedStyle(el).position);
    const items = records.filter(record => inFlow(record.el));
    const itemsSize = items.reduce((sum, record) => sum + measure.sizes.get(record.id), 0) +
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

  function blockEdges (style) {
    return ['paddingBlockStart', 'paddingBlockEnd', 'borderBlockStartWidth', 'borderBlockEndWidth']
      .reduce((sum, key) => sum + (parseFloat(style[key]) || 0), 0);
  }

  const forgetColumn = () => { columnFollowsItems = false; checkedHeight = null; };

  // In the row, on More, or in the menu, wherever it renders.
  function isFocusWithin () {
    const active = menu.activeElement();
    return Boolean(active && (options.container.value?.contains(active) || menu.menuEl()?.contains(active)));
  }

  // Once focus leaves the group, the held row is laid out for the selection. Checked after the focus move settles:
  // focus going from the row to the menu, or back, stays within.
  function releaseOnFocusLeave () {
    if (stopWatchingFocus) return;
    const doc = options.container.value?.ownerDocument;
    if (!doc) return;
    let timer = null;
    const onFocusout = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (isFocusWithin()) return;
        stopWatchingFocus?.();
        refresh();
      });
    };
    doc.addEventListener('focusout', onFocusout, true);
    stopWatchingFocus = () => {
      clearTimeout(timer);
      doc.removeEventListener('focusout', onFocusout, true);
      stopWatchingFocus = null;
    };
  }
  onBeforeUnmount(() => stopWatchingFocus?.());

  // Changes the observer doesn't see: the selection, the item set or order, and the group's own settings.
  function refresh () {
    const records = options.items();
    measure.observe(records);
    apply(records);
    // A note the layout couldn't use (the group was hidden, or an item unmeasured) is stale by the next one.
    focusBeforeRowsChanged = null;
  }

  /**
   * Before a new size or orientation: closes the menu (its rows can go while the group remeasures), and lets More's
   * next measurement replace its reserve and the band start over.
   */
  function restart () {
    menu.closeForRemeasure();
    measure.replaceReserve();
    memo = null;
  }

  /**
   * As on mount: every item in the row (or column), and no layout until the observer measures it again. The cached
   * sizes are for the old size or orientation, so a layout from them (on the next update) would hide items again.
   * @returns {string[]} The order.
   */
  function showEveryItem () {
    const order = options.items().map(record => record.id);
    measure.remeasure();
    forgetColumn();
    Object.assign(layout, {
      order, visible: order, menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
    });
    return order;
  }

  // keepsMenuWhileClosing: the closing menu keeps the rows it had. A pick reflows the row at once, and the fading
  // menu would otherwise show the next hidden set. Released once the menu has closed (onMenuOpened(false)).
  const closingMenu = ref(null);
  watch(menu.open, value => {
    closingMenu.value = !value && options.keepsMenuWhileClosing ? layout.menu.slice() : null;
  }, { flush: 'sync' });
  /** The ids the menu's rows show: the layout's menu, or the one the closing menu had. */
  const menuIds = computed(() => closingMenu.value ?? layout.menu);

  /** DtDropdown's opened event, for the menu engine and the closing rows. */
  function onMenuOpened (isOpen) {
    menu.onOpened(isOpen);
    if (!isOpen) closingMenu.value = null;
  }

  /**
   * Ends the overflow session (a group that turns overflow off): stops measuring, the menu's listeners and the hold's
   * focus watcher, and forgets the layout, so a later session starts as on mount.
   */
  function stop () {
    measure.stop();
    // The size or orientation can change before the next session, which then measures More afresh.
    measure.replaceReserve();
    menu.stop();
    stopWatchingFocus?.();
    memo = null;
    heldId = null;
    focusBeforeRowsChanged = null;
    forgetColumn();
    closingMenu.value = null;
    pending.value = true;
    Object.assign(layout, {
      order: [], visible: [], menu: [], overflow: false, pinned: null, collapsed: false, truncate: 0,
    });
  }

  /**
   * Starts the overflow session once the group's element is mounted: reads the band and floor tokens, and without
   * ResizeObserver (a server render) stops there. More is measured hidden at every item, its widest, before any
   * decision uses it.
   * @returns {{ style: CSSStyleDeclaration, measuring: boolean }} The container's style, for the group's own tokens.
   */
  function start () {
    const style = getComputedStyle(options.container.value);
    measure.readTokens(style);
    if (typeof ResizeObserver === 'undefined') return { style, measuring: false };
    layout.order = options.items().map(record => record.id);
    measure.start();
    return { style, measuring: true };
  }

  return {
    layout,
    pending,
    menu,
    measure,
    lockStyle,
    version,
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
