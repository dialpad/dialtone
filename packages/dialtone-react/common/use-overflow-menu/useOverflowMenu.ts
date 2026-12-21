import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { devWarn } from '../dev';

// Internal to the overflow core (DtTabGroup's and DtSegmentedControl's overflow="menu"): the generic part of the More
// menu, a non-modal DtDropdown. It opens and closes the menu, places it (in the body or next to More, with the group's
// direction and color mode), moves focus to and from More, keeps focus on the same item when a new layout moves it,
// and handles More's own arrow keys. The group renders the trigger and the rows, and picks an item.

// The first element after More in the page's tab order that takes focus (one that's hidden doesn't).
const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), summary, [contenteditable]:not([contenteditable="false"]), audio[controls], ' +
  'video[controls], iframe, [tabindex]:not([tabindex="-1"])';

// An element and what renders inside it, in the composed tree's order, as the browser's focus order walks it: an open
// shadow root (a web component after the group) stands in for its host's children, and a slot for the elements
// assigned to it, or for its own fallback content when nothing is.
function * composedTree (el: Element): Generator<Element> {
  yield el;
  const assigned = el.localName === 'slot' ? (el as HTMLSlotElement).assignedElements?.({ flatten: true }) ?? [] : [];
  const children = assigned.length ? assigned : (el.shadowRoot ?? el).children;
  for (const child of children) yield * composedTree(child);
}

function * composedElements (root: Document): Generator<Element> {
  for (const el of root.children) yield * composedTree(el);
}

// By shape rather than instanceof ShadowRoot, so a group rendered into another window's document (an iframe's) is seen.
const isShadowRoot = (root: Node | null | undefined): root is ShadowRoot =>
  root?.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in root;

// The open menu fits the viewport: a non-modal DtPopover doesn't clamp its own height.
export const OVERFLOW_MENU_MAX_HEIGHT = 'min(var(--dt-layout-500), calc(50dvh - var(--dt-layout-50)))';
export const OVERFLOW_MENU_MAX_WIDTH = 'min(var(--dt-layout-500), calc(100dvw - var(--dt-spacing-200) * 2))';

/** What the hook reads of DtDropdown: its imperative handle. */
export interface OverflowMenuDropdown {
  /** The popover's content element (role menu). */
  readonly popoverContentEl: HTMLElement | null;
  setHighlightId: (id: string) => void;
  onHomeKey: () => void;
  onEndKey: () => void;
  readonly highlightId: string | undefined;
  readonly highlightIndex: number;
  getItemIndex: (id: string) => number | undefined;
}

export interface OverflowMenuLayout {
  order: string[];
  visible: string[];
  menu: string[];
  overflow: boolean;
  collapsed: boolean;
}

/** What captureFocus found: where focus was before a new layout. */
export interface OverflowFocus {
  trigger?: boolean;
  refocus?: boolean;
  row?: string;
  rowIndex?: number;
  item?: string;
}

export interface OverflowMenuOptions {
  /** The group's element: its direction, color mode and root are the menu's. */
  container: HTMLElement | null;
  /** More's wrapper, which holds the DtDropdown. */
  wrapper: HTMLElement | null;
  /** The DtDropdown's handle. */
  dropdown: RefObject<OverflowMenuDropdown | null>;
  /** The group's current layout (overflowLayout's result, with the order). */
  layout: () => OverflowMenuLayout;
  /** More's button. */
  triggerButton: () => HTMLElement | null | undefined;
  /** Whether the items stack in a column. */
  isVertical: () => boolean;
  /** 'parent' keeps the menu in More's wrapper; otherwise it renders in the body. */
  appendTo: () => string | undefined;
  /** Where a consumer sets appendTo, for the shadow-root warning. Default 'appendTo'. */
  appendToProp?: string;
  /** The group's name, for warnings. */
  name: string;
  /** Whether an element is one of the menu's rows. */
  isRow: (el: Element) => boolean;
  /** The id of the item a menu row stands for. */
  rowItemId: (el: Element) => string | undefined;
  /** A row's element id. */
  rowId: (id: string) => string;
  /** Focuses an item in the row. */
  focusItem: (id: string) => void;
  /** Whether an item with this id is mounted now. */
  hasItem: (id: string) => boolean;
  /** The selected item's id. */
  selectedId: () => string | null;
  /** Home on More: the group's Home in the row. */
  onHome: () => void;
  /** An arrow on More onto an item in the row: the group moves to it as its own arrows do. */
  onRove: (id: string) => void;
  /**
   * Enter or Space on a menu row, in capture, after More's own arrow keys (onRowKeydown): the group picks the row's
   * item.
   */
  onRowKey?: (event: OverflowKeyEvent, row: HTMLElement) => void;
  /** Whether '' is an item's id (a value). Default false: '' is no item. */
  idsMayBeEmpty?: boolean;
  /**
   * In a column, Down on More goes to the column's first item, as Right does in a row; the menu then opens with
   * openKeys. Default false: Down opens the menu.
   */
  downToFirstInColumn?: boolean;
  /**
   * Whether the menu opens on the selected item's row, when it's in the menu, instead of the first: focus and the
   * scroll position land on it, by click or key (Up still opens on the last row). Default false.
   */
  openOnSelected?: boolean;
  /** More arrows that open its menu on the first row, besides Down and Up (Up on the last row), read at each key. */
  openKeys?: () => string[] | undefined;
}

/** The parts of a keydown the menu's handlers read. */
export interface OverflowKeyEvent {
  key: string;
  target: EventTarget | null;
  repeat?: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
}

interface HeldKey {
  onKeydown: (event: KeyboardEvent) => void;
  release: (event?: Event) => void;
}

/**
 * dialtone-vue's `useOverflowMenu`, as a hook. `open` and its setter are state; every other member is stable in effect
 * (it reads the latest options when called), so callbacks can be passed on without re-creating them.
 */
export function useOverflowMenu (options: OverflowMenuOptions) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const opts = () => optionsRef.current;
  // An item's id, or nothing: '' is an id only with idsMayBeEmpty.
  const isId = (id: string | null | undefined): id is string =>
    (opts().idsMayBeEmpty ? id !== null && id !== undefined : Boolean(id));

  const [open, setOpenState] = useState(false);
  const openRef = useRef(false);
  const [isRtl, setIsRtl] = useState(false);
  // The menu renders in the body by default; appendTo 'parent' keeps it in More's wrapper. Inside a shadow root it's
  // always the wrapper: DtPopover's body is then the document's, outside the group's tree, where the shadow tree's tab
  // order, focus and styles don't reach. Decided as the menu opens (placeMenu), so a group moved into or out of a
  // shadow root after mount follows its new tree. DtPopover places the menu only as it opens, so the handlers read the
  // same decision until the next open, whatever appendTo does meanwhile.
  const [inBody, setInBodyState] = useState(true);
  const inBodyRef = useRef(true);
  // In the body the menu is outside the group's tree, so it doesn't inherit the color mode of a section around the
  // group (v-dt-mode, DtModeIsland): it's given that section's mode. The page's own mode it inherits.
  const [menuMode, setMenuMode] = useState<'light' | 'dark' | null>(null);
  const warnedBodyInShadow = useRef(false);
  // Focus went from the menu to More as a new size or orientation closed it. More can be hidden while the group
  // remeasures, which drops focus: the next layout puts it back (on More, or with no overflow on an item).
  const refocusTrigger = useRef(false);
  const openedWithUp = useRef(false);
  const openedWithOtherKey = useRef(false);
  const heldKey = useRef<HeldKey | null>(null);

  const defaultPlacement = (() => {
    if (options.isVertical()) return isRtl ? 'left-end' : 'right-end';
    return isRtl ? 'bottom-start' : 'bottom-end';
  })();
  const defaultFallbackPlacements = (() => {
    if (options.isVertical()) return isRtl ? ['left-start', 'top'] : ['right-start', 'top'];
    return isRtl ? ['top-start'] : ['top-end'];
  })();

  // What Vue's nextTick does here: run once the state set so far has rendered.
  const [, setTick] = useState(0);
  const afterCommitQueue = useRef<(() => void)[]>([]);
  const afterCommit = useCallback((fn: () => void) => {
    afterCommitQueue.current.push(fn);
    setTick(tick => tick + 1);
  }, []);
  useLayoutEffect(() => {
    const queue = afterCommitQueue.current;
    if (!queue.length) return;
    afterCommitQueue.current = [];
    for (const fn of queue) fn();
  });

  // ---------------------------------------------------------------- where the menu renders

  const sectionMode = () => {
    const section = opts().container?.closest('[data-dt-mode]');
    // The group's own document root (in an iframe, the iframe's) is the page's mode, which the menu inherits there.
    const mode = section && section !== section.ownerDocument.documentElement
      ? section.getAttribute('data-dt-mode')
      : null;
    return mode === 'light' || mode === 'dark' ? mode : null;
  };

  const placeMenu = () => {
    const inShadowRoot = isShadowRoot(opts().container?.getRootNode?.());
    const appendTo = opts().appendTo();
    const body = !inShadowRoot && appendTo !== 'parent';
    inBodyRef.current = body;
    setInBodyState(body);
    setMenuMode(body ? sectionMode() : null);
    if (inShadowRoot && appendTo === 'body' && !warnedBodyInShadow.current) {
      warnedBodyInShadow.current = true;
      devWarn(`${opts().name}: inside a shadow root the More menu stays next to More; ` +
        `${opts().appendToProp ?? 'appendTo'} 'body' is ignored.`);
    }
  };

  // The menu (role menu), in More's wrapper or in the body. Through DtDropdown's popover content element, not by id:
  // on a server-rendered page, hydration keeps the server's generated id, which differs from the one the group
  // generated.
  const menuEl = (): HTMLElement | null => opts().dropdown.current?.popoverContentEl ?? null;

  // The menu opens on the selected row: the option is on and that row is in the menu.
  const opensOnSelected = () =>
    Boolean(opts().openOnSelected) && opts().layout().menu.includes(opts().selectedId() as string);

  // The row the menu starts on, which DtDropdown applies as the menu opens (its initialHighlightId) and from which
  // the person's own pointer or key takes over. Chosen from how this open began: Up opens on the last row (APG menu
  // button), another opening key (a column's arrow toward the menu) on the first, as Down does, a click or Down on
  // the selected row with openOnSelected. None otherwise: DtDropdown's own start, the first row for a key.
  const [initialHighlightId, setInitialHighlightId] = useState<string | undefined>(undefined);
  // Decided as the menu opens, before the render that passes open down, so DtDropdown reads the row as it opens.
  function chooseStartRow () {
    const menuIds = opts().layout().menu;
    let id: string | null | undefined;
    if (openedWithUp.current) id = menuIds.at(-1);
    else if (openedWithOtherKey.current) id = menuIds[0];
    else if (opensOnSelected()) id = opts().selectedId();
    openedWithUp.current = false;
    openedWithOtherKey.current = false;
    setInitialHighlightId(isId(id) && menuIds.includes(id) ? opts().rowId(id) : undefined);
  }

  // Opening decides where the menu goes and which way it reads, before the render that passes open down, so DtPopover
  // builds its tippy instance with the placement decided here.
  const setOpen = (value: boolean) => {
    if (openRef.current === value) return;
    openRef.current = value;
    if (value) {
      chooseStartRow();
      placeMenu();
      const container = opts().container;
      if (container) setIsRtl(getComputedStyle(container).direction === 'rtl');
    }
    setOpenState(value);
  };

  // Nor does the menu inherit a direction set on an element around the group: it's given the group's.
  useLayoutEffect(() => {
    const menu = menuEl();
    if (!menu || !open) return;
    if (inBody) menu.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
    else menu.removeAttribute('dir');
  });

  // The focused element as the group's own root sees it, so a group in a shadow root finds its focused item. Focus in
  // a menu appended to the body is outside that root: then the document's.
  const activeElement = (): Element | null => {
    if (typeof document === 'undefined') return null;
    const root = opts().container?.getRootNode?.() as Document | ShadowRoot | undefined;
    return root?.activeElement ?? document.activeElement;
  };

  // ---------------------------------------------------------------- focus to and from More

  const focusTrigger = () => {
    opts().triggerButton()?.focus({ preventScroll: true });
  };

  // More shows and can take focus: a disabled group's More is a disabled button.
  const canFocusTrigger = () => {
    const button = opts().triggerButton() as HTMLButtonElement | null | undefined;
    return Boolean(opts().layout().overflow && button && !button.disabled);
  };

  // Focus and DtDropdown's highlight move together, so the arrow keys continue from the focused row.
  // Found by comparing ids rather than with a selector, so an id needs no escaping.
  const rowEl = (id: string) => {
    const rowId = opts().rowId(id);
    return [...(menuEl()?.querySelectorAll<HTMLElement>('[id]') ?? [])].find(el => el.id === rowId);
  };

  const focusRow = (id: string) => {
    const row = rowEl(id);
    if (!row) return;
    opts().dropdown.current?.setHighlightId(row.id);
    row.focus({ preventScroll: true });
    row.scrollIntoView?.({ block: 'nearest' });
  };

  /**
   * Where focus is, before a new layout: on an item in the row, a menu row, or More. Call it before the layout
   * changes: a row's place is read from the current menu.
   */
  const captureFocus = (itemIdOf: (el: Element) => string | undefined): OverflowFocus => {
    // Only while nothing else took focus meanwhile: focus moved elsewhere by the user stays there.
    const active = activeElement();
    const wrapper = opts().wrapper;
    const refocus = refocusTrigger.current &&
      (!active || active === active.ownerDocument.body || wrapper?.contains(active));
    refocusTrigger.current = false;
    if (refocus) return { trigger: true, refocus: true };
    if (!active || (!opts().container?.contains(active) && !menuEl()?.contains(active))) return {};
    if (opts().isRow(active) && !openRef.current) return { trigger: true };
    if (opts().isRow(active)) {
      const rowItem = opts().rowItemId(active);
      return { row: rowItem, rowIndex: opts().layout().menu.indexOf(rowItem as string) };
    }
    if (wrapper?.contains(active)) return { trigger: true };
    return { item: itemIdOf(active) };
  };

  /**
   * The open menu's focused row and its place in the menu, as captureFocus has it; null when no row has focus. Unlike
   * captureFocus, it leaves a refocus pending on More alone.
   */
  const focusedRow = (): OverflowFocus | null => {
    const active = activeElement();
    if (!openRef.current || !active || !menuEl()?.contains(active) || !opts().isRow(active)) return null;
    const row = opts().rowItemId(active);
    return { row, rowIndex: opts().layout().menu.indexOf(row as string) };
  };

  const moveFocus = (focus: OverflowFocus, result: OverflowMenuLayout) => {
    const visible = new Set(result.visible);
    const focusSelectedOrFirst = () => {
      const selected = opts().selectedId();
      opts().focusItem(selected != null && visible.has(selected) ? selected : result.visible[0]);
    };
    if (openRef.current && !result.overflow) setOpen(false);

    if (isId(focus.row)) {
      if (visible.has(focus.row)) {
        // The row's item came back to the row: focus moves to it.
        setOpen(false);
        opts().focusItem(focus.row);
      } else if (result.menu.includes(focus.row)) {
        focusRow(focus.row);
      } else if (result.menu.length) {
        // The row's item is gone: the next row, else the previous one.
        focusRow(result.menu[Math.min(focus.rowIndex ?? 0, result.menu.length - 1)]);
      } else if (result.overflow) {
        focusTrigger();
      } else {
        // No overflow: More is hidden, so focus goes to the selected item, else the first.
        focusSelectedOrFirst();
      }
      return;
    }
    if (isId(focus.item) && !visible.has(focus.item) && result.overflow) {
      focusTrigger();
      return;
    }
    if (focus.trigger && !result.overflow) focusSelectedOrFirst();
    else if (focus.refocus) focusTrigger();
  };

  /** After a new layout, puts focus back where captureFocus found it, wherever its item went. */
  const followFocus = (focus: OverflowFocus, result: OverflowMenuLayout) => {
    if (!(isId(focus.item) || isId(focus.row) || focus.trigger || (openRef.current && !result.overflow))) return;
    afterCommit(() => moveFocus(focus, result));
  };

  /** Closes the menu before the group remeasures (its rows can go meanwhile); focus in it moves to More. */
  const closeForRemeasure = () => {
    if (!openRef.current) return;
    const active = activeElement();
    if (active && menuEl()?.contains(active)) {
      focusTrigger();
      refocusTrigger.current = true;
    }
    setOpen(false);
  };

  // ---------------------------------------------------------------- the menu's keys

  const onUpdateOpen = (value: boolean) => {
    setOpen(value);
  };

  const onOpened = (isOpen: boolean) => {
    const active = activeElement();
    if (!isOpen && active && menuEl()?.contains(active)) focusTrigger();
  };

  const focusAfterMore = () => {
    const more = opts().wrapper;
    const menu = menuEl();
    let afterMore = false;
    for (const el of more ? composedElements(document) : []) {
      if (!afterMore) {
        afterMore = el === more;
        continue;
      }
      // An explicit negative tabindex is no Tab stop. Without one, tabIndex can read -1 for an element that takes
      // focus (editable text; media with controls in WebKit): the focus check below decides.
      if ((more as HTMLElement).contains(el) || menu?.contains(el) || !el.matches(TABBABLE) ||
        (el.hasAttribute('tabindex') && (el as HTMLElement).tabIndex < 0)) continue;
      (el as HTMLElement).focus();
      if ((el.getRootNode() as Document | ShadowRoot).activeElement === el) return;
    }
    focusTrigger();
  };

  const onMenuKeydown = (event: KeyboardEvent | { key: string; target: EventTarget | null; shiftKey: boolean;
    preventDefault: () => void }) => {
    const target = event.target as Element | null;
    const inMenu = target?.closest?.('[role="menu"]');
    if (!openRef.current && !inMenu && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      openedWithUp.current = event.key === 'ArrowUp';
      setOpen(true);
      return;
    }
    if (!openRef.current) return;
    if (event.key === 'Escape') {
      focusTrigger();
      setOpen(false);
    } else if (event.key === 'Tab') {
      setOpen(false);
      if (!inMenu) return;
      // Shift+Tab goes to More wherever the menu renders. In More's wrapper a menu that scrolls is itself a keyboard
      // stop in Chromium, so the browser's Shift+Tab would land on the closing menu and lose focus.
      if (event.shiftKey) {
        event.preventDefault();
        focusTrigger();
        return;
      }
      // Non-modal: in More's wrapper focus moves on by itself. In the body, the page's next stop would follow the
      // menu at the end of the page: Tab goes on from More, as in the wrapper.
      if (!inBodyRef.current) return;
      event.preventDefault();
      focusAfterMore();
    }
  };

  const onWrapperFocusout = (event: { relatedTarget: EventTarget | null }) => {
    const to = event.relatedTarget as Node | null;
    if (openRef.current && to && !opts().wrapper?.contains(to) && !menuEl()?.contains(to)) setOpen(false);
  };

  // Vue adds the group's wrapper listeners to a menu rendered in the body, which is outside More's wrapper in the DOM.
  // React doesn't need to: the menu is portalled from inside the wrapper, so its events bubble through the React tree
  // to the wrapper's own handlers, wherever the menu renders.

  // More is the end of the row's arrow cycle: on More, the next arrow (Right) goes to the row's first item, the
  // previous one (Left; Up in a column) to its last. In written order, as the row's own arrows go, in RTL too. Home on
  // More is Home in the row (onHome, with the group's activation); End stays on More, the cycle's end. The arrows move
  // as the row's arrows do too (onRove: the group focuses the item and, with automatic activation, selects it).
  // Returns true when it handled the key.
  const onTriggerArrow = (event: { key: string; target: EventTarget | null; preventDefault: () => void;
    stopPropagation: () => void }) => {
    const { hasItem, onHome, onRove } = opts();
    const layout = opts().layout();
    if (openRef.current || !layout.overflow || layout.collapsed ||
      !opts().triggerButton()?.contains(event.target as Node)) {
      return false;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Home') onHome();
      return true;
    }
    const previous = opts().isVertical() ? 'ArrowUp' : 'ArrowLeft';
    const columnNext = opts().downToFirstInColumn ? 'ArrowDown' : null;
    const next = opts().isVertical() ? columnNext : 'ArrowRight';
    if (event.key !== previous && event.key !== next) return false;
    const visible = new Set(layout.visible);
    const row = layout.order.filter(id => visible.has(id));
    const id = event.key === next ? row[0] : row.at(-1);
    if (id === undefined || !hasItem(id)) return false;
    event.preventDefault();
    event.stopPropagation();
    onRove(id);
    return true;
  };

  // The group's own opening keys (openKeys), on More. DtPopover forwards only Down and Up from More to DtDropdown,
  // which opens on those itself (onMenuKeydown): any other opening key is handled here, and opens on the first row.
  const onTriggerOpenKey = (event: OverflowKeyEvent) => {
    const keys = opts().openKeys?.();
    if (openRef.current || !keys?.includes(event.key) ||
      !opts().triggerButton()?.contains(event.target as Node)) {
      return false;
    }
    event.preventDefault();
    event.stopPropagation();
    openedWithOtherKey.current = true;
    setOpen(true);
    return true;
  };

  // More's wrapper listens in capture; the menu's rows reach it too, wherever the menu renders, through the React tree.
  // More's own arrow keys first, then Enter and Space on a row, before DtListItem acts on them: each input has one
  // path. Runs before DtDropdown opens the menu on a column's Up.
  const onRowKeydown = (event: OverflowKeyEvent) => {
    if (onTriggerArrow(event) || onTriggerOpenKey(event)) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target as HTMLElement | null;
    if (target && opts().isRow(target)) opts().onRowKey?.(event, target);
  };

  // Rows can change while the menu is open (a resize, a new item set): keep DtDropdown's highlight on the same row, by
  // id. Call it after each update of the rows.
  const resyncHighlight = () => {
    const dropdown = opts().dropdown.current;
    if (!openRef.current || !dropdown?.highlightId) return;
    if (dropdown.getItemIndex(dropdown.highlightId) !== dropdown.highlightIndex) {
      dropdown.setHighlightId(dropdown.highlightId);
    }
  };

  // ---------------------------------------------------------------- after a pick

  const releaseHeldKey = () => {
    const held = heldKey.current;
    if (!held) return;
    window.removeEventListener('keydown', held.onKeydown, true);
    window.removeEventListener('keyup', held.release, true);
    window.removeEventListener('blur', held.release);
    heldKey.current = null;
  };

  // After a keyboard pick, focus leaves the menu with the key still down: its repeats would act again on the item or
  // More. They're swallowed until the key is released.
  const swallowRepeats = (key: string) => {
    releaseHeldKey();
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === key && event.repeat) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const release = (event?: Event) => {
      if (!event || event.type === 'blur' || (event as KeyboardEvent).key === key) releaseHeldKey();
    };
    heldKey.current = { onKeydown, release };
    window.addEventListener('keydown', onKeydown, true);
    window.addEventListener('keyup', release, true);
    window.addEventListener('blur', release);
  };

  /**
   * Closes the menu after a pick, and focuses what focusPicked chooses once the group has updated.
   * `key` is the key that picked, for a keyboard pick.
   */
  const afterPick = (key: string | null, focusPicked: () => void) => {
    setOpen(false);
    if (key) swallowRepeats(key);
    afterCommit(focusPicked);
  };

  /** Removes the listeners the menu added outside the group. */
  const stop = () => {
    releaseHeldKey();
  };

  return {
    open,
    /** Whether the menu is open as of now, for callbacks between renders. */
    isOpen: () => openRef.current,
    setOpen,
    inBody,
    menuMode,
    initialHighlightId,
    defaultPlacement,
    defaultFallbackPlacements,
    menuEl,
    activeElement,
    focusTrigger,
    canFocusTrigger,
    captureFocus,
    focusedRow,
    followFocus,
    closeForRemeasure,
    onUpdateOpen,
    onOpened,
    onMenuKeydown,
    onWrapperFocusout,
    onTriggerArrow,
    onRowKeydown,
    resyncHighlight,
    afterPick,
    afterCommit,
    stop,
  };
}
