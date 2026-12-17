import { useRef, useState } from 'react';
import { devWarn } from '../dev';

// Internal to the overflow core (DtTabGroup's and DtSegmentedControl's overflow="menu"): measures a group's items, its
// row (or column) and its More trigger, and caches the sizes the layout (overflowLayout) decides from. The group
// decides when to lay out.

// Read from the tokens at mount, with these fallbacks where styles aren't loaded (tests, server render).
const FALLBACK_BAND = 16;
const FALLBACK_FLOOR = 64;

// An item's natural size from its content: a grown (spread) or shortened (pinned) item's box isn't it. Side by side,
// the content adds up; stacked (block icons), the widest piece counts.
function naturalSize (el: Element) {
  const style = getComputedStyle(el);
  const range = document.createRange();
  const kids = [...el.children].map(kid => [kid, getComputedStyle(kid)] as const)
    .filter(([, kidStyle]) => kidStyle.display !== 'none');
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
    : widths.reduce((sum, width) => sum + width, 0) +
      (parseFloat(style.columnGap) || 0) * Math.max(0, kids.length - 1);
  return content + parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd) +
    parseFloat(style.borderInlineStartWidth) + parseFloat(style.borderInlineEndWidth);
}

export interface OverflowMeasureOptions {
  /** The row (or column): its content box is the room. */
  container: HTMLElement | null;
  /** More's wrapper: its border box is the reserve. */
  trigger: HTMLElement | null;
  /** The element holding the items, watched for changes no resize shows. */
  list: () => Element | null | undefined;
  /** The items, in written order. */
  items: () => { id: string; el: HTMLElement }[];
  /** Whether the items stack in a column. */
  isVertical: () => boolean;
  /** Whether More shows. */
  isOverflowing: () => boolean;
  /** Whether only More shows. */
  isCollapsed: () => boolean;
  /** Whether each item's children are observed too: a grown item's content can change size while its box doesn't. */
  observesContent: () => boolean;
  /** Called once per measurement: which items are sized by their content (naturalSize) rather than their box. */
  sizedByContent: () => (id: string) => boolean;
  /** The custom properties the band and the floor are read from. */
  tokens: { band: string; floor: string };
  /**
   * The attributes whose change relays the list: the one an item's id is read from, and aria-label. Default
   * ['aria-label', 'id'].
   */
  observedAttributes?: string[];
  /** The group's name, for warnings. */
  name: string;
  /** Runs after each measurement. */
  onMeasured: () => void;
  /** Runs when the list changes without a resize. */
  onListChange: () => void;
}

export interface OverflowMeasure {
  sizes: Map<string, number>;
  /** The tallest item's block size, for the group's row lock. */
  rowLock: number;
  /** A column's inline size while no item is in the menu. */
  columnLock: number;
  readonly available: number;
  readonly reserve: number;
  readonly band: number;
  readonly floor: number;
  /** Whether the room and every one of these items ({ id }) have been measured. */
  isMeasured: (items: { id: string }[]) => boolean;
  /** More's next measurement replaces the reserve instead of growing it (a new size or orientation). */
  replaceReserve: () => void;
  readTokens: (style: CSSStyleDeclaration) => void;
  observe: (items?: { id: string; el: HTMLElement }[]) => void;
  /** Starts observing. Without ResizeObserver (a server render) nothing is measured, and nothing is laid out. */
  start: () => void;
  stop: () => void;
  /**
   * Forgets every measurement and measures everything again: the cached sizes are for the old size or orientation.
   * Until the observer reports, the group has no measurements to lay out from.
   */
  remeasure: () => void;
}

/**
 * dialtone-vue's `useOverflowMeasure`, as a hook. The returned object is stable; read its members when you need them.
 * `rowLock` and `columnLock` are state: they're current as of the last render.
 */
export function useOverflowMeasure (options: OverflowMeasureOptions): OverflowMeasure {
  // Callbacks run from observers, so they read the latest options.
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [rowLock, setRowLock] = useState(0);
  const [columnLock, setColumnLock] = useState(0);
  const lockSetters = useRef({ setRowLock, setColumnLock });
  lockSetters.current = { setRowLock, setColumnLock };
  const controllerRef = useRef<OverflowMeasure | null>(null);

  if (!controllerRef.current) {
    const opts = () => optionsRef.current;
    // Non-reactive measurement caches.
    const sizes = new Map<string, number>();
    const blockSizes = new Map<string, number>();
    // Each observed element: the item it measures, and that item's root.
    const observedEls = new Map<Element, { id: string; itemEl: Element }>();
    let mutationObserver: MutationObserver | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let available = 0;
    let reserve = 0;
    // Set when the size or orientation changes: More's next measurement replaces the reserve instead of growing it.
    let reserveStale = false;
    let band = FALLBACK_BAND;
    let floor = FALLBACK_FLOOR;
    let lastRowLock = 0;
    let lastColumnLock = 0;

    const axisSize = (box: ResizeObserverSize) => (opts().isVertical() ? box.blockSize : box.inlineSize);

    const readTokens = (style: CSSStyleDeclaration) => {
      band = parseFloat(style.getPropertyValue(opts().tokens.band)) || FALLBACK_BAND;
      floor = parseFloat(style.getPropertyValue(opts().tokens.floor)) || FALLBACK_FLOOR;
    };

    const updateRowLock = () => {
      const tallest = Math.max(0, ...blockSizes.values());
      if (tallest !== lastRowLock) {
        lastRowLock = tallest;
        lockSetters.current.setRowLock(tallest);
      }
    };

    // Observes each item's root, and with observesContent its content too. An item renamed under the same element
    // keeps its measurement, under its new id. The renames read the sizes as they were before any of them: two items
    // that swap ids each keep their own.
    const observe = (items = opts().items()) => {
      if (!resizeObserver) return;
      const current = new Map<Element, { id: string; itemEl: Element }>();
      for (const { id, el } of items) {
        const targets = opts().observesContent() ? [el, ...el.children] : [el];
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
          sizes.set(now.id, sizesBefore.get(id) as number);
          blockSizes.set(now.id, blockSizesBefore.get(id) as number);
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
    };

    const onResize: ResizeObserverCallback = entries => {
      const sizedByContent = opts().sizedByContent();
      const isVertical = opts().isVertical();
      for (const entry of entries) {
        const box = entry.borderBoxSize?.[0];
        if (entry.target === opts().container) {
          const content = entry.contentBoxSize?.[0];
          available = content ? axisSize(content) : (isVertical ? entry.contentRect.height : entry.contentRect.width);
          if (isVertical && !opts().isOverflowing()) {
            const width = content ? content.inlineSize : entry.contentRect.width;
            if (width !== lastColumnLock) {
              lastColumnLock = width;
              lockSetters.current.setColumnLock(width);
            }
          }
          continue;
        }
        if (!box) continue;
        if (entry.target === opts().trigger) {
          // The reserve only grows: measured hidden at the total count, then live. Alone, More shows the selected
          // item's label and takes the row, so its size then says nothing about the reserve.
          if (opts().isCollapsed()) continue;
          const size = axisSize(box);
          if (reserveStale) {
            reserve = size;
            reserveStale = false;
          } else if (size > reserve) {
            if (reserve && opts().isOverflowing()) {
              devWarn(`${opts().name}: the More trigger grew past its reserved size; give its content a fixed size.`);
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
      opts().onMeasured();
    };

    const start = () => {
      const { container, trigger } = opts();
      if (typeof ResizeObserver === 'undefined' || !container || !trigger) return;
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(container, { box: 'content-box' });
      resizeObserver.observe(trigger, { box: 'border-box' });
      observe();
      // A wrapper inside the children can reorder or add items, or change a label, without updating the group.
      const list = opts().list();
      if (list && typeof MutationObserver !== 'undefined') {
        mutationObserver = new MutationObserver(() => opts().onListChange());
        // Text and aria-label changes too: More alone shows and names the selected item by its label. And id
        // changes: an item renamed on the same element keeps its measurement under its new id.
        mutationObserver.observe(list, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: opts().observedAttributes ?? ['aria-label', 'id'],
        });
      }
    };

    const stop = () => {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      // Stopped for good, until start: a later observe() can't revive the observer.
      resizeObserver = null;
      mutationObserver = null;
      observedEls.clear();
    };

    const remeasure = () => {
      sizes.clear();
      blockSizes.clear();
      available = 0;
      // The observer reports only sizes that change: observed again, every element is reported, changed or not.
      if (!resizeObserver) return;
      const { container, trigger } = opts();
      const targets: [Element | null, ResizeObserverBoxOptions][] = [
        [container, 'content-box'], [trigger, 'border-box'],
        ...[...observedEls.keys()].map(el => [el, 'border-box'] as [Element, ResizeObserverBoxOptions]),
      ];
      for (const [target, box] of targets) {
        if (!target) continue;
        resizeObserver.unobserve(target);
        resizeObserver.observe(target, { box });
      }
    };

    controllerRef.current = {
      sizes,
      rowLock: 0,
      columnLock: 0,
      get available () { return available; },
      get reserve () { return reserve; },
      get band () { return band; },
      get floor () { return floor; },
      isMeasured: items => available > 0 && items.every(item => sizes.has(item.id)),
      replaceReserve: () => { reserveStale = true; },
      readTokens,
      observe,
      start,
      stop,
      remeasure,
    };
  }

  const controller = controllerRef.current;
  controller.rowLock = rowLock;
  controller.columnLock = columnLock;
  return controller;
}
