import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import type { Instance, Placement, Props as TippyProps } from 'tippy.js';
import { cx, type ClassValue } from '../../common/cx';
import { addOwnedClass, removeOwnedClass } from '../../common/owned_classes';
import { disableRootScrolling, enableRootScrolling } from '../../common/utils';
import { useFocusTrap } from '../../common/focustrap';
import { useScrollbarAdapterContext } from '../../common/scrollbar/scrollbar_adapter_key';
import { useModal } from '../../common/modal';
import { useMode, type ModeProps } from '../../common/mode';
import { hasContent, renderSlot, type SlotProp } from '../../common/slots';
import { DtTransition } from '../../common/transition';
import { SrOnlyCloseButton } from '../Button/sr_only_close_button';
import {
  POPOVER_HEADER_FOOTER_PADDING_CLASSES,
  POPOVER_PADDING_CLASSES,
  type PopoverAppendTo,
  type PopoverBoundary,
  type PopoverContentWidth,
  type PopoverDirection,
  type PopoverInitialFocusString,
  type PopoverPadding,
  type PopoverRole,
  type PopoverSticky,
} from './PopoverConstants';
import { PopoverHeaderFooter, type PopoverHeaderFooterHandle } from './PopoverHeaderFooter';
import { usePopoverScrollbar, type PopoverScrollbarValue } from './popover_scrollbar';
import { createTippyPopover, getPopperOptions } from './TippyUtils';

// Apps already told that the scrollbar prop is missing something, so the note appears once per app. React has no app
// object: an app is the outermost element its root renders into (crossing shadow hosts), the closest stand-in.
const scrollbarNotified = new WeakSet<Node>();

function appRootOf (el: Element): Node {
  let node: Node = el;
  for (;;) {
    const parent: Node | null = node.parentNode;
    if (!parent || parent === document || parent === document.documentElement || parent === document.body) return node;
    const host = parent.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? (parent as ShadowRoot).host : undefined;
    node = host ?? parent;
  }
}

// Scroll-driven animations, read where Vue reads them (the browser, once mounted).
const supportsScrollTimeline = () => typeof (globalThis as { ScrollTimeline?: unknown }).ScrollTimeline !== 'undefined';

const OPEN_MODAL_SELECTOR = '.d-modal[aria-hidden="false"], .d-modal--transparent[aria-hidden="false"], ' +
  '.d-modal[open], .d-modal--transparent[open]';

const DEFAULT_OFFSET: [number, number] = [0, 4];
const DEFAULT_FALLBACK_PLACEMENTS: Placement[] = ['auto'];
const ZERO_RECT = { width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0 };

/** What the anchor slot gets to bind on the element that opens the popover. */
export interface DtPopoverAnchorAttrs {
  'aria-expanded': 'true' | 'false';
  'aria-controls': string;
  'aria-haspopup': PopoverRole;
}

export interface DtPopoverAnchorScope {
  attrs: DtPopoverAnchorAttrs;
}

export interface DtPopoverCloseScope {
  /** Closes the popover. */
  close: () => void;
}

type NativeAttributes = Omit<HTMLAttributes<HTMLDivElement>,
  'id' | 'role' | 'children' | 'content' | 'onKeyDown' | 'aria-label' | 'aria-labelledby'>;

export interface DtPopoverProps extends ModeProps, NativeAttributes {
  /** The root element. */
  ref?: Ref<HTMLDivElement>;

  /**
   * Controls whether the popover is shown. When null (default), the popover toggles on click. When set to true or false,
   * the default trigger is disabled and the parent controls visibility, through `onOpenChange`.
   */
  open?: boolean | null;

  /** Whether the popover starts open when `open` isn't set. Clicks on the anchor take it from there. */
  defaultOpen?: boolean;

  /**
   * Optional callback receiving the open boolean on logical visibility changes (the moment `open`, a click, Escape or
   * the close button changes whether the popover is shown, not when its transition ends). Includes an initial `true`
   * when the popover starts open, on the first commit. Not called once the component is unmounting.
   * Removing it while open or closing releases its scroll lock; other open overlays keep theirs.
   * Removal skips the close transition and focus restoration. To close visibly first, remove after onOpened(false).
   */
  visibilityChangeCallback?: (open: boolean) => void;

  /**
   * Forwards anchor ArrowUp/ArrowDown to `onKeyDown` with a boolean `open` prop, without toggling.
   * Default false preserves controlled anchor keyboard behavior.
   */
  forwardAnchorArrowKeys?: boolean;

  /** Opens the popover on right click (context menu). If you set this value to `true`, the default trigger behavior will be disabled. */
  openOnContext?: boolean;

  /** Element type (tag name) of the root element of the component. */
  elementType?: ElementType;

  /** Named transition when the content display is toggled. See DtLazyShow. */
  transition?: string;

  /** ARIA role for the content of the popover. Defaults to "dialog". See https://www.w3.org/TR/wai-aria/#aria-haspopup */
  role?: PopoverRole;

  /**
   * ID of the element that serves as the label for the popover content. Defaults to the "anchor" element; this exists to
   * provide a different ID of the label element if, for example, the anchor slot contains other items that do not serve
   * as a label. You should provide this or ariaLabel, but not both.
   */
  ariaLabelledby?: string | null;

  /** Descriptive label for the popover content. You should provide this or ariaLabelledby, but not both. */
  ariaLabel?: string | null;

  /** Padding size class for the popover content. */
  padding?: PopoverPadding;

  /** Additional class name for the content wrapper element. */
  contentClass?: ClassValue;

  /** Width configuration for the popover content. When its value is 'anchor', the popover content will have the same width as the anchor. */
  contentWidth?: PopoverContentWidth | null;

  /** Whether to apply transition on initial render in the content lazy show component. */
  contentAppear?: boolean | null;

  /** Tabindex value for the content. Passing null, no tabindex attribute will be set. */
  contentTabindex?: number | null;

  /**
   * External anchor id to use in those cases the anchor can't be provided via the slot. For instance, using the
   * combobox's input as the anchor for the popover.
   * @deprecated Use externalAnchorElement instead for Shadow DOM compatibility.
   */
  externalAnchor?: string;

  /**
   * External anchor element reference. Use this instead of externalAnchor when the anchor may be inside a Shadow DOM,
   * as querySelector cannot pierce shadow boundaries.
   */
  externalAnchorElement?: HTMLElement | null;

  /** The id of the popover content. Generated when unset. */
  id?: string;

  /**
   * Displaces the content box from its anchor element by the specified number of pixels.
   * See https://atomiks.github.io/tippyjs/v6/all-props/#offset
   */
  offset?: [number, number];

  /** Closes the popover when clicking the anchor or outside the content box. */
  closeOnClick?: boolean;

  /**
   * Determines modal state. If enabled popover has a modal overlay preventing interaction with elements below it, but it
   * is invisible.
   */
  modal?: boolean;

  /**
   * When true, traps Tab/Shift+Tab focus within the popover dialog. Use this to enable focus trapping independently of
   * modal state — e.g. a non-modal popover whose content still requires keyboard containment. When `modal` is true, the
   * trap is already active; this prop has no additional effect.
   */
  focustrap?: boolean;

  /**
   * If the popover does not fit in the direction described by "placement", it will attempt to change its direction to
   * the "fallbackPlacements". See https://popper.js.org/docs/v2/modifiers/flip/#fallbackplacements
   */
  fallbackPlacements?: Placement[];

  /**
   * The element used to determine overflow boundaries for the popover.
   * See https://popper.js.org/docs/v2/utils/detect-overflow/#boundary
   */
  boundary?: PopoverBoundary | HTMLElement;

  /** The direction the popover displays relative to the anchor. See https://atomiks.github.io/tippyjs/v6/all-props/#placement */
  placement?: PopoverDirection;

  /**
   * If set to false the dialog will display over top of the anchor when there is insufficient space. If set to true it
   * will never move from its position relative to the anchor and will clip instead.
   * See https://popper.js.org/docs/v2/modifiers/prevent-overflow/#tether
   */
  tether?: boolean;

  /**
   * If the popover sticks to the anchor. This is usually not needed, but can be needed if the reference element's
   * position is animating, or to automatically update the popover position in those cases the DOM layout changes the
   * reference element's position. `true` enables it, `reference` only checks the "reference" rect for changes and
   * `popper` only checks the "popper" rect for changes. See https://atomiks.github.io/tippyjs/v6/all-props/#sticky
   */
  sticky?: PopoverSticky;

  /** Determines maximum height for the popover before overflow. Possible units rem|px|em */
  maxHeight?: string;

  /**
   * Shows the Dialtone scrollbar (the v-dt-scrollbar scrollbar) on the content region when it overflows, with no wrapper
   * element. It's created just after the popover first opens and fades in, so opening costs the same as without
   * it, and it stays until the popover unmounts. Needs a `DtScrollbarProvider` around the app and the
   * overlayscrollbars/overlayscrollbars.css stylesheet; without either, or in a browser without scroll-driven
   * animations, the native scrollbar stays. Creating it can move the content's children out and back, so an
   * iframe in the content can reload once, then; removing it moves nothing.
   */
  scrollbar?: boolean;

  /** Determines maximum width for the popover before overflow. Possible units rem|px|%|em */
  maxWidth?: string;

  /** Determines visibility for close button */
  showCloseButton?: boolean;

  /** Additional class name for the anchor wrapper element. */
  anchorClass?: ClassValue;

  /** Additional class name for the header element (d-popover__header). */
  headerWrapperClass?: ClassValue;

  /** Additional class name for the header content wrapper element. */
  headerClass?: ClassValue;

  /** Additional class name for the footer element (d-popover__footer). */
  footerWrapperClass?: ClassValue;

  /** Additional class name for the footer content wrapper element. */
  footerClass?: ClassValue;

  /** Additional class name for the dialog element. */
  dialogClass?: ClassValue;

  /**
   * The element that is focused when the popover is opened. This can be an HTMLElement within the popover, a string
   * starting with '#' which will find the element by ID. 'first' which will automatically focus the first element, or
   * 'dialog' which will focus the dialog window itself. If the dialog is modal this prop cannot be 'none'.
   */
  initialFocusElement?: PopoverInitialFocusString | `#${string}` | HTMLElement;

  /** If the popover should open pressing up or down arrow key on the anchor element. This can be set when not passing open prop. */
  openWithArrowKeys?: boolean;

  /**
   * Sets the element to which the popover is going to append to. 'body' will append to the nearest ancestor
   * `<dialog>` element when inside one (keeping the popover in the browser's top layer), or to the nearest body
   * otherwise. To always append to body regardless of dialog context, pass document.body as an HTMLElement. 'root' will
   * try append to the iFrame's parent body if it is contained in an iFrame and has permissions to access it, else, it'd
   * default to 'parent'.
   */
  appendTo?: PopoverAppendTo | HTMLElement;

  /** Anchor element that activates the popover. Usually a button: bind `attrs` on it. */
  anchor?: SlotProp<DtPopoverAnchorScope>;

  /** The content that is displayed in the popover when it is open. */
  content?: SlotProp<DtPopoverCloseScope>;

  /** Popover header content. */
  headerContent?: SlotProp<DtPopoverCloseScope>;

  /** Footer content. */
  footerContent?: SlotProp<DtPopoverCloseScope>;

  /**
   * Keydown on the content (every key), and Enter, Space, ArrowUp and ArrowDown on the anchor. The native event, as in
   * Vue: the content isn't rendered by React.
   */
  onKeyDown?: (event: KeyboardEvent) => void;

  /** Called alongside onOpened while `open` is set (controlled), with the same value: Vue's update:open. */
  onOpenChange?: (open: boolean) => void;

  /**
   * Called when the popover is shown (with the content element) or hidden, once its transition and the initial focus
   * work have finished.
   */
  onOpened?: (opened: boolean, contentElement?: HTMLElement) => void;

  /** Called when the mouse enters the anchor wrapper. (Vue's names for these four are swapped.) */
  onMouseenterPopover?: () => void;

  /** Called when the mouse leaves the anchor wrapper. */
  onMouseleavePopover?: () => void;

  /** Called when the mouse enters the content. */
  onMouseenterPopoverAnchor?: () => void;

  /** Called when the mouse leaves the content. */
  onMouseleavePopoverAnchor?: () => void;
}

/** Vue's `$nextTick`: resolves once the render React has queued has been committed to the DOM. */
const nextTick = () => Promise.resolve();

function isOutOfViewPort (element: Element) {
  const bounding = element.getBoundingClientRect();
  return {
    top: bounding.top < 0,
    bottom: bounding.bottom > (window.innerHeight || document.documentElement.clientHeight),
  };
}

/** What preventScrolling() locked: a root (and the dialog it released with) or a parent popover's box. */
interface ScrollLock {
  rootElement?: Element;
  dialog?: HTMLDialogElement | null;
  parentPopoverBox?: Element;
}

/** The shadow host an element lives in, or undefined in a document (the root scrolling helpers' default). */
const shadowHostOf = (el: Element): Element | undefined => (el.getRootNode() as Partial<ShadowRoot>).host;

const isParentNode = (node: Node): node is Node & ParentNode => 'querySelector' in node;

const toKebab = (name: string) => name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);

interface PopoverDialogProps {
  element: HTMLElement;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLElement>;
  attributes: Record<string, string | undefined>;
  children: ReactNode;
}

/**
 * The content element (Vue's DtLazyShow root, `.d-popover__dialog`). tippy moves it into its popper, so React can't own
 * it: DtPopover creates it once, this keeps its attributes, class and style in sync the way React would for a host
 * element (DtTransition merges its classes into `className`, and sets `display` as v-show does), and portals the content
 * into it.
 */
function PopoverDialog ({ element, className, style, ref, attributes, children }: PopoverDialogProps) {
  const appliedStyle = useRef<CSSProperties>({});
  const appliedAttributes = useRef<Record<string, string | undefined>>({});

  useImperativeHandle(ref, () => element, [element]);

  useLayoutEffect(() => {
    if (className) element.setAttribute('class', className);
    else element.removeAttribute('class');
  }, [element, className]);

  const styleKey = JSON.stringify(style ?? {});
  useLayoutEffect(() => {
    const previous = appliedStyle.current;
    const next = (style ?? {}) as Record<string, string | number | undefined>;
    Object.keys(previous).forEach((key) => {
      if (!(key in next)) element.style.removeProperty(toKebab(key));
    });
    Object.entries(next).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') element.style.removeProperty(toKebab(key));
      else element.style.setProperty(toKebab(key), String(value));
    });
    appliedStyle.current = { ...next };
    // `style` is compared by value, through styleKey.
  }, [element, styleKey]);

  const attributesKey = JSON.stringify(attributes);
  useLayoutEffect(() => {
    const previous = appliedAttributes.current;
    Object.keys(previous).forEach((name) => {
      if (attributes[name] === undefined) element.removeAttribute(name);
    });
    Object.entries(attributes).forEach(([name, value]) => {
      if (value === undefined) element.removeAttribute(name);
      else element.setAttribute(name, value);
    });
    appliedAttributes.current = { ...attributes };
    // `attributes` is compared by value, through attributesKey.
  }, [element, attributesKey]);

  return createPortal(children, element);
}

/**
 * A Popover displays a content overlay when its anchor element is activated.
 * @see https://dialtone.dialpad.com/components/popover.html
 */
export function DtPopover ({
  ref,
  open = null,
  defaultOpen = false,
  visibilityChangeCallback,
  forwardAnchorArrowKeys = false,
  openOnContext = false,
  elementType: ElementTag = 'div',
  transition = 'fade',
  role = 'dialog',
  ariaLabelledby = null,
  ariaLabel = null,
  padding = 'large',
  contentClass,
  contentWidth = '',
  contentAppear = null,
  contentTabindex = -1,
  externalAnchor = '',
  externalAnchorElement = null,
  id,
  offset = DEFAULT_OFFSET,
  closeOnClick = true,
  modal = true,
  focustrap = false,
  fallbackPlacements = DEFAULT_FALLBACK_PLACEMENTS,
  boundary = 'clippingParents',
  placement = 'bottom-end',
  tether = true,
  sticky = false,
  maxHeight = '',
  scrollbar = false,
  maxWidth = '',
  showCloseButton = false,
  anchorClass,
  headerWrapperClass,
  headerClass,
  footerWrapperClass,
  footerClass,
  dialogClass,
  initialFocusElement = 'first',
  openWithArrowKeys = false,
  appendTo = 'body',
  contentMode = null,
  anchor,
  content,
  headerContent,
  footerContent,
  onKeyDown,
  onOpenChange,
  onOpened,
  onMouseenterPopover,
  onMouseleavePopover,
  onMouseenterPopoverAnchor,
  onMouseleavePopoverAnchor,
  ...rest
}: DtPopoverProps) {
  const generatedId = useId();
  const popoverId = id ?? generatedId;
  const anchorLabelId = `DtPopover__anchor${useId()}`;
  const dataQa = (rest as Record<string, unknown>)['data-qa'] as string | undefined;

  const rootRef = useRef<HTMLDivElement>(null);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const anchorWrapperRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  // The content region, kept in state too so the scrollbar hook follows it as it renders and unrenders.
  const [contentEl, setContentEl] = useState<HTMLDivElement | null>(null);
  const setContent = useCallback((node: HTMLDivElement | null) => {
    contentRef.current = node;
    setContentEl(node);
  }, []);
  const scrollbarAdapter = useScrollbarAdapterContext();
  // Set after mount, so the server render and hydration agree.
  const [scrollbarSupported, setScrollbarSupported] = useState(false);
  const [scrollbarCreated, setScrollbarCreated] = useState(false);
  // From the end of the enter transition until the leave transition starts.
  const [scrollbarEntered, setScrollbarEntered] = useState(false);
  // The stylesheet was missing when the scrollbar looked for it. Cleared when the content has hidden (a close and
  // reopen in one task doesn't hide it), so the next open looks again; until then the native scrollbar shows.
  const [scrollbarStylesheetMissing, setScrollbarStylesheetMissing] = useState(false);
  const headerRef = useRef<PopoverHeaderFooterHandle>(null);
  // Vue's anchorEl: null until resolved, undefined when the wrapper has no element.
  const anchorElRef = useRef<Element | null | undefined>(null);
  const tipRef = useRef<Instance | null>(null);
  const isUnmountingRef = useRef(false);
  // Vue's `_scrollLock`: what preventScrolling() locked, so enableScrolling() releases that, not a fresh lookup.
  const scrollLockRef = useRef<ScrollLock | null>(null);
  // Vue passes the component instance as the owner of its scroll locks.
  const [scrollLockOwner] = useState(() => ({}));
  // Whether the last teardown released a lock, for a reconnect (<Activity> shown again) to take it back.
  const lockHeldOnTeardown = useRef(false);
  const onContainingDialogClose = useRef(() => {
    // The browser queues close events, so the dialog may have reopened before this one arrives.
    if (scrollLockRef.current?.dialog?.open) return;
    latest.current.enableScrolling();
  });
  // Anchors that had no aria-expanded until tippy added one. tippy only manages the attribute on an anchor that had none
  // when the instance was created, so an unmount removes it again: a remount (StrictMode's included) then starts as the
  // first mount did.
  const [tippyAriaExpanded] = useState(() => new WeakSet<Element>());

  useImperativeHandle(ref, () => rootRef.current as HTMLDivElement, []);

  // tippy moves the content element into its popper, so it's created here, once, outside React's tree.
  const [dialogEl] = useState(() => (typeof document === 'undefined' ? null : document.createElement('div')));

  // Vue's isOpen. `open` is synced into it whenever it changes (Vue's immediate watcher), but closing from inside (Escape,
  // a click outside, the close button) changes it too, controlled or not, and reports through onOpenChange.
  const [isOpen, setIsOpen] = useState<boolean>(open ?? defaultOpen);
  const [toAppear, setToAppear] = useState(open === true || (open === null && defaultOpen));
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open !== null) setIsOpen(open);
    if (open === true) setToAppear(true);
  }
  // Not immediate in Vue: only a change applies.
  const [prevContentAppear, setPrevContentAppear] = useState(contentAppear);
  if (contentAppear !== prevContentAppear) {
    setPrevContentAppear(contentAppear);
    if (contentAppear !== null) setToAppear(contentAppear);
  }
  // Only true once the leave transition (and any focus restoration in onLeaveTransitionComplete) has finished, so
  // aria-hidden is never applied while the dialog still holds focus or is still visible. It's cleared when isOpen turns
  // true, an initial `open` included.
  const [isDialogAriaHidden, setIsDialogAriaHidden] = useState(!isOpen);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) setIsDialogAriaHidden(false);
  }
  // DtLazyShow's latch: the content renders from the first time the popover is shown.
  const [initialized, setInitialized] = useState(isOpen);
  if (isOpen && !initialized) setInitialized(true);

  const [isOutsideViewport, setIsOutsideViewport] = useState(false);
  // Resolved in initTippyInstance(), the same moment the content's own target is resolved, so the scrim can't drift
  // from the content if appendTo changes while open. 'body' until then, as Vue's Teleport target.
  const [scrimTarget, setScrimTarget] = useState<'body' | Element>('body');
  const [contextPoint, setContextPoint] = useState<{ x: number; y: number } | null>(null);

  const modeAttrs = useMode(contentMode, () => anchorWrapperRef.current);
  const { getFirstFocusableElement } = useModal();

  useFocusTrap(dialogEl, {
    active: (modal || focustrap) && isOpen,
    initialFocus: false,
    restoreFocus: !modal && focustrap,
  });

  const calculatedMaxHeight = isOutsideViewport && modal ? 'calc(100vh - var(--dt-spacing-50))' : maxHeight;

  // aria-labelledby should be set only if aria-labelledby is passed as a prop, or if there is no aria-label and the
  // labelledby should point to the anchor.
  const labelledBy: string | undefined = ariaLabelledby || (!ariaLabel && anchorLabelId) || undefined;
  // The anchor's id is `!ariaLabelledby && labelledBy` in Vue, which renders `false` as the string "false".
  const anchorId = ariaLabelledby ? 'false' : labelledBy;

  const closePopover = useCallback(() => setIsOpen(false), []);

  // Vue's visibilityGeneration, and the isOpen its sync watcher last saw: every logical visibility change starts a new
  // generation, and the async focus and transition work below stops once its generation is no longer the current one.
  // Vue's watcher runs the moment isOpen changes; here it's the layout effect of the commit that shows the change.
  const visibility = useRef({ generation: 0, isOpen: false });
  const notifyVisibilityChange = useEffectEvent((nextIsOpen: boolean) => {
    if (!isUnmountingRef.current) visibilityChangeCallback?.(nextIsOpen);
  });
  useLayoutEffect(() => {
    if (visibility.current.isOpen === isOpen) return;
    visibility.current = { generation: visibility.current.generation + 1, isOpen };
    notifyVisibilityChange(isOpen);
  }, [isOpen]);

  const isCurrentVisibility = (generation: number, expectedIsOpen: boolean) => !isUnmountingRef.current &&
    visibility.current.generation === generation && visibility.current.isOpen === expectedIsOpen;

  // The scrollbar prop is on, the app provided the scrollbar adapter and the browser has scroll-driven animations.
  // While it is, the content carries `data-overlayscrollbars-initialize`: OverlayScrollbars 2.10's stylesheet hides
  // the native scrollbar on it, so no classic gutter disappears when the Dialtone bar is created. Dropped while the
  // stylesheet is missing, so one that arrives later can't hide the native scrollbar with no Dialtone bar to
  // replace it. Pinned by the initialize-attribute tests in Popover.test.tsx and the Chromium classic-gutter check.
  const scrollbarActive = scrollbar && scrollbarSupported && Boolean(scrollbarAdapter) && !scrollbarStylesheetMissing;

  // Names every way it may have been turned on, including a component's menu that has it on by default, which the
  // reader never asked for. Generic on purpose: a list of those components here would go stale.
  const notifyScrollbar = (missing: string) => {
    const app = rootRef.current ? appRootOf(rootRef.current) : null;
    if (!app || scrollbarNotified.has(app)) return;
    scrollbarNotified.add(app);
    console.info('[Dialtone] The scrollbar on DtDropdown or DtPopover (their `scrollbar` prop, the ' +
      'DropdownScrollbarDefaultContext app default, or a component menu that has it on by default) needs ' +
      `${missing}. Keeping the native scrollbar. Provide DropdownScrollbarDefaultContext as false to turn the ` +
      'default off.');
  };

  // Null unless the prop is on in a browser with scroll-driven animations; without the adapter, the hook only says
  // what's missing.
  const scrollbarBinding: PopoverScrollbarValue | null = scrollbar && scrollbarSupported
    ? {
      entered: scrollbarEntered,
      stylesheetMissing: scrollbarStylesheetMissing,
      // Read live: observers can run after a close and before React has rendered it.
      isOpen: () => visibility.current.isOpen,
      create: scrollbarAdapter?.create,
      hasStylesheet: scrollbarAdapter?.hasStylesheet,
      onCreated: setScrollbarCreated,
      onStylesheetMissing: () => setScrollbarStylesheetMissing(true),
      info: notifyScrollbar,
    }
    : null;
  usePopoverScrollbar(contentEl, scrollbarBinding);

  // Vue's mounted: a browser without scroll-driven animations keeps the native scrollbar, and nothing is said about
  // the setup.
  useLayoutEffect(() => {
    setScrollbarSupported(supportsScrollTimeline());
  }, []);

  function calculateAnchorZindex (): number {
    // if a modal is currently active render at modal-element z-index, otherwise at popover z-index
    const root = rootRef.current?.getRootNode();
    if ((root && isParentNode(root) && root.querySelector(OPEN_MODAL_SELECTOR)) ||
      // Special case because we don't have any dialtone drawer component yet. Render at 650 when anchor of popover is
      // within a drawer.
      anchorElRef.current?.closest('.d-zi-drawer')) {
      return 650;
    }
    return 300;
  }

  function popperOptions () {
    return getPopperOptions({
      fallbackPlacements,
      tether,
      hasHideModifierEnabled: true,
      boundary,
    });
  }

  // window listeners, the same functions every time, as Vue's methods are.
  function addEventListeners () {
    window.addEventListener('dt-popover-close', closePopover);
    // align popover content width when contentWidth is 'anchor'
    if (contentWidth === 'anchor') window.addEventListener('resize', closePopover);
  }

  function removeEventListeners () {
    window.removeEventListener('dt-popover-close', closePopover);
    if (contentWidth === 'anchor') window.removeEventListener('resize', closePopover);
  }

  function resolveParentScrimTarget (): Element {
    return anchorElRef.current?.parentElement ?? document.body;
  }

  function resolveRootScrimTarget (): Element {
    try {
      return window.parent.document.body;
    } catch {
      // Matches the content's own fallback: when the parent frame is cross-origin, initTippyInstance falls back to
      // Tippy's 'parent' sentinel (the anchor's own parentElement) rather than document.body.
      return resolveParentScrimTarget();
    }
  }

  function resolveBodyScrimTarget (): Element {
    const anchorEl = anchorElRef.current;
    const root = anchorEl?.getRootNode();
    const rootBody = root && isParentNode(root) ? root.querySelector('body') : null;
    return anchorEl?.closest('dialog') ?? rootBody ?? document.body;
  }

  // The scrim must land in the same top-layer context as the popover's own content (the nearest ancestor <dialog> when
  // nested in one). Otherwise, inside a native <dialog>-based DtModal, a plain document.body scrim can't block clicks on
  // the rest of the dialog, since top-layer content always paints above it regardless of z-index.
  function resolveScrimTarget (): Element {
    if (appendTo instanceof HTMLElement) return appendTo;
    switch (appendTo) {
      case 'parent':
        return resolveParentScrimTarget();
      case 'root':
        return resolveRootScrimTarget();
      default:
        return resolveBodyScrimTarget();
    }
  }

  // Returns the anchor ClientRect object relative to the window. Popper can call it for the lifetime of the tippy
  // instance, including after the anchor has gone, so it falls back to a zero rect.
  // See https://atomiks.github.io/tippyjs/v6/all-props/#getreferenceclientrect
  const getReferenceClientRect = useEffectEvent((error: boolean): DOMRect => {
    const anchorEl = anchorElRef.current;
    const anchorReferenceRect = anchorEl?.getBoundingClientRect() ?? (ZERO_RECT as DOMRect);

    if (appendTo !== 'root' || error) return anchorReferenceRect;

    const anchorParentWindow = anchorEl?.ownerDocument?.defaultView;
    const anchorIframe = anchorParentWindow?.frameElement;

    if (!anchorIframe) return anchorReferenceRect;

    const iframeReferenceRect = anchorIframe.getBoundingClientRect();

    return {
      width: anchorReferenceRect?.width,
      height: anchorReferenceRect?.height,
      top: iframeReferenceRect?.top + anchorReferenceRect?.top,
      left: iframeReferenceRect?.left + anchorReferenceRect?.left,
      right: iframeReferenceRect?.right + anchorReferenceRect?.right,
      bottom: iframeReferenceRect?.bottom + anchorReferenceRect?.bottom,
    } as DOMRect;
  });

  // A tooltip anchored in this content is appended elsewhere (body), so tippy reports a press on
  // its bubble as outside this popover. The bubble belongs to the content: do not close.
  const isPressOnContentTooltip = (event?: Event) => {
    const tooltipRoot = (event?.target as Element | null | undefined)?.closest?.('[data-tippy-root]') as
      (HTMLElement & { _tippy?: Instance }) | null | undefined;
    return !!dialogEl?.contains(tooltipRoot?._tippy?.reference ?? null);
  };

  const onClickOutside = useEffectEvent((event?: Event) => {
    if (!closeOnClick) return;
    if (isPressOnContentTooltip(event)) return;
    // If a popover is opened inside of this one, do not hide on click out
    const innerModals = dialogEl?.querySelector('.d-popover__anchor--opened');
    if (!innerModals) closePopover();
  });

  const onShow = useEffectEvent(async () => {
    if (contentWidth === 'anchor') {
      await nextTick();
      if (isUnmountingRef.current) return;
      if (dialogEl) dialogEl.style.width = `${anchorElRef.current?.clientWidth}px`;
    }
    if (contentWidth === null && dialogEl) dialogEl.style.width = 'auto';
    addEventListeners();
  });

  const initTippyInstance = useEffectEvent((): Instance | null => {
    const anchorEl = anchorElRef.current;
    if (!anchorEl || !dialogEl) return null;
    setScrimTarget(resolveScrimTarget());

    let internalAppendTo: TippyProps['appendTo'] | undefined;
    let iFrameError = false;

    if (appendTo === 'body') {
      // When inside a native <dialog> (e.g. DtModal in Dialtone Next), append to the dialog so the popover stays in the
      // browser's top layer. Otherwise the anchor's own body. A detached anchor or a shadow root has none, and tippy
      // then throws on `parentNode.contains(popper)`, so fall back to document.body.
      const root = anchorEl.getRootNode();
      const rootBody = (isParentNode(root) && root.querySelector('body')) || document.body;
      internalAppendTo = anchorEl.closest('dialog') ?? rootBody;
    } else if (appendTo === 'root') {
      // Try to attach the popover to root document, fallback to parent is fail
      try {
        internalAppendTo = window.parent.document.body;
      } catch (err) {
        console.error('Could not attach the popover to iframe parent window: ', err);
        internalAppendTo = 'parent';
        iFrameError = true;
      }
    } else {
      internalAppendTo = appendTo;
    }

    tipRef.current?.destroy();

    if (!anchorEl.hasAttribute('aria-expanded')) tippyAriaExpanded.add(anchorEl);
    tipRef.current = createTippyPopover(anchorEl, {
      popperOptions: popperOptions(),
      contentElement: dialogEl,
      placement,
      offset,
      sticky,
      appendTo: internalAppendTo,
      interactive: true,
      trigger: 'manual',
      getReferenceClientRect: () => getReferenceClientRect(iFrameError),
      // We have to manage hideOnClick functionality manually to handle popover within popover situations.
      hideOnClick: false,
      zIndex: modal ? 650 : calculateAnchorZindex(),
      onClickOutside: (_instance, event) => onClickOutside(event),
      onShow: () => { onShow(); },
      onMount: () => { latest.current.associateContainingDialog(); },
    });
    return tipRef.current;
  });

  const updateAnchorEl = useEffectEvent(() => {
    const wrapper = anchorWrapperRef.current;
    if (!wrapper) return;
    const root = wrapper.getRootNode();
    const externalAnchorEl = externalAnchorElement ||
      (externalAnchor && isParentNode(root) ? root.querySelector(`#${externalAnchor}`) : null);
    const anchorEl = externalAnchorEl ?? wrapper.children[0];
    if (anchorEl === anchorElRef.current) return;
    anchorElRef.current = anchorEl;

    tipRef.current?.destroy();
    tipRef.current = null;

    if (!anchorEl) {
      // Any held lock stays recorded and is released on close or unmount.
      console.warn('No anchor found for popover');
      return;
    }

    if (isOpen) initTippyInstance()?.show();
    // A held lock belongs to the previous anchor's context; while open, move it to the new anchor's.
    if (scrollLockRef.current) {
      enableScrolling();
      if (isOpen) preventScrolling();
    }
  });

  // Vue checks [modal, initialFocusElement] on creation and whenever either changes: once each, StrictMode or not.
  const validated = useRef<[boolean, unknown] | null>(null);
  useEffect(() => {
    const last = validated.current;
    if (last && last[0] === modal && last[1] === initialFocusElement) return;
    validated.current = [modal, initialFocusElement];
    if (modal && initialFocusElement === 'none') {
      console.error('If the popover is modal you must set the ' +
        'initialFocusElement prop. Possible values: "dialog", "first", HTMLElement');
    }
  }, [modal, initialFocusElement]);

  // The content element starts in the root element, where Vue renders it, until tippy moves it into its popper.
  useLayoutEffect(() => {
    if (!container || !dialogEl) return;
    if (!dialogEl.parentElement?.classList.contains('tippy-box')) container.appendChild(dialogEl);
  }, [container, dialogEl]);

  // A dialog (such as DtModal) that contains the popper hides it on close, so the lock is released with the dialog.
  // A popper appended outside the dialog stays visible, so it keeps its lock and no dialog is associated.
  function containingDialogOfPopper (anchorEl: Element | null | undefined) {
    const anchorDialog = anchorEl?.closest('dialog');
    return anchorDialog?.contains(tipRef.current?.popper ?? null) ? anchorDialog : null;
  }

  // An effect event, so it reads the render being committed (`modal` included), not the previous one `latest` holds
  // while layout effects run. A containing dialog that closed while hidden has already released the lock, but only
  // when the popper is inside that dialog.
  const retakeScrollLock = useEffectEvent(() => {
    if (!visibility.current.isOpen) return;
    const anchorDialog = anchorElRef.current?.closest('dialog');
    if (anchorDialog && !anchorDialog.open && containingDialogOfPopper(anchorElRef.current)) return;
    preventScrolling();
  });

  // Vue's mounted and beforeUnmount.
  useLayoutEffect(() => {
    const wrapper = anchorWrapperRef.current;
    if (!wrapper || !dialogEl) return undefined;
    isUnmountingRef.current = false;
    dialogEl.style.removeProperty('transition');

    updateAnchorEl();
    // A hidden <Activity> runs the cleanup below and later this setup again, with the popover still open: the lock the
    // cleanup released is taken again, as nothing else (the transition's end included) will.
    if (lockHeldOnTeardown.current) {
      lockHeldOnTeardown.current = false;
      retakeScrollLock();
    }

    const mutationObserver = new MutationObserver(() => updateAnchorEl());
    mutationObserver.observe(wrapper, { childList: true });

    // rootMargin here must be greater than the margin of the height we are setting in calculatedMaxHeight, which
    // currently is var(--dt-spacing-50) (4px). If not the intersectionObserver will continually trigger in an infinite
    // loop.
    const intersectionObserver = new IntersectionObserver((entries) => {
      const dialog = entries?.[0]?.target;
      if (!dialog) return;
      const isOut = isOutOfViewPort(dialog);
      setIsOutsideViewport(isOut.bottom || isOut.top);
    });
    intersectionObserver.observe(dialogEl);

    return () => {
      isUnmountingRef.current = true;
      // Release synchronously: the leave transition that normally releases the lock will not run.
      lockHeldOnTeardown.current = scrollLockRef.current !== null;
      latest.current.enableScrolling();
      // Cancel any in-progress CSS transitions so transitionend cannot fire after this component is torn down.
      dialogEl.style.transition = 'none';
      tipRef.current?.destroy();
      intersectionObserver.disconnect();
      mutationObserver.disconnect();
      const anchorEl = anchorElRef.current;
      if (anchorEl && tippyAriaExpanded.delete(anchorEl)) anchorEl.removeAttribute('aria-expanded');
      anchorElRef.current = null;
      tipRef.current = null;
      window.removeEventListener('dt-popover-close', closePopover);
      window.removeEventListener('resize', closePopover);
    };
  }, [dialogEl, closePopover, tippyAriaExpanded]);

  // Vue's watchers, which don't run on mount: each compares against what it last saw.
  const appliedModal = useRef(modal);
  const syncScrollLockToModal = useEffectEvent(() => {
    if (!modal) enableScrolling();
    else if (isOpen) preventScrolling();
  });
  useLayoutEffect(() => {
    if (appliedModal.current === modal) return;
    appliedModal.current = modal;
    tipRef.current?.setProps({ zIndex: modal ? 650 : calculateAnchorZindex() });
    syncScrollLockToModal();
    // calculateAnchorZindex reads the DOM, not props; the scroll lock reads the latest render through an effect event.
  }, [modal]);

  // Deep watchers: arrays mutated in place still reach tippy on the next render.
  const offsetKey = JSON.stringify(offset);
  const appliedOffset = useRef(offsetKey);
  useLayoutEffect(() => {
    if (appliedOffset.current === offsetKey) return;
    appliedOffset.current = offsetKey;
    tipRef.current?.setProps({ offset });
    // offset is compared by value, through offsetKey.
  }, [offsetKey]);

  const appliedSticky = useRef(sticky);
  useLayoutEffect(() => {
    if (appliedSticky.current === sticky) return;
    appliedSticky.current = sticky;
    tipRef.current?.setProps({ sticky });
  }, [sticky]);

  const fallbackPlacementsKey = JSON.stringify(fallbackPlacements);
  const appliedFallbackPlacements = useRef(fallbackPlacementsKey);
  const appliedTether = useRef(tether);
  const appliedBoundary = useRef(boundary);
  const setPopperOptions = useEffectEvent(() => tipRef.current?.setProps({ popperOptions: popperOptions() }));
  useLayoutEffect(() => {
    if (appliedFallbackPlacements.current === fallbackPlacementsKey) return;
    appliedFallbackPlacements.current = fallbackPlacementsKey;
    setPopperOptions();
  }, [fallbackPlacementsKey]);
  useLayoutEffect(() => {
    if (appliedTether.current === tether) return;
    appliedTether.current = tether;
    setPopperOptions();
  }, [tether]);
  useLayoutEffect(() => {
    if (appliedBoundary.current === boundary) return;
    appliedBoundary.current = boundary;
    setPopperOptions();
  }, [boundary]);

  const appliedExternalAnchorElement = useRef(externalAnchorElement);
  useLayoutEffect(() => {
    if (appliedExternalAnchorElement.current === externalAnchorElement) return;
    appliedExternalAnchorElement.current = externalAnchorElement;
    updateAnchorEl();
  }, [externalAnchorElement]);

  const appliedPlacement = useRef(placement);
  useLayoutEffect(() => {
    if (appliedPlacement.current === placement) return;
    appliedPlacement.current = placement;
    tipRef.current?.setProps({ placement });
  }, [placement]);

  // Vue's isOpen watcher.
  const appliedIsOpen = useRef(isOpen);
  const showTip = useEffectEvent(() => {
    // Guard against isOpen turning true before an anchor element has been resolved: creating a tippy instance with no
    // anchor leaves a stale getReferenceClientRect wired up.
    if (!anchorElRef.current) return;
    initTippyInstance()?.show();
  });
  const hideTip = useEffectEvent(() => {
    removeEventListeners();
    tipRef.current?.hide();
  });
  useLayoutEffect(() => {
    if (appliedIsOpen.current === isOpen) return;
    appliedIsOpen.current = isOpen;
    if (isOpen) showTip();
    else hideTip();
  }, [isOpen]);

  // A right click opens the popover at the pointer, once tippy has shown it.
  useLayoutEffect(() => {
    if (!contextPoint) return;
    const { x, y } = contextPoint;
    tipRef.current?.setProps({
      placement: 'right-start',
      getReferenceClientRect: () => ({ width: 0, height: 0, top: y, bottom: y, left: x, right: x }) as DOMRect,
    });
  }, [contextPoint]);

  // Native listeners: React doesn't render the content element. Vue's v-on and @mouseenter/@mouseleave on DtLazyShow.
  const onDialogKeydown = useEffectEvent((event: KeyboardEvent) => {
    // Tab focus trapping (when modal or focustrap) is handled by useFocusTrap on the content.
    if (event.key === 'Escape') closePopover();
    onKeyDown?.(event);
  });
  const onDialogMouseEnter = useEffectEvent(() => onMouseenterPopoverAnchor?.());
  const onDialogMouseLeave = useEffectEvent(() => onMouseleavePopoverAnchor?.());
  useEffect(() => {
    if (!dialogEl) return undefined;
    const keydown = (event: KeyboardEvent) => onDialogKeydown(event);
    const mouseenter = () => onDialogMouseEnter();
    const mouseleave = () => onDialogMouseLeave();
    dialogEl.addEventListener('keydown', keydown);
    dialogEl.addEventListener('mouseenter', mouseenter);
    dialogEl.addEventListener('mouseleave', mouseleave);
    return () => {
      dialogEl.removeEventListener('keydown', keydown);
      dialogEl.removeEventListener('mouseenter', mouseenter);
      dialogEl.removeEventListener('mouseleave', mouseleave);
    };
  }, [dialogEl]);

  // The lock can be taken before the popper mounts (open and modal turning true together), when no containing dialog
  // could be associated yet. tippy calls this when it mounts the popper, so a dialog that closes before the enter
  // transition ends still releases the lock.
  function associateContainingDialog () {
    const held = scrollLockRef.current;
    if (!held || held.parentPopoverBox || held.dialog) return;
    const dialog = containingDialogOfPopper(anchorElRef.current);
    if (!dialog) return;
    // The dialog closed before the popper mounted: its close event has already fired, so release the lock now.
    if (!dialog.open) {
      latest.current.enableScrolling();
      return;
    }
    dialog.addEventListener('close', onContainingDialogClose.current);
    held.dialog = dialog;
  }

  // Prevents scrolling outside of the currently opened modal popover by:
  //   - when anchor is not within another popover: setting the body to overflow: hidden
  //   - when anchor is within another popover: set the popover dialog container to its non-modal z-index since it is no
  //     longer the active modal. This puts it underneath the overlay and prevents scrolling.
  function preventScrolling () {
    if (!modal || scrollLockRef.current) return;
    const anchorEl = anchorElRef.current;
    const element = anchorEl?.closest('body, .tippy-box');
    if (!anchorEl || !element) return;
    if (element.tagName?.toLowerCase() === 'body') {
      const rootElement = shadowHostOf(anchorEl);
      const dialog = containingDialogOfPopper(anchorEl);
      dialog?.addEventListener('close', onContainingDialogClose.current);
      disableRootScrolling(rootElement, scrollLockOwner);
      scrollLockRef.current = { rootElement, dialog };
      tipRef.current?.setProps({ offset });
    } else {
      addOwnedClass(element, 'd-zi-popover', scrollLockOwner);
      scrollLockRef.current = { parentPopoverBox: element };
    }
  }

  // Releases the lock recorded by preventScrolling(). It does not look the target up again from the current anchor,
  // which may since have been detached, replaced or cleared.
  function enableScrolling () {
    const lock = scrollLockRef.current;
    if (!lock) return;
    scrollLockRef.current = null;
    if (lock.parentPopoverBox) {
      removeOwnedClass(lock.parentPopoverBox, scrollLockOwner);
      return;
    }
    lock.dialog?.removeEventListener('close', onContainingDialogClose.current);
    enableRootScrolling(lock.rootElement, scrollLockOwner);
    // Skip repositioning a tip that the unmount is about to destroy.
    if (!isUnmountingRef.current) tipRef.current?.setProps({ offset });
  }

  async function focusFirstElementIfNeeded (domEl: HTMLElement | null, generation: number) {
    const firstFocusable = await getFirstFocusableElement(domEl);
    if (!isCurrentVisibility(generation, true)) return;
    if (firstFocusable) {
      firstFocusable.focus({ preventScroll: true });
    } else if (showCloseButton) {
      headerRef.current?.focusCloseButton();
    } else {
      // if there are no focusable elements at all focus the dialog itself
      dialogEl?.focus();
    }
  }

  function focusInitialElementById (selector: string) {
    const result = dialogEl?.querySelector<HTMLElement>(selector);
    if (result) {
      result.focus();
    } else {
      console.warn('Could not find the element specified in dt-popover prop "initialFocusElement". ' +
        'Defaulting to focusing the dialog.');
      dialogEl?.focus();
    }
  }

  async function focusInitialElement (generation: number) {
    if (initialFocusElement === 'dialog') {
      dialogEl?.focus();
    }
    if (typeof initialFocusElement === 'string' && initialFocusElement.startsWith('#')) {
      // find by ID
      focusInitialElementById(initialFocusElement);
    }
    if (initialFocusElement === 'first') {
      await focusFirstElementIfNeeded(contentRef.current, generation);
    }
    // A focus listener or the wait above can have closed the popover: the element is for the opening that asked.
    if (!isCurrentVisibility(generation, true)) return;
    if (initialFocusElement instanceof HTMLElement) {
      initialFocusElement.focus();
    }
  }

  // What follows an await reads the props of the latest render, as Vue's `this` does: these closures are refreshed
  // after every commit.
  const finishEnter = (generation: number) => {
    // A containing dialog that closed during the enter transition hides the popper: don't lock for it.
    const anchorDialog = anchorElRef.current?.closest('dialog');
    if (!(anchorDialog && !anchorDialog.open && containingDialogOfPopper(anchorElRef.current))) preventScrolling();
    onOpened?.(true, contentRef.current ?? undefined);
    if (isCurrentVisibility(generation, true) && open !== null) onOpenChange?.(true);
  };

  const finishLeave = (generation: number) => {
    // Focus has been moved off the dialog (or was never trapped in it) by this point, so it's now safe to hide it from
    // assistive technology without triggering a focused-descendant violation.
    setIsDialogAriaHidden(true);
    tipRef.current?.unmount();
    onOpened?.(false);
    if (isCurrentVisibility(generation, false) && open !== null) onOpenChange?.(false);
  };

  const latest = useRef({ finishEnter, finishLeave, enableScrolling, preventScrolling, associateContainingDialog });
  useLayoutEffect(() => {
    latest.current = { finishEnter, finishLeave, enableScrolling, preventScrolling, associateContainingDialog };
  });

  async function onEnterTransitionComplete () {
    const { generation } = visibility.current;
    if (!isCurrentVisibility(generation, true)) return;
    await focusInitialElement(generation);
    // await next tick in case the user wants to change focus themselves.
    await nextTick();
    if (!isCurrentVisibility(generation, true)) return;
    latest.current.finishEnter(generation);
  }

  async function onLeaveTransitionComplete () {
    const { generation } = visibility.current;
    if (!isCurrentVisibility(generation, false)) return;
    if (modal) {
      const anchorEl = await getFirstFocusableElement(anchorWrapperRef.current);
      if (!isCurrentVisibility(generation, false)) return;
      anchorEl?.focus({ preventScroll: true });
      // Allow consumers to choose their own focus destination.
      await nextTick();
      if (!isCurrentVisibility(generation, false)) return;
      latest.current.enableScrolling();
    }
    latest.current.finishLeave(generation);
  }

  function defaultToggleOpen (event: ReactMouseEvent<HTMLDivElement>) {
    if (openOnContext) return;

    // Only use default toggle behaviour if the user has not set the open prop. Check that the anchor element
    // specifically was clicked.
    if (open === null) {
      const anchorEl = anchorElRef.current;
      const target = event.target as Node;
      const isAnchor = anchorEl?.contains(target) || anchorEl?.isEqualNode(target);
      if (!isAnchor || (anchorEl as HTMLButtonElement | null | undefined)?.disabled) return;
      setIsOpen(current => !current);
    }
  }

  function onContext (event: ReactMouseEvent<HTMLDivElement>) {
    if (!openOnContext) return;
    event.preventDefault();
    setIsOpen(true);
    setContextPoint({ x: event.clientX, y: event.clientY });
  }

  function onArrowKeyPress (event: ReactKeyboardEvent<HTMLDivElement>) {
    const isControlled = open !== null;
    if (isControlled && forwardAnchorArrowKeys) {
      onKeyDown?.(event.nativeEvent);
      return;
    }
    event.preventDefault();
    if (isControlled) return;
    if (openWithArrowKeys && anchorElRef.current?.contains(event.target as Node)) {
      if (!isOpen) setIsOpen(true);
    }
    onKeyDown?.(event.nativeEvent);
  }

  // Vue's @keydown.up, @keydown.down, @keydown.enter and @keydown.space on the anchor wrapper.
  function onAnchorKeyDown (event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      onArrowKeyPress(event);
    } else if (event.key === 'Enter' || event.key === ' ') {
      onKeyDown?.(event.nativeEvent);
    }
  }

  const closeScope: DtPopoverCloseScope = { close: closePopover };
  const anchorScope: DtPopoverAnchorScope = {
    attrs: {
      'aria-expanded': isOpen ? 'true' : 'false',
      'aria-controls': popoverId,
      'aria-haspopup': role,
    },
  };
  const headerNode = renderSlot(headerContent, closeScope);
  const footerNode = renderSlot(footerContent, closeScope);

  const scrimContainer = scrimTarget === 'body'
    ? (typeof document === 'undefined' ? null : document.body)
    : scrimTarget;

  return (
    <div ref={rootRef} {...rest}>
      {modal && isOpen && scrimContainer && createPortal(
        <div
          className="d-modal--transparent"
          data-qa="dt-popover-scrim"
          aria-hidden="false"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
        />,
        scrimContainer,
      )}
      <ElementTag
        ref={setContainer}
        className={cx('d-popover', { 'd-popover__anchor--opened': isOpen })}
        data-qa="dt-popover-container"
      >
        {/* The handlers catch events from the anchor inside the wrapper. */}
        <div
          id={anchorId}
          ref={anchorWrapperRef}
          className={cx(anchorClass) || undefined}
          data-qa={dataQa ? `${dataQa}-anchor` : 'dt-popover-anchor'}
          tabIndex={openOnContext ? 0 : undefined}
          onClickCapture={defaultToggleOpen}
          onContextMenu={onContext}
          onKeyDown={onAnchorKeyDown}
          onKeyDownCapture={(event) => {
            if (event.key === 'Escape') closePopover();
          }}
          onMouseEnter={() => onMouseenterPopover?.()}
          onMouseLeave={() => onMouseleavePopover?.()}
        >
          {renderSlot(anchor, anchorScope)}
        </div>
        {dialogEl && (
          <DtTransition
            show={isOpen}
            name={transition}
            appear={toAppear}
            onAfterEnter={() => {
              // After the end of every property the enter transition moves. Recorded whether or not the scrollbar
              // prop is on, so a prop turned on while open still creates it.
              if (visibility.current.isOpen) setScrollbarEntered(true);
              onEnterTransitionComplete();
            }}
            // Cleared when the content actually starts to hide: a close and reopen in one task leaves it shown.
            onBeforeLeave={() => { setScrollbarEntered(false); }}
            onAfterLeave={() => {
              // After the fade-out rather than at its start, so the initialize attribute (which hides the native
              // scrollbar) doesn't come back while the content is still visible.
              setScrollbarStylesheetMissing(false);
              onLeaveTransitionComplete();
            }}
          >
            <PopoverDialog
              element={dialogEl}
              className={cx('d-popover__dialog', { 'd-popover__dialog--modal': modal }, dialogClass)}
              style={{ maxHeight: calculatedMaxHeight, maxWidth }}
              attributes={{
                id: popoverId,
                role,
                'data-qa': dataQa ? `${dataQa}__dialog` : 'dt-popover',
                'aria-hidden': String(isDialogAriaHidden),
                'aria-labelledby': labelledBy,
                'aria-label': ariaLabel ?? undefined,
                'aria-modal': role === 'menu' ? undefined : String(!modal),
                tabindex: contentTabindex === null ? undefined : String(contentTabindex),
                ...modeAttrs,
              }}
            >
              {initialized && (
                <>
                  {(hasContent(headerNode) || showCloseButton) && (
                    <PopoverHeaderFooter
                      ref={headerRef}
                      className={cx(POPOVER_HEADER_FOOTER_PADDING_CLASSES[padding], headerWrapperClass)}
                      contentClass={headerClass}
                      type="header"
                      showCloseButton={showCloseButton}
                      closeRole={role === 'menu' ? 'menuitem' : undefined}
                      onClose={closePopover}
                      content={headerNode}
                    />
                  )}
                  <div
                    ref={setContent}
                    data-qa={dataQa ? `${dataQa}-content` : 'dt-popover-content'}
                    data-overlayscrollbars-initialize={scrollbarActive ? '' : undefined}
                    className={cx(
                      'd-popover__content',
                      POPOVER_PADDING_CLASSES[padding],
                      // Bound here rather than added by the scrollbar, so a re-render of the content's classes keeps it.
                      scrollbarCreated ? 'd-scrollbar' : undefined,
                      contentClass,
                    )}
                  >
                    {renderSlot(content, closeScope)}
                  </div>
                  {hasContent(footerNode) && (
                    <PopoverHeaderFooter
                      type="footer"
                      className={cx(POPOVER_HEADER_FOOTER_PADDING_CLASSES[padding], footerWrapperClass)}
                      contentClass={footerClass}
                      content={footerNode}
                    />
                  )}
                  {!showCloseButton && (
                    <SrOnlyCloseButton
                      role={role === 'menu' ? 'menuitem' : undefined}
                      tabIndex={role === 'menu' ? -1 : undefined}
                      onClose={closePopover}
                    />
                  )}
                </>
              )}
            </PopoverDialog>
          </DtTransition>
        )}
      </ElementTag>
    </div>
  );
}
