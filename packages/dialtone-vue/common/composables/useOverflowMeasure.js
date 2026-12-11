import { ref, warn } from 'vue';

// Internal to the overflow core (DtTabGroup's and DtSegmentedControl's overflow="menu"): measures a group's items, its
// row (or column) and its More trigger, and caches the sizes the layout (overflowLayout) decides from. The group
// decides when to lay out.

// Read from the tokens at mount, with these fallbacks where styles aren't loaded (tests, server render).
const FALLBACK_BAND = 16;
const FALLBACK_FLOOR = 64;

// An item's natural size from its content: a grown (spread) or shortened (pinned) item's box isn't it. Side by side,
// the content adds up; stacked (block icons), the widest piece counts.
function naturalSize (el) {
  const style = getComputedStyle(el);
  const range = document.createRange();
  const kids = [...el.children].map(kid => [kid, getComputedStyle(kid)]).filter(([, kidStyle]) => kidStyle.display !== 'none');
  const widths = kids.map(([kid, kidStyle]) => {
    range.selectNodeContents(kid);
    // The child's margins count too: DtButton pulls its leading and trailing regions into its padding.
    return range.getBoundingClientRect().width +
      parseFloat(kidStyle.paddingInlineStart) + parseFloat(kidStyle.paddingInlineEnd) +
      (parseFloat(kidStyle.marginInlineStart) || 0) + (parseFloat(kidStyle.marginInlineEnd) || 0);
  });
  const stacked = style.flexDirection.startsWith('column');
  const content = stacked
    ? Math.max(0, ...widths)
    : widths.reduce((sum, width) => sum + width, 0) + (parseFloat(style.columnGap) || 0) * Math.max(0, kids.length - 1);
  return content + parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd) +
    parseFloat(style.borderInlineStartWidth) + parseFloat(style.borderInlineEndWidth);
}

/**
 * @param {object} options
 * @param {import('vue').Ref<HTMLElement|null>} options.container The row (or column): its content box is the room.
 * @param {import('vue').Ref<HTMLElement|null>} options.trigger More's wrapper: its border box is the reserve.
 * @param {() => Element|null|undefined} options.list The element holding the items, watched for changes no resize
 *   shows.
 * @param {() => { id: string, el: HTMLElement }[]} options.items The items, in written order.
 * @param {() => boolean} options.isVertical Whether the items stack in a column.
 * @param {() => boolean} options.isOverflowing Whether More shows.
 * @param {() => boolean} options.isCollapsed Whether only More shows.
 * @param {() => boolean} options.observesContent Whether each item's children are observed too: a grown item's
 *   content can change size while its box doesn't.
 * @param {() => (id: string) => boolean} options.sizedByContent Called once per measurement: which items are sized
 *   by their content (naturalSize) rather than their box.
 * @param {{ band: string, floor: string }} options.tokens The custom properties the band and the floor are read from.
 * @param {string[]} [options.observedAttributes] The attributes whose change relays the list: the one an item's id
 *   is read from, and aria-label. Default ['aria-label', 'id'].
 * @param {string} options.name The group's name, for warnings.
 * @param {() => void} options.onMeasured Runs after each measurement.
 * @param {() => void} options.onListChange Runs when the list changes without a resize.
 */
export function useOverflowMeasure (options) {
  // Non-reactive measurement caches.
  const sizes = new Map();
  const blockSizes = new Map();
  // Each observed element: the item it measures, and that item's root.
  const observedEls = new Map();
  let mutationObserver = null;
  let resizeObserver = null;
  let available = 0;
  let reserve = 0;
  // Set when the size or orientation changes: More's next measurement replaces the reserve instead of growing it.
  let reserveStale = false;
  let band = FALLBACK_BAND;
  let floor = FALLBACK_FLOOR;
  // For the group's locks: the tallest item's block size, and a column's inline size while no item is in the menu.
  const rowLock = ref(0);
  const columnLock = ref(0);
  // Whether the column is as tall as its items, read while every item shows: with no set height it grows with them, so
  // its size is no limit (and with items in the menu, it would shrink with them). A row always has its parent's width.
  let columnFollowsItems = false;

  const axisSize = box => (options.isVertical() ? box.blockSize : box.inlineSize);

  function readTokens (style) {
    band = parseFloat(style.getPropertyValue(options.tokens.band)) || FALLBACK_BAND;
    floor = parseFloat(style.getPropertyValue(options.tokens.floor)) || FALLBACK_FLOOR;
  }

  // Observes each item's root, and with observesContent its content too. An item renamed under the same element keeps
  // its measurement, under its new id. The renames read the sizes as they were before any of them: two items that
  // swap ids each keep their own.
  function observe (items = options.items()) {
    if (!resizeObserver) return;
    const current = new Map();
    for (const { id, el } of items) {
      const targets = options.observesContent() ? [el, ...el.children] : [el];
      for (const target of targets) current.set(target, { id, itemEl: el });
    }
    const sizesBefore = new Map(sizes);
    const blockSizesBefore = new Map(blockSizes);
    for (const [target, { id }] of observedEls) {
      const now = current.get(target);
      if (!now) {
        resizeObserver.unobserve(target);
        observedEls.delete(target);
      } else if (now.id !== id && target === now.itemEl && sizesBefore.has(id)) {
        sizes.set(now.id, sizesBefore.get(id));
        blockSizes.set(now.id, blockSizesBefore.get(id));
      }
    }
    for (const [target, record] of current) {
      if (!observedEls.has(target)) resizeObserver.observe(target, { box: 'border-box' });
      observedEls.set(target, record);
    }
    // Forget the sizes of items that are gone, and let the row's height lock follow.
    const ids = new Set([...current.values()].map(record => record.id));
    for (const id of [...sizes.keys()]) {
      if (!ids.has(id)) {
        sizes.delete(id);
        blockSizes.delete(id);
      }
    }
    updateRowLock();
  }

  function updateRowLock () {
    const tallest = Math.max(0, ...blockSizes.values());
    if (tallest !== rowLock.value) rowLock.value = tallest;
  }

  function onResize (entries) {
    const sizedByContent = options.sizedByContent();
    const isVertical = options.isVertical();
    for (const entry of entries) {
      const box = entry.borderBoxSize?.[0];
      if (entry.target === options.container.value) {
        const content = entry.contentBoxSize?.[0];
        available = content ? axisSize(content) : (isVertical ? entry.contentRect.height : entry.contentRect.width);
        if (isVertical && !options.isOverflowing()) {
          columnLock.value = content ? content.inlineSize : entry.contentRect.width;
          const list = options.list();
          columnFollowsItems = Boolean(list) && Math.abs(available - list.getBoundingClientRect().height) < 1;
        } else if (!isVertical) {
          columnFollowsItems = false;
        }
        continue;
      }
      if (!box) continue;
      if (entry.target === options.trigger.value) {
        // The reserve only grows: measured hidden at the total count, then live. Alone, More shows the selected
        // item's label and takes the row, so its size then says nothing about the reserve.
        if (options.isCollapsed()) continue;
        const size = axisSize(box);
        if (reserveStale) {
          reserve = size;
          reserveStale = false;
        } else if (size > reserve) {
          if (reserve && options.isOverflowing()) {
            warn(`${options.name}: the More trigger grew past its reserved size; give its content a fixed size.`);
          }
          reserve = size;
        }
        continue;
      }
      const record = observedEls.get(entry.target);
      if (!record) continue;
      const itemBox = record.itemEl === entry.target ? box : null;
      // An item with no box (hidden by the consumer, or the whole group hidden) is left out of the layout until it
      // has one.
      if (itemBox && axisSize(itemBox) === 0) {
        sizes.set(record.id, 0);
        blockSizes.delete(record.id);
        continue;
      }
      if (!itemBox && sizes.get(record.id) === 0) continue;
      if (sizedByContent(record.id)) sizes.set(record.id, naturalSize(record.itemEl));
      else if (itemBox) sizes.set(record.id, axisSize(itemBox));
      if (itemBox) blockSizes.set(record.id, itemBox.blockSize);
    }
    updateRowLock();
    options.onMeasured();
  }

  /** Starts observing. Without ResizeObserver (a server render) nothing is measured, and nothing is laid out. */
  function start () {
    if (typeof ResizeObserver === 'undefined') return;
    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(options.container.value, { box: 'content-box' });
    resizeObserver.observe(options.trigger.value, { box: 'border-box' });
    observe();
    // A wrapper inside the slot can reorder or add items, or change a label, without updating the group.
    const list = options.list();
    if (list && typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(() => options.onListChange());
      // Text and aria-label changes too: More alone shows and names the selected item by its label. And id changes:
      // an item renamed on the same element keeps its measurement under its new id.
      mutationObserver.observe(list, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: options.observedAttributes ?? ['aria-label', 'id'],
      });
    }
  }

  function stop () {
    resizeObserver?.disconnect();
    mutationObserver?.disconnect();
    // Stopped for good, until start: a later observe() can't revive the observer.
    resizeObserver = null;
    mutationObserver = null;
    observedEls.clear();
  }

  /**
   * Forgets every measurement and measures everything again: the cached sizes are for the old size or orientation.
   * Until the observer reports, the group has no measurements to lay out from.
   */
  function remeasure () {
    sizes.clear();
    blockSizes.clear();
    available = 0;
    // The observer reports only sizes that change: observed again, every element is reported, changed or not.
    if (!resizeObserver) return;
    const targets = [[options.container.value, 'content-box'], [options.trigger.value, 'border-box'],
      ...[...observedEls.keys()].map(el => [el, 'border-box'])];
    for (const [target, box] of targets) {
      resizeObserver.unobserve(target);
      resizeObserver.observe(target, { box });
    }
  }

  return {
    sizes,
    rowLock,
    columnLock,
    get available () { return available; },
    get reserve () { return reserve; },
    get band () { return band; },
    get floor () { return floor; },
    get columnFollowsItems () { return columnFollowsItems; },
    /** Whether the room and every one of these items ({ id }) have been measured. */
    isMeasured: items => available > 0 && items.every(item => sizes.has(item.id)),
    /** More's next measurement replaces the reserve instead of growing it (a new size or orientation). */
    replaceReserve: () => { reserveStale = true; },
    readTokens,
    observe,
    start,
    stop,
    remeasure,
  };
}
