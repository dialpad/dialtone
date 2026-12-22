import { computed, nextTick, ref, warn, watch } from 'vue';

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
function* composedTree (el) {
  yield el;
  const assigned = el.localName === 'slot' ? el.assignedElements?.({ flatten: true }) ?? [] : [];
  const children = assigned.length ? assigned : (el.shadowRoot ?? el).children;
  for (const child of children) yield* composedTree(child);
}

function* composedElements (root) {
  for (const el of root.children) yield* composedTree(el);
}

// By shape rather than instanceof ShadowRoot, so a group rendered into another window's document (an iframe's) is seen.
const isShadowRoot = root => root?.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in root;

// The open menu fits the viewport: a non-modal DtPopover doesn't clamp its own height.
export const OVERFLOW_MENU_MAX_HEIGHT = 'min(var(--dt-layout-500), calc(50dvh - var(--dt-layout-50)))';
export const OVERFLOW_MENU_MAX_WIDTH = 'min(var(--dt-layout-500), calc(100dvw - var(--dt-spacing-200) * 2))';

/**
 * @param {object} options
 * @param {import('vue').Ref<HTMLElement|null>} options.container The group's element: its direction, color mode and
 *   root are the menu's.
 * @param {import('vue').Ref<HTMLElement|null>} options.wrapper More's wrapper, which holds the DtDropdown.
 * @param {import('vue').Ref<object|null>} options.dropdown The DtDropdown.
 * @param {{ order: string[], visible: string[], menu: string[], overflow: boolean, collapsed: boolean }} options.layout
 *   The group's current layout (overflowLayout's result, with the order).
 * @param {() => HTMLElement|null|undefined} options.triggerButton More's button.
 * @param {() => boolean} options.isVertical Whether the items stack in a column.
 * @param {() => string|undefined} options.appendTo 'parent' keeps the menu in More's wrapper; otherwise it renders
 *   in the body.
 * @param {string} [options.appendToProp] Where a consumer sets appendTo, for the shadow-root warning. Default 'appendTo'.
 * @param {string} options.name The group's name, for warnings.
 * @param {(el: Element) => boolean} options.isRow Whether an element is one of the menu's rows.
 * @param {(el: Element) => string|undefined} options.rowItemId The id of the item a menu row stands for.
 * @param {(id: string) => string} options.rowId A row's element id.
 * @param {(id: string) => void} options.focusItem Focuses an item in the row.
 * @param {(id: string) => boolean} options.hasItem Whether an item with this id is mounted now.
 * @param {() => string|null} options.selectedId The selected item's id.
 * @param {() => void} options.onHome Home on More: the group's Home in the row.
 * @param {(id: string) => void} options.onRove An arrow on More onto an item in the row: the group moves to it as its
 *   own arrows do.
 * @param {(event: KeyboardEvent, row: Element) => void} options.onRowKey Enter or Space on a menu row, in capture,
 *   after More's own arrow keys (onRowKeydown): the group picks the row's item.
 * @param {(event: MouseEvent) => void} [options.onRowAuxclick] A middle click in the menu, for link rows.
 * @param {boolean} [options.idsMayBeEmpty] Whether '' is an item's id (a value). Default false: '' is no item.
 * @param {boolean} [options.downToFirstInColumn] In a column, Down on More goes to the column's first item, as Right
 *   does in a row; the menu then opens with openKeys. Default false: Down opens the menu.
 * @param {boolean} [options.openOnSelected] Whether the menu opens on the selected item's row, when it's in the menu,
 *   instead of the first: focus and the scroll position land on it, by click or key (Up still opens on the last row).
 *   Default false.
 * @param {() => string[]|undefined} [options.openKeys] More arrows that open its menu on the first row, besides Down
 *   and Up (Up on the last row), read at each key.
 */
export function useOverflowMenu (options) {
  const { container, wrapper, dropdown, layout, appendToProp = 'appendTo' } = options;
  // An item's id, or nothing: '' is an id only with idsMayBeEmpty.
  const isId = id => (options.idsMayBeEmpty ? id !== null && id !== undefined : Boolean(id));
  const open = ref(false);
  const isRtl = ref(false);
  // The menu renders in the body by default; appendTo 'parent' keeps it in More's wrapper. Inside a shadow root it's
  // always the wrapper: DtPopover's body is then the document's, outside the group's tree, where the shadow tree's tab
  // order, focus and styles don't reach. Decided as the menu opens (placeMenu, from the watch on open), so a group
  // moved into or out of a shadow root after mount follows its new tree. DtPopover places the menu only as it opens,
  // so the handlers read the same decision until the next open, whatever appendTo does meanwhile.
  const inBody = ref(true);
  // In the body the menu is outside the group's tree, so it doesn't inherit the color mode of a section around the
  // group (v-dt-mode, DtModeIsland): it's given that section's mode. The page's own mode it inherits.
  const menuMode = ref(null);
  let warnedBodyInShadow = false;
  // Focus went from the menu to More as a new size or orientation closed it. More can be hidden while the group
  // remeasures, which drops focus: the next layout puts it back (on More, or with no overflow on an item).
  let refocusTrigger = false;
  let openedWithUp = false;
  let openedWithOtherKey = false;
  let heldKey = null;

  const defaultPlacement = computed(() => {
    if (options.isVertical()) return isRtl.value ? 'left-end' : 'right-end';
    return isRtl.value ? 'bottom-start' : 'bottom-end';
  });
  const defaultFallbackPlacements = computed(() => {
    if (options.isVertical()) return isRtl.value ? ['left-start', 'top'] : ['right-start', 'top'];
    return isRtl.value ? ['top-start'] : ['top-end'];
  });

  // ---------------------------------------------------------------- where the menu renders

  function sectionMode () {
    const section = container.value?.closest('[data-dt-mode]');
    // The group's own document root (in an iframe, the iframe's) is the page's mode, which the menu inherits there.
    const mode = section && section !== section.ownerDocument.documentElement ? section.getAttribute('data-dt-mode') : null;
    return mode === 'light' || mode === 'dark' ? mode : null;
  }

  function placeMenu () {
    const inShadowRoot = isShadowRoot(container.value?.getRootNode?.());
    const appendTo = options.appendTo();
    inBody.value = !inShadowRoot && appendTo !== 'parent';
    menuMode.value = inBody.value ? sectionMode() : null;
    if (inShadowRoot && appendTo === 'body' && !warnedBodyInShadow) {
      warnedBodyInShadow = true;
      warn(`${options.name}: inside a shadow root the More menu stays next to More; ${appendToProp} 'body' is ignored.`);
    }
  }

  // Nor does it inherit a direction set on an element around the group: it's given the group's.
  function setMenuDirection () {
    const menu = menuEl();
    if (!menu) return;
    if (inBody.value) menu.setAttribute('dir', isRtl.value ? 'rtl' : 'ltr');
    else menu.removeAttribute('dir');
  }

  // The menu (role menu), in More's wrapper or in the body. Through DtPopover's content element (as DtDropdown reads
  // it), not by id: on a server-rendered page, hydration keeps the server's generated id, which differs from the one
  // the group generated.
  const menuEl = () => dropdown.value?.$refs.popover?.popoverContentEl ?? null;

  // The focused element as the group's own root sees it, so a group in a shadow root finds its focused item. Focus in
  // a menu appended to the body is outside that root: then the document's.
  function activeElement () {
    if (typeof document === 'undefined') return null;
    return container.value?.getRootNode?.().activeElement ?? document.activeElement;
  }

  // Pre-flush (the default): before the render that passes open down, so DtPopover builds its tippy instance with the
  // placement decided here.
  watch(open, value => {
    if (!value) return;
    placeMenu();
    if (container.value) isRtl.value = getComputedStyle(container.value).direction === 'rtl';
    setMenuDirection();
  });

  // ---------------------------------------------------------------- an inert group

  // The group, or a section around it, made inert while the menu is open: in the body the menu is outside that lock,
  // so it closes. Read from the attribute, within the group's own document or shadow tree, up to a modal dialog, which
  // escapes inertness around it. Returns true when it did. A row being picked asks here first, before the observer
  // has run.
  function closeIfInert () {
    // Feature-detected: not every DOM knows :modal.
    const modal = window.CSS?.supports?.('selector(:modal)') ? ', dialog:modal' : '';
    if (!container.value?.closest(`[inert]${modal}`)?.hasAttribute('inert')) return false;
    open.value = false;
    // An open refused in the same task never reaches the watcher that reads these.
    openedWithUp = false;
    openedWithOtherKey = false;
    return true;
  }

  // Watched only while the menu is open, in the tree the group is in.
  let inertObserver = null;
  function stopWatchingInert () {
    inertObserver?.disconnect();
    inertObserver = null;
  }
  watch(open, value => {
    stopWatchingInert();
    if (!value || !container.value || typeof MutationObserver === 'undefined') return;
    const root = container.value.getRootNode();
    inertObserver = new MutationObserver(closeIfInert);
    inertObserver.observe(isShadowRoot(root) ? root : container.value.ownerDocument.documentElement, {
      subtree: true, attributes: true, attributeFilter: ['inert'],
    });
    // A lock set before the observer started is one it never reports.
    closeIfInert();
  });

  // ---------------------------------------------------------------- focus to and from More

  function focusTrigger () {
    options.triggerButton()?.focus({ preventScroll: true });
  }

  // More shows and can take focus: a disabled group's More is a disabled button.
  function canFocusTrigger () {
    const button = options.triggerButton();
    return Boolean(layout.overflow && button && !button.disabled);
  }

  // Focus and DtDropdown's highlight move together, so the arrow keys continue from the focused row.
  // Found by comparing ids rather than with a selector, so an id needs no escaping.
  function rowEl (id) {
    const rowId = options.rowId(id);
    return [...(menuEl()?.querySelectorAll('[id]') ?? [])].find(el => el.id === rowId);
  }

  function focusRow (id) {
    const row = rowEl(id);
    if (!row) return;
    dropdown.value.setHighlightId(row.id);
    row.focus({ preventScroll: true });
    row.scrollIntoView?.({ block: 'nearest' });
  }

  /**
   * Where focus is, before a new layout: on an item in the row, a menu row, or More. Call it before the layout
   * changes: a row's place is read from the current menu.
   * @param {(el: Element) => string|undefined} itemIdOf The id of the item in the row whose element is focused.
   */
  function captureFocus (itemIdOf) {
    // Only while nothing else took focus meanwhile: focus moved elsewhere by the user stays there.
    const active = activeElement();
    const refocus = refocusTrigger &&
      (!active || active === active.ownerDocument.body || wrapper.value?.contains(active));
    refocusTrigger = false;
    if (refocus) return { trigger: true, refocus: true };
    if (!active || (!container.value?.contains(active) && !menuEl()?.contains(active))) return {};
    if (options.isRow(active) && !open.value) return { trigger: true };
    if (options.isRow(active)) {
      const rowItem = options.rowItemId(active);
      return { row: rowItem, rowIndex: layout.menu.indexOf(rowItem) };
    }
    if (wrapper.value?.contains(active)) return { trigger: true };
    return { item: itemIdOf(active) };
  }

  /**
   * The open menu's focused row and its place in the menu, as captureFocus has it; null when no row has focus. Unlike
   * captureFocus, it leaves a refocus pending on More alone.
   */
  function focusedRow () {
    const active = activeElement();
    if (!open.value || !active || !menuEl()?.contains(active) || !options.isRow(active)) return null;
    const row = options.rowItemId(active);
    return { row, rowIndex: layout.menu.indexOf(row) };
  }

  /** After a new layout, puts focus back where captureFocus found it, wherever its item went. */
  function followFocus (focus, result) {
    if (!(isId(focus.item) || isId(focus.row) || focus.trigger || (open.value && !result.overflow))) return;
    nextTick(() => moveFocus(focus, result));
  }

  function moveFocus (focus, result) {
    const visible = new Set(result.visible);
    const focusSelectedOrFirst = () => {
      const selected = options.selectedId();
      options.focusItem(visible.has(selected) ? selected : result.visible[0]);
    };
    if (open.value && !result.overflow) open.value = false;

    if (isId(focus.row)) {
      if (visible.has(focus.row)) {
        // The row's item came back to the row: focus moves to it.
        open.value = false;
        options.focusItem(focus.row);
      } else if (result.menu.includes(focus.row)) {
        focusRow(focus.row);
      } else if (result.menu.length) {
        // The row's item is gone: the next row, else the previous one.
        focusRow(result.menu[Math.min(focus.rowIndex, result.menu.length - 1)]);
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
  }

  /** Closes the menu before the group remeasures (its rows can go meanwhile); focus in it moves to More. */
  function closeForRemeasure () {
    if (!open.value) return;
    if (menuEl()?.contains(activeElement())) {
      focusTrigger();
      refocusTrigger = true;
    }
    open.value = false;
  }

  // The menu opens on the selected row: the option is on and that row is in the menu.
  const opensOnSelected = () => Boolean(options.openOnSelected) && layout.menu.includes(options.selectedId());

  // The row the menu starts on, which DtDropdown applies as the menu opens (its initialHighlightId) and from which
  // the person's own pointer or key takes over. Chosen from how this open began: Up opens on the last row (APG menu
  // button), another opening key (a column's arrow toward the menu) on the first, as Down does, a click or Down on
  // the selected row with openOnSelected. None otherwise: DtDropdown's own start, the first row for a key.
  const initialHighlightId = ref(undefined);
  // Pre-flush, before the render that passes `open` down, so DtDropdown reads the row as it opens.
  watch(open, isOpen => {
    if (!isOpen) return;
    const menuIds = layout.menu;
    let id;
    if (openedWithUp) id = menuIds.at(-1);
    else if (openedWithOtherKey) id = menuIds[0];
    else if (opensOnSelected()) id = options.selectedId();
    openedWithUp = false;
    openedWithOtherKey = false;
    initialHighlightId.value = isId(id) && menuIds.includes(id) ? options.rowId(id) : undefined;
  });

  // ---------------------------------------------------------------- the menu's keys

  function onUpdateOpen (value) {
    open.value = value;
  }

  function onOpened (isOpen) {
    if (!isOpen && menuEl()?.contains(activeElement())) focusTrigger();
  }

  function onMenuKeydown (event) {
    const inMenu = event.target.closest?.('[role="menu"]');
    if (!open.value && !inMenu && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      openedWithUp = event.key === 'ArrowUp';
      open.value = true;
      return;
    }
    if (!open.value) return;
    if (event.key === 'Escape') {
      focusTrigger();
      open.value = false;
    } else if (event.key === 'Tab') {
      open.value = false;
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
      if (!inBody.value) return;
      event.preventDefault();
      focusAfterMore();
    }
  }

  function focusAfterMore () {
    const more = wrapper.value;
    const menu = menuEl();
    let afterMore = false;
    for (const el of more ? composedElements(document) : []) {
      if (!afterMore) {
        afterMore = el === more;
        continue;
      }
      // An explicit negative tabindex is no Tab stop. Without one, tabIndex can read -1 for an element that takes
      // focus (editable text; media with controls in WebKit): the focus check below decides.
      if (more.contains(el) || menu?.contains(el) || !el.matches(TABBABLE) ||
        (el.hasAttribute('tabindex') && el.tabIndex < 0)) continue;
      el.focus();
      if (el.getRootNode().activeElement === el) return;
    }
    focusTrigger();
  }

  function onWrapperFocusout (event) {
    const to = event.relatedTarget;
    if (open.value && to && !wrapper.value?.contains(to) && !menuEl()?.contains(to)) open.value = false;
  }

  // More's wrapper listens in capture (and the menu too, when it renders in the body). More's own arrow keys first, then
  // Enter and Space on a row, before DtListItem acts on them: each input has one path. Runs before DtDropdown opens the
  // menu on a column's Up.
  function onRowKeydown (event) {
    if (onTriggerArrow(event) || onTriggerOpenKey(event)) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (options.isRow(event.target)) options.onRowKey(event, event.target);
  }

  // In the body, the menu's rows are outside More's wrapper, whose listeners handle them otherwise: the menu gets them.
  let listenedMenu = null;
  function listenOnMenu () {
    const menu = inBody.value ? menuEl() : null;
    if (menu === listenedMenu) return;
    stopListeningOnMenu();
    if (!menu) return;
    menu.addEventListener('keydown', onRowKeydown, true);
    menu.addEventListener('auxclick', options.onRowAuxclick);
    menu.addEventListener('focusout', onWrapperFocusout);
    listenedMenu = menu;
  }
  function stopListeningOnMenu () {
    listenedMenu?.removeEventListener('keydown', onRowKeydown, true);
    listenedMenu?.removeEventListener('auxclick', options.onRowAuxclick);
    listenedMenu?.removeEventListener('focusout', onWrapperFocusout);
    listenedMenu = null;
  }

  // Rows can change while the menu is open (a resize, a new item set): keep DtDropdown's highlight on the same row, by
  // id. _getItemIndex is DtDropdown's private method (DLT-4014 moves this into DtDropdown): if it's gone, skip the
  // re-sync rather than throw. Call it after each update of the rows.
  function resyncHighlight () {
    const menu = dropdown.value;
    if (!open.value || !menu?.highlightId || typeof menu._getItemIndex !== 'function') return;
    if (menu._getItemIndex(menu.highlightId) !== menu.highlightIndex) menu.setHighlightId(menu.highlightId);
  }
  watch([open, inBody], () => nextTick(listenOnMenu), { flush: 'post' });

  // More is the end of the row's arrow cycle: on More, the next arrow (Right) goes to the row's first item, the
  // previous one (Left; Up in a column) to its last. In written order, as the row's own arrows go, in RTL too. Home on
  // More is Home in the row (onHome, with the group's activation); End stays on More, the cycle's end. The arrows move
  // as the row's arrows do too (onRove: the group focuses the item and, with automatic activation, selects it).
  // Returns true when it handled the key.
  function onTriggerArrow (event) {
    const { hasItem, onHome, onRove } = options;
    if (open.value || !layout.overflow || layout.collapsed || !options.triggerButton()?.contains(event.target)) {
      return false;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Home') onHome();
      return true;
    }
    const previous = options.isVertical() ? 'ArrowUp' : 'ArrowLeft';
    const columnNext = options.downToFirstInColumn ? 'ArrowDown' : null;
    const next = options.isVertical() ? columnNext : 'ArrowRight';
    if (event.key !== previous && event.key !== next) return false;
    const visible = new Set(layout.visible);
    const row = layout.order.filter(id => visible.has(id));
    const id = event.key === next ? row[0] : row.at(-1);
    if (!hasItem(id)) return false;
    event.preventDefault();
    event.stopPropagation();
    onRove(id);
    return true;
  }

  // The group's own opening keys (openKeys), on More. DtPopover forwards only Down and Up from More to DtDropdown,
  // which opens on those itself (onMenuKeydown): any other opening key is handled here, and opens on the first row.
  function onTriggerOpenKey (event) {
    const keys = options.openKeys?.();
    if (open.value || !keys?.includes(event.key) || !options.triggerButton()?.contains(event.target)) return false;
    event.preventDefault();
    event.stopPropagation();
    openedWithOtherKey = true;
    open.value = true;
    return true;
  }

  // ---------------------------------------------------------------- after a pick

  // After a keyboard pick, focus leaves the menu with the key still down: its repeats would act again on the item or
  // More. They're swallowed until the key is released.
  function swallowRepeats (key) {
    releaseHeldKey();
    const onKeydown = event => {
      if (event.key === key && event.repeat) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const release = event => { if (!event || event.type === 'blur' || event.key === key) releaseHeldKey(); };
    heldKey = { onKeydown, release };
    window.addEventListener('keydown', onKeydown, true);
    window.addEventListener('keyup', release, true);
    window.addEventListener('blur', release);
  }

  function releaseHeldKey () {
    if (!heldKey) return;
    window.removeEventListener('keydown', heldKey.onKeydown, true);
    window.removeEventListener('keyup', heldKey.release, true);
    window.removeEventListener('blur', heldKey.release);
    heldKey = null;
  }

  /**
   * Closes the menu after a pick, and focuses what focusPicked chooses once the group has updated.
   * @param {string|null} key The key that picked, for a keyboard pick.
   * @param {() => void} focusPicked
   */
  function afterPick (key, focusPicked) {
    open.value = false;
    if (key) swallowRepeats(key);
    nextTick(focusPicked);
  }

  /** Removes the listeners and observer the menu added outside the group. */
  function stop () {
    releaseHeldKey();
    stopListeningOnMenu();
    stopWatchingInert();
  }

  return {
    open,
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
    closeIfInert,
    onUpdateOpen,
    onOpened,
    onMenuKeydown,
    onWrapperFocusout,
    onRowKeydown,
    resyncHighlight,
    afterPick,
    stop,
  };
}
