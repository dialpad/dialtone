import {
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type Ref,
} from 'react';
import type { Placement } from 'tippy.js';
import { cx, type ClassValue } from '../../common/cx';
import { HighlightIdContext, useKeyboardListNavigation } from '../../common/keyboard-list-navigation';
import { renderSlot, type SlotProp } from '../../common/slots';
import { LIST_ITEM_NAVIGATION_TYPES, type ListItemNavigationType } from '../ListItem';
import {
  DtPopover,
  type DtPopoverAnchorAttrs,
  type DtPopoverCloseScope,
  type DtPopoverProps,
  type PopoverAppendTo,
  type PopoverContentWidth,
  type PopoverDirection,
} from '../Popover';
import {
  DROPDOWN_PADDING_CLASSES,
  DropdownScrollbarDefaultContext,
  type DropdownPadding,
} from './DropdownConstants';

const LIST_ITEM_ROLES = ['menuitem', 'menuitemradio'];
// The keyboard list navigation mixin's `_getListItemNodes` selector, which the hook doesn't expose.
const LIST_ITEM_SELECTOR = [...LIST_ITEM_ROLES.map(role => `[role="${role}"]`), '#sr-only-close-button'].join(', ');
const DEFAULT_FALLBACK_PLACEMENTS: Placement[] = ['auto'];
const ARROW_CODES = ['Up', 'ArrowUp', 'Down', 'ArrowDown'];

// DtListItem's `disabled` modifier. Hand-rolled aria-disabled rows don't carry it and keep the legacy behavior.
const isDisabledRow = (element: Element | null | undefined) =>
  Boolean(element?.classList.contains('d-list-item--disabled'));

const isFocused = (element: Element | null | undefined) =>
  element ? (element.getRootNode() as Document | ShadowRoot).activeElement === element : false;

/** Vue's `$nextTick`: resolves once the render React has queued has been committed to the DOM. */
const nextTick = () => Promise.resolve();

/** What an open that starts on a row (initialHighlightId) has done so far. */
interface StartState {
  /** The row's id as this open read it; empty: none. */
  id: string;
  /** Counts opens, so work deferred from one can tell it was replaced by the next. */
  generation: number;
  /** The row took the highlight as this open began. */
  applied: boolean;
  /** What DtPopover focuses once its enter transition ends: the start row, then wherever the person's input left focus. */
  focusTarget: HTMLElement | null;
  /** Tab took focus out of a non-modal menu: the end of the enter transition leaves it there. */
  focusLeft: boolean;
  /** A pointer or key moved the highlight since this open began, so the start row no longer applies. */
  inputSince: boolean;
}

const NO_START: StartState = { id: '', generation: 0, applied: false, focusTarget: null, focusLeft: false, inputSince: false };

/**
 * What the anchor slot gets to bind on the element that opens the dropdown: the popover's anchor attrs, spread into
 * the scope itself, as Vue's `<slot v-bind="attrs">` does.
 */
export type DtDropdownAnchorScope = DtPopoverAnchorAttrs;

/**
 * The parts of Vue's DtDropdown instance that DtTabGroup's More menu reads through its template ref: the popover's
 * content element and the list's highlight methods. Given through `apiRef`, since `ref` is the root element.
 */
export interface DtDropdownHandle {
  /** Vue's `$refs.popover.popoverContentEl`: the `.d-popover__dialog` element the list is rendered in. */
  readonly popoverContentEl: HTMLElement | null;
  /** Highlights the row with this id. */
  setHighlightId: (id: string) => void;
  /** Highlights the first row, as the Home key does. */
  onHomeKey: () => void;
  /** Highlights the last row, as the End key does. */
  onEndKey: () => void;
  /** The highlighted row's id. */
  readonly highlightId: string | undefined;
  /** The highlighted row's index, -1 for none. */
  readonly highlightIndex: number;
  /** The index of the row with this id, or undefined while there is no list. */
  getItemIndex: (id: string) => number | undefined;
}

/** Popover props and attributes go to the DtPopover, as Vue's `$attrs` do. */
type PopoverPassThrough = Omit<DtPopoverProps,
  'anchor' | 'content' | 'headerContent' | 'footerContent' | 'padding' | 'onKeyDown' | 'onOpened' | 'openWithArrowKeys'>;

export interface DtDropdownProps extends PopoverPassThrough {
  /**
   * Controls whether the dropdown is shown. When null (default), the dropdown toggles on click. When set to true or
   * false, the default trigger is disabled and the parent controls visibility, through `onOpenChange`.
   */
  open?: boolean | null;

  /**
   * Optional callback receiving the open boolean on logical visibility changes. Includes an initial `true` on the
   * first commit when `open` is true. Does not declare or emit an open-change event. Removing it while open or closing
   * releases its scroll lock; other open overlays keep theirs. Removal skips the close transition and focus
   * restoration. To close visibly first, remove after onOpened(false).
   */
  visibilityChangeCallback?: (open: boolean) => void;

  /**
   * Forwards anchor ArrowUp/ArrowDown through `onKeyDown` with a boolean `open` prop, without toggling. Closed anchor
   * arrows keep their default action and propagation for the consumer. Accept opening synchronously in the `onKeyDown`
   * callback for first-row focus.
   */
  forwardAnchorArrowKeys?: boolean;

  /** Opens the dropdown on right click (context menu). If you set this value to `true`, the default trigger behavior will be disabled. */
  openOnContext?: boolean;

  /** Vertical padding size around the list element. */
  padding?: DropdownPadding;

  /**
   * Determines modal state, dropdown has a modal overlay preventing interaction with elements below it, but it is
   * invisible.
   */
  modal?: boolean;

  /** Width configuration for the popover content. When its value is 'anchor', the popover content will have the same width as the anchor. */
  contentWidth?: PopoverContentWidth | null;

  /** Determines maximum height for the popover before overflow. Possible units rem|px|em */
  maxHeight?: string;

  /** Determines maximum width for the popover before overflow. Possible units rem|px|%|em */
  maxWidth?: string;

  /**
   * Shows the Dialtone scrollbar (v-dt-scrollbar) on the menu when its items overflow, so people can see there
   * are more items. The menu keeps its DOM: no wrapper element. It's created just after the menu first opens and
   * fades in, so opening costs the same as without it. Needs a `DtScrollbarProvider` around the app and the
   * overlayscrollbars/overlayscrollbars.css stylesheet; without either, or in a browser without scroll-driven
   * animations, the native scrollbar stays. Unset, it follows the app's default
   * (`DropdownScrollbarDefaultContext`), which is off unless the app provides `true`; `false` opts out of it.
   */
  scrollbar?: boolean;

  /**
   * Sets an ID on the list element of the component. Used by several aria attributes as well as when deriving the IDs
   * for each item. Generated when unset.
   */
  listId?: string;

  /**
   * The type of navigation that this component should support.
   * - "arrow-keys" for items that are navigated with UP/DOWN keys.
   * - "tab" for items that are navigated using the TAB key.
   * - "none" for static items that are not interactive.
   * @values arrow-keys, tab, none
   * @default 'arrow-keys'
   */
  navigationType?: ListItemNavigationType;

  /**
   * If the dropdown does not fit in the direction described by "placement", it will attempt to change it's direction
   * to the "fallbackPlacements".
   */
  fallbackPlacements?: Placement[];

  /** The direction the dropdown displays relative to the anchor. */
  placement?: PopoverDirection;

  /** A method that will be called when the selection goes past the beginning of the list. */
  onBeginningOfList?: (() => void) | null;

  /** A method that will be called when the selection goes past the end of the list. */
  onEndOfList?: (() => void) | null;

  /** Additional class for the wrapper list element. */
  listClass?: ClassValue;

  /** Additional class for the footer wrapper element. */
  footerClass?: ClassValue;

  /**
   * Sets the element to which the popover is going to append to. 'body' will append to the nearest body (supports
   * shadow DOM).
   */
  appendTo?: PopoverAppendTo | HTMLElement;

  /**
   * If set to false the dialog will display over top of the anchor when there is insufficient space. If set to true it
   * will never move from its position relative to the anchor and will clip instead.
   * See https://popper.js.org/docs/v2/modifiers/prevent-overflow/#tether
   */
  tether?: boolean;

  /** Named transition when the content display is toggled. See DtLazyShow. */
  transition?: string;

  /**
   * Dropdown trigger. Bind the three ARIA scope keys on it: `aria-expanded` ("true" or "false"), `aria-controls` (the
   * id of the popup element with role="menu") and `aria-haspopup` ("menu").
   */
  anchor?: SlotProp<DtDropdownAnchorScope>;

  /** Slot for the list component. */
  list?: SlotProp<DtPopoverCloseScope>;

  /** Slot for the footer content. */
  footer?: SlotProp<DtPopoverCloseScope>;

  /** Native keydown event, from the anchor (Enter, Space, ArrowUp, ArrowDown) and from the open dropdown (every key). */
  onKeyDown?: (event: KeyboardEvent) => void;

  /**
   * The `id` of the list row the menu starts on. As the menu opens, that row takes the highlight and focus and
   * scrolls into view, before the first frame paints. A pointer or key used after the menu opens wins over it,
   * and each open starts on it again, even one that begins while the last is still closing. Unset, the menu
   * opens as it always did: on the first row for an arrow key, on none for a click. If no row has the id
   * (or the navigation type isn't arrow-keys), it opens that way too. It can name a disabled row, which takes
   * focus as an arrow key would, and a consumer `initialFocusElement` still decides where focus goes. Read when
   * the menu opens, so set it before or with `open`.
   * @default undefined
   */
  initialHighlightId?: string;

  /** Called with the highlighted item's index when the highlight changes. */
  onHighlight?: (index: number) => void;

  /** Called after the current transition and initial focus work complete. */
  onOpened?: (opened: boolean) => void;

  /** The dropdown's imperative handle: Vue's public instance members (see `DtDropdownHandle`). */
  apiRef?: Ref<DtDropdownHandle>;
}

/**
 * A Dropdown presents a list of options or actions. It's a popover with a list and keyboard navigation.
 * @see https://dialtone.dialpad.com/components/dropdown.html
 */
export function DtDropdown ({
  open = null,
  visibilityChangeCallback,
  forwardAnchorArrowKeys = false,
  openOnContext = false,
  padding = 'small',
  modal = true,
  contentWidth = null,
  maxHeight = '',
  maxWidth = '',
  // undefined, not false: "not set" (follow the app default) has to differ from an explicit opt-out.
  scrollbar,
  listId: listIdProp,
  navigationType = LIST_ITEM_NAVIGATION_TYPES.ARROW_KEYS,
  fallbackPlacements = DEFAULT_FALLBACK_PLACEMENTS,
  placement = 'bottom',
  onBeginningOfList = null,
  onEndOfList = null,
  listClass = '',
  footerClass = '',
  appendTo = 'body',
  tether = true,
  transition = 'fade',
  dialogClass,
  initialHighlightId,
  anchor,
  list,
  footer,
  onKeyDown,
  onHighlight,
  onOpened,
  apiRef,
  ...rest
}: DtDropdownProps) {
  // An app turns the scrollbar on for every dropdown by providing true.
  const appScrollbarDefault = useContext(DropdownScrollbarDefaultContext);
  const generatedListId = useId();
  const listId = listIdProp ?? generatedListId;
  const listRef = useRef<HTMLUListElement>(null);
  const [openedWithKeyboard, setOpenedWithKeyboard] = useState(false);
  // Vue's isOpen: what the popover last reported through `opened`. Only key handlers read it.
  const isOpenRef = useRef<boolean | null>(null);
  // Vue's isLogicallyOpen: what the popover last reported through its visibility callback.
  const isLogicallyOpenRef = useRef(false);
  // Vue's pendingArrowOpening: the latest forwarded anchor arrow, until the parent accepts or ignores it.
  const pendingArrowOpeningRef = useRef<object | null>(null);

  const isArrowKeyNav = navigationType === LIST_ITEM_NAVIGATION_TYPES.ARROW_KEYS;
  // Vue binds role="menu", then $attrs, so a consumer's role wins; an explicitly unset one falls to DtPopover's default.
  const popoverRole = 'role' in rest ? (rest.role ?? 'dialog') : 'menu';
  const showCloseButton = rest.showCloseButton ?? false;

  const getListElement = () => listRef.current;

  // Vue's popover.popoverContentEl: the `.d-popover__dialog` element the list is rendered in.
  const getPopoverContentEl = () => listRef.current?.closest<HTMLElement>('.d-popover__dialog') ?? null;

  // The keyboard navigation mixin's _getListItemNodes.
  const getListItemNodes = (): HTMLElement[] => {
    const listElement = listRef.current;
    if (!listElement) return [];
    return Array.from(listElement.querySelectorAll<HTMLElement>(LIST_ITEM_SELECTOR))
      .filter(item => item.getAttribute('role') !== 'menuitemradio' || item.id);
  };

  const itemsLength = () => getListItemNodes().length;

  // Vue's activeItemEl, for a given highlighted id.
  const getActiveItem = (highlightId: string | undefined) =>
    (highlightId ? getListItemNodes().find(item => item.id === highlightId) ?? null : null);

  // Vue assigns highlightIndex and highlightId directly when a start begins, which reports nothing.
  const silentHighlight = useRef(false);

  const nav = useKeyboardListNavigation({
    listItemRole: LIST_ITEM_ROLES,
    getListElement,
    getActiveItem,
    afterHighlightMethod: (index) => {
      if (index === itemsLength() - 1 || silentHighlight.current) {
        return;
      }
      onHighlight?.(index);
    },
    // Called from key handlers, by which time `nav` is set.
    beginningOfListMethod: () => (onBeginningOfList ?? nav.jumpToEnd)(),
    endOfListMethod: () => (onEndOfList ?? nav.jumpToBeginning)(),
    focusOnKeyboardNavigation: true,
  });

  // Re-created every render, so `highlightId` and `highlightIndex` are the latest.
  useImperativeHandle(apiRef, () => ({
    get popoverContentEl () { return getPopoverContentEl(); },
    setHighlightId: (id: string) => nav.setHighlightId(id),
    onHomeKey: () => nav.onHomeKey(),
    onEndKey: () => nav.onEndKey(),
    highlightId: nav.highlightId,
    highlightIndex: nav.highlightIndex,
    getItemIndex: (id: string) => (getListElement() ? getListItemNodes().findIndex(item => item.id === id) : undefined),
  }));

  // initialHighlightId: what this open started on, kept in state for the render and mirrored in a ref for the handlers,
  // which read what they just wrote, as Vue's synchronous data does. Read as the open begins, so a later change of the
  // prop applies to the next open. The latest props, for callbacks that run between renders.
  const latest = useRef({ initialHighlightId, isArrowKeyNav, consumerFocus: rest.initialFocusElement !== undefined });
  latest.current = { initialHighlightId, isArrowKeyNav, consumerFocus: rest.initialFocusElement !== undefined };
  const [start, setStart] = useState<StartState>(NO_START);
  const startRef = useRef(start);
  const updateStart = (patch: Partial<StartState>) => {
    startRef.current = { ...startRef.current, ...patch };
    setStart(startRef.current);
  };
  // This opening has a start row: the id it read when it began, still matching a row.
  const ownsStart = Boolean(start.id);
  // With a start row, the row it chose or the person's own input already decided the highlight.
  const startDecided = () => Boolean(startRef.current.id) && (startRef.current.applied || startRef.current.inputSince);
  // Where DtPopover focuses when its enter transition ends. With a start row it's where focus already is, so that
  // it never overrides what the person did during the fade.
  const initialFocusTarget = (() => {
    if (ownsStart && (start.applied || start.inputSince)) {
      if (start.focusLeft && !modal) return 'none';
      return start.focusTarget ?? 'dialog';
    }
    return openedWithKeyboard ? 'first' : 'dialog';
  })();

  // An unset binding in rest would overwrite the start row's focus target with DtPopover's default.
  const startFocus: Pick<DtPopoverProps, 'initialFocusElement'> =
    ownsStart && rest.initialFocusElement === undefined ? { initialFocusElement: initialFocusTarget } : {};

  const resetStart = () => {
    updateStart({ applied: false, focusTarget: null, focusLeft: false, inputSince: false });
  };

  // Every open, including one that begins while the last is closing (DtPopover then never reports that close, so
  // the last open's highlight would stay): drop what the last open left. The start row applies from the effect on
  // the generation, once the open has rendered.
  const beginStart = (id: string) => {
    updateStart({
      id, generation: startRef.current.generation + 1, applied: false, focusTarget: null, focusLeft: false,
      inputSince: false,
    });
    // Nothing was highlighted by anyone. Without a list there's no highlight to drop.
    if (!listRef.current) return;
    silentHighlight.current = true;
    try {
      nav.setHighlightIndex(-1);
    } finally {
      silentHighlight.current = false;
    }
  };

  // The start row takes the highlight and focus, a disabled DtListItem row too, as an arrow key does.
  const applyStart = (generation: number) => {
    const current = startRef.current;
    if (generation !== current.generation || !isLogicallyOpenRef.current || current.inputSince || current.applied ||
      !listRef.current) return;
    const row = getListItemNodes().find(item => item.id === current.id);
    if (!row) {
      // No row has the id: this opening is an unset one, and DtDropdown's own start and focus apply.
      updateStart({ id: '' });
      return;
    }
    const takesFocus = !latest.current.consumerFocus;
    updateStart({ applied: true, focusTarget: takesFocus ? row : null });
    nav.setHighlightId(row.id);
    if (takesFocus) row.focus({ preventScroll: true });
    // Only the nearest edge: a centered row would scroll every ancestor too, the page included.
    row.scrollIntoView?.({ block: 'nearest' });
  };

  // After the render of the open, and one tick on: the show (the dialog has no height until it lands) finishes before
  // the first frame paints.
  useEffect(() => {
    if (!start.generation) return;
    const { generation } = start;
    nextTick().then(() => applyStart(generation));
    // applyStart reads the latest state through refs, and only a new open starts one: it's left out of the dependencies.
  }, [start.generation]);

  const onVisibilityChange = (isOpen: boolean) => {
    isLogicallyOpenRef.current = isOpen;
    if (isOpen) {
      const id = latest.current.isArrowKeyNav ? latest.current.initialHighlightId ?? '' : '';
      if (id) beginStart(id);
      else if (startRef.current.id) updateStart({ id: '' });
    }
    visibilityChangeCallback?.(isOpen);
  };

  // The person moved the highlight, by pointer or key: the start row no longer applies, and DtPopover's focus when
  // the enter transition ends is wherever that input left focus in the menu.
  const markInput = () => {
    if (!startRef.current.id) return;
    const content = getPopoverContentEl();
    const active = (content?.getRootNode() as Document | ShadowRoot | undefined)?.activeElement;
    updateStart({
      inputSince: true,
      focusLeft: false,
      focusTarget: active && content?.contains(active) ? active as HTMLElement : null,
    });
  };

  // Focuses the menu container; false when it can't take focus (contentTabindex null).
  const focusMenuContent = () => {
    const content = getPopoverContentEl();
    content?.focus();
    return isFocused(content);
  };

  // A DtListItem disabled row takes the highlight but not focus, which would draw the keyboard focus ring under the
  // pointer. The menu holds focus so Enter can't activate another row.
  const focusHoveredRow = (row: HTMLElement) => {
    if (isDisabledRow(row) && focusMenuContent()) return;
    row.focus();
  };

  // Vue's popover.getCloseButtonElement(), only while the popup is a menu.
  const getMenuCloseButton = () => {
    if (popoverRole !== 'menu') return null;
    return getPopoverContentEl()?.querySelector<HTMLElement>(showCloseButton
      ? ':scope > .d-popover__header > [data-qa="dt-popover-close"]'
      : ':scope > #sr-only-close-button') ?? null;
  };

  const isMenuCloseFocused = () => isFocused(getMenuCloseButton());

  const clearHighlightIndex = () => {
    nav.setHighlightIndex(-1);
  };

  // A DtListItem link row is an `a`, not an `li`. It counts only as one of the menu's navigable rows, so a link row
  // the menu doesn't navigate keeps the `li` lookup and can't take the highlight from the focused row. Checked first,
  // so list content inside a link row can't hide it.
  const getHoveredRow = (target: Element): HTMLElement | null => {
    const linkRow = target.closest<HTMLElement>('a.d-list-item');
    // The highlighted row already passed the check; skip the menu scan while the pointer stays on it.
    if (linkRow?.id && (linkRow.id === nav.highlightId || getListItemNodes().includes(linkRow))) {
      return linkRow;
    }
    return target.closest<HTMLElement>('li');
  };

  const onMouseHighlight = (event: ReactMouseEvent<HTMLUListElement>) => {
    const liElement = getHoveredRow(event.target as Element);

    if (!liElement?.getAttribute('role') || !liElement.id) return;
    if (nav.highlightId !== liElement.id) {
      nav.setHighlightId(liElement.id);
      if (getListItemNodes().includes(liElement)) focusHoveredRow(liElement);
    }
    markInput();
  };

  const updateInitialHighlightIndex = (isPopoverOpen: boolean) => {
    isOpenRef.current = isPopoverOpen;

    if (isPopoverOpen) {
      if (openedWithKeyboard && isArrowKeyNav && !startDecided()) {
        const hasItems = itemsLength() > 0;
        nav.setHighlightIndex(0);
        // DtPopover's default first-element focus skips aria-disabled rows, but a DtListItem disabled row stays
        // reachable: focus it so focus and keyboard position agree. A consumer focus target wins.
        const activeItemEl = hasItems ? getActiveItem(getListItemNodes()[0]?.id) : null;
        const consumerFocus = rest.initialFocusElement !== undefined;
        if (!consumerFocus && activeItemEl && isDisabledRow(activeItemEl)) activeItemEl.focus();
      }
      onOpened?.(true);
    } else {
      clearHighlightIndex();
      setOpenedWithKeyboard(false);
      if (startRef.current.id) resetStart();
      onOpened?.(false);
    }
  };

  const onSpaceKey = (event: KeyboardEvent) => {
    if (!open) {
      setOpenedWithKeyboard(true);
    }
    // The menu holds focus while the pointer rests on a disabled row; keep Space from scrolling it.
    if (isDisabledRow(getActiveItem(nav.highlightId)) && event.target === getPopoverContentEl()) {
      event.preventDefault();
    }
  };

  const onEnterKey = () => {
    if (!open) {
      setOpenedWithKeyboard(true);
    }
  };

  // DtPopover reports keydown from its anchor wrapper and from its content element; the list is in the content.
  const isFromAnchor = (event: KeyboardEvent) => !getPopoverContentEl()?.contains(event.target as Node);

  // The menu takes navigation keys once DtPopover reports it opened. With a start row it takes them from the moment
  // it opens, so a key during the enter transition isn't lost. A key on the trigger is the one that opens the menu
  // (or reopens it while the last close is unfinished, when isOpen is still the last open's): it navigates only once
  // the person has used the menu this open.
  const isMenuActive = (event: KeyboardEvent) => {
    if (!startRef.current.id) return Boolean(isOpenRef.current);
    if (isFromAnchor(event)) return Boolean(isOpenRef.current) && startRef.current.inputSince;
    return Boolean(isOpenRef.current) || isLogicallyOpenRef.current;
  };

  const onUpKeyPress = (event: KeyboardEvent) => {
    if (!isMenuActive(event)) {
      setOpenedWithKeyboard(true);
      return;
    }
    if (isArrowKeyNav) {
      if (isMenuCloseFocused()) nav.onEndKey();
      else nav.onUpKey();
      markInput();
    }
  };

  const onDownKeyPress = (event: KeyboardEvent) => {
    if (!isMenuActive(event)) {
      setOpenedWithKeyboard(true);
      return;
    }
    if (isArrowKeyNav) {
      if (isMenuCloseFocused()) nav.onHomeKey();
      else nav.onDownKey();
      markInput();
    }
  };

  const onHomeKeyPress = (event: KeyboardEvent) => {
    if (!isMenuActive(event) || !isArrowKeyNav) {
      return;
    }
    nav.onHomeKey();
    markInput();
  };

  const onEndKeyPress = (event: KeyboardEvent) => {
    if (!isMenuActive(event) || !isArrowKeyNav) {
      return;
    }
    nav.onEndKey();
    markInput();
  };

  const onKeyPress = (event: KeyboardEvent) => {
    if (!isMenuActive(event) || !isArrowKeyNav || !nav.isValidLetter(event.key)) {
      return;
    }

    event.stopPropagation();
    event.preventDefault();

    nav.onNavigationKey(event.key);
    markInput();
  };

  // Tab moves focus to the footer or Close, or out of a non-modal menu. The browser moves it right after this keydown,
  // so the focus event is what the end of the enter transition has to keep, not a timer that could run after it.
  const onTabKey = (event: KeyboardEvent) => {
    if (!startRef.current.id || !isMenuActive(event)) return;
    markInput();
    const content = getPopoverContentEl();
    if (!content) return;
    const root = content.getRootNode() as Document | ShadowRoot;
    const onFocusIn = (focused: Event) => {
      stop();
      const inside = content.contains(focused.target as Node);
      updateStart({ focusLeft: !inside, focusTarget: inside ? focused.target as HTMLElement : null });
    };
    // No focus event came: focus stayed put or went to the browser's own controls.
    const timer = setTimeout(() => {
      stop();
      const active = root.activeElement;
      if (isLogicallyOpenRef.current && !(active && content.contains(active))) updateStart({ focusLeft: true });
    }, 0);
    function stop () {
      root.removeEventListener('focusin', onFocusIn, true);
      clearTimeout(timer);
    }
    root.addEventListener('focusin', onFocusIn, true);
  };

  // The popover's keydown: from the anchor, and from the open content.
  const handleKeyDown = (event: KeyboardEvent) => {
    const isArrow = ARROW_CODES.includes(event.code);

    if (forwardAnchorArrowKeys && open !== null && !isLogicallyOpenRef.current && isArrow && isFromAnchor(event)) {
      const pending = {};
      pendingArrowOpeningRef.current = pending;
      setOpenedWithKeyboard(true);
      onKeyDown?.(event);
      // Let synchronous acceptance in the handler above commit before discarding ignored modality.
      nextTick().then(() => {
        if (pendingArrowOpeningRef.current === pending && !isLogicallyOpenRef.current) {
          setOpenedWithKeyboard(false);
        }
      });
      return;
    }

    switch (event.code) {
      case 'Up':
      case 'ArrowUp':
        onUpKeyPress(event);
        event.stopPropagation();
        event.preventDefault();
        break;
      case 'Down':
      case 'ArrowDown':
        onDownKeyPress(event);
        event.stopPropagation();
        event.preventDefault();
        break;
      case 'Space':
      case 'Spacebar':
        onSpaceKey(event);
        break;
      case 'Enter':
        onEnterKey();
        break;
      case 'Home':
        onHomeKeyPress(event);
        event.stopPropagation();
        event.preventDefault();
        break;
      case 'End':
        onEndKeyPress(event);
        event.stopPropagation();
        event.preventDefault();
        break;
      case 'Tab':
        onTabKey(event);
        break;
      default:
        onKeyPress(event);
        break;
    }

    onKeyDown?.(event);
  };

  const listClasses = cx(
    'd-dropdown-list',
    DROPDOWN_PADDING_CLASSES[padding],
    listClass,
    { 'd-context-menu-list': openOnContext },
  );

  return (
    <HighlightIdContext.Provider value={nav.highlightIdContext}>
      <DtPopover
        contentWidth={contentWidth}
        open={open}
        forwardAnchorArrowKeys={forwardAnchorArrowKeys}
        visibilityChangeCallback={onVisibilityChange}
        placement={placement}
        initialFocusElement={initialFocusTarget}
        fallbackPlacements={fallbackPlacements}
        padding="none"
        role="menu"
        appendTo={appendTo}
        modal={modal}
        maxHeight={maxHeight}
        maxWidth={maxWidth}
        scrollbar={scrollbar ?? appScrollbarDefault === true}
        openWithArrowKeys={!openOnContext}
        openOnContext={openOnContext}
        {...rest}
        {...startFocus}
        dialogClass={[dialogClass, {
          'd-dropdown__menu--arrow-keys': isArrowKeyNav && (!('role' in rest) || rest.role === 'menu'),
        }]}
        tether={tether}
        transition={transition}
        footerClass={footerClass}
        onOpened={updateInitialHighlightIndex}
        onKeyDown={handleKeyDown}
        anchor={({ attrs }) => renderSlot(anchor, attrs)}
        content={({ close }) => (
          <ul
            id={listId}
            ref={listRef}
            role="none"
            className={listClasses}
            data-qa="dt-dropdown-list-wrapper"
            onMouseLeave={clearHighlightIndex}
            onMouseMoveCapture={onMouseHighlight}
          >
            {renderSlot(list, { close })}
          </ul>
        )}
        footerContent={({ close }) => renderSlot(footer, { close })}
      />
    </HighlightIdContext.Provider>
  );
}
