import {
  Children,
  isValidElement,
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import type { Instance, Placement, Props as TippyProps, ReferenceElement } from 'tippy.js';
import { cx, type ClassValue } from '../../common/cx';
import { useMode } from '../../common/mode';
import type { ContentMode } from '../../common/mode_constants';
import { hasContent } from '../../common/slots';
import type { PopoverAppendTo } from '../Popover/PopoverConstants';
import { createTippy, getAnchor, getPopperOptions } from '../Popover/TippyUtils';
import {
  TOOLTIP_DELAY_MS,
  TOOLTIP_FADE_MS,
  TOOLTIP_KIND_MODIFIERS,
  TOOLTIP_LEAVE_DELAY_MS,
  TOOLTIP_MAX_TIMER_MS,
  type TooltipDirection,
  type TooltipSticky,
} from './TooltipConstants';
import {
  anotherPointerTooltipIsLeaving,
  cancelHandOff,
  claimTooltip,
  claimTooltipIfFree,
  closedRecently,
  endWarmWindow,
  markLeaving,
  markStaying,
  noneOpenedSinceNow,
  releaseTooltip,
  startWarmWindow,
  stopWaiting,
  waitForSlot,
} from './TooltipRegistry';

const TOOLTIP_ARROW_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="7"><path d="M 14.5,7 8,0 1.5,7 Z"/></svg>';

const OPEN_MODAL_SELECTOR = '.d-modal[aria-hidden="false"], .d-modal--transparent[aria-hidden="false"], .d-modal[open], .d-modal--transparent[open]';

const DEFAULT_OFFSET: [number, number] = [0, 12];
const DEFAULT_FALLBACK_PLACEMENTS: Placement[] = ['auto'];

/** Popover's appendTo values except 'root': Vue's Tooltip hands 'root' to tippy as is, and tippy throws when it mounts. */
export type TooltipAppendTo = Exclude<PopoverAppendTo, 'root'> | HTMLElement;

export interface DtTooltipProps extends Omit<HTMLAttributes<HTMLDivElement>, 'id' | 'children'> {
  /** The tooltip's root element. */
  ref?: Ref<HTMLDivElement>;

  /** The id of the tooltip. Generated when unset. */
  id?: string;

  /**
   * If the tooltip does not fit in the direction described by "placement", it will attempt to change its direction to
   * the "fallbackPlacements" if defined, otherwise it will automatically position to a new location as it sees best fit.
   * See https://popper.js.org/docs/v2/modifiers/flip/#fallbackplacements
   */
  fallbackPlacements?: Placement[];

  /** @deprecated Use contentMode="invert" */
  inverted?: boolean;

  /**
   * Displaces the tooltip from its reference element by the specified number of pixels.
   * See https://atomiks.github.io/tippyjs/v6/all-props/#offset
   */
  offset?: [number, number];

  /** Whether to show the arrow between the tooltip and its anchor. */
  showArrow?: boolean;

  /** The direction the tooltip displays relative to the anchor. See https://atomiks.github.io/tippyjs/v6/all-props/#placement */
  placement?: TooltipDirection;

  /**
   * If the tooltip sticks to the anchor. This is usually not needed, but can be needed if the reference element's
   * position is animating, or to automatically update the tooltip position in those cases the DOM layout changes the
   * reference element's position. `true` enables it, `reference` only checks the "reference" rect for changes and
   * `popper` only checks the "popper" rect for changes. See https://atomiks.github.io/tippyjs/v6/all-props/#sticky
   */
  sticky?: TooltipSticky;

  /**
   * Sets the element to which the tooltip is going to append to. 'body' appends to the nearest ancestor `<dialog>`
   * element when inside one (keeping the tooltip in the browser's top layer), or to the nearest body otherwise.
   * To always append to body regardless of dialog context, pass document.body as an HTMLElement.
   * Read when tippy is updated, so changes apply the next time the tooltip shows.
   */
  appendTo?: TooltipAppendTo;

  /** Additional class names for the tooltip content element. */
  contentClass?: ClassValue;

  /** Additional class names for the anchor wrapper element. */
  anchorClass?: ClassValue;

  /** A provided message for the tooltip content, used when there are no children. */
  message?: string;

  /**
   * Controls whether hover/focus causes the tooltip to appear. Cannot be combined with the open prop: open is ignored
   * while this is false. If you set it to false, the tooltip will never show up.
   */
  enabled?: boolean;

  /**
   * Controls whether the tooltip is shown. Leaving this null (or unset) has the tooltip trigger on hover and focus.
   * If you set it, the hover and focus behaviour is disabled and you control the tooltip.
   */
  open?: boolean | null;

  /** Whether the tooltip starts shown when `open` isn't set. Hover and focus take it from there. */
  defaultOpen?: boolean;

  /** Whether the tooltip should have a transition effect (fade). */
  transition?: boolean;

  /**
   * Whether the tooltip waits before showing when the pointer moves over the anchor. Focus is not affected by this prop:
   * any focus that matches `:focus-visible` on the anchor shows the tooltip at once. That is keyboard focus, and also a
   * click into a text input. Focus from a mouse click on a button or link does not show it. The pointer skips the delay
   * while a tooltip it opened waits out its leave delay, and for 300 ms after the pointer moves off one it opened and it
   * closes. A tooltip the pointer reaches while another one waits out its leave delay waits for that one to close, or at
   * most 300 ms, with either value.
   */
  delay?: boolean;

  /**
   * The enter delay in milliseconds before the tooltip is shown when the pointer moves over the anchor. DtHovercard has
   * a prop with the same name and default. Setting `delay` to false does not wait at all, and keyboard focus shows the
   * tooltip at once, whether `delay` is true or false. A tooltip the pointer reaches while moving along neighbors still
   * skips the delay. Use a number from 0 to 2147483647. Null, NaN, a negative number or a larger one is ignored and the
   * default of 300 is used instead.
   * @default 300
   */
  enterDelay?: number | null;

  /**
   * The leave delay in milliseconds before the tooltip is hidden after the pointer leaves the anchor or the tooltip. It
   * gives the pointer time to cross the gap and rest on the tooltip. Setting `delay` to false does not skip it. Keyboard
   * focus loss and Escape hide the tooltip at once, and a controlled tooltip (`open` set) ignores it. Use a number from
   * 0 to 2147483647. Null, NaN, a negative number or a larger one is ignored and the 100 ms default is used instead.
   * @default 100
   */
  leaveDelay?: number | null;

  /** Set a custom theme on the tooltip. See https://atomiks.github.io/tippyjs/v6/themes/ */
  theme?: string | null;

  /**
   * External anchor element, for when the anchor can't be passed as `anchor`: for instance, a combobox's input.
   * The tooltip then renders no anchor wrapper, and follows this element's focus, hover and Escape key instead.
   */
  externalAnchorElement?: HTMLElement | null;

  /**
   * Applies a color mode to the tooltip content. `light` and `dark` are explicit overrides; `invert` is the opposite of
   * the anchor's nearest ancestor mode, and stays reactive.
   */
  contentMode?: ContentMode | null;

  /** The anchor element. Text is wrapped in a <span>, since tippy needs an element to attach to. */
  anchor?: ReactNode;

  /** The tooltip content. Defaults to `message`. */
  children?: ReactNode;

  /** Called when the tooltip is shown (true) or hidden (false). With a transition, once the transition has finished. */
  onShown?: (shown: boolean) => void;

  /**
   * Called alongside onShown while `open` is set (controlled), with the same value: Vue's update:open. Escape on a
   * visible tooltip also calls it with `false`, once per opening, as a request: the tooltip stays as `open` leaves it.
   */
  onOpenChange?: (open: boolean) => void;
}

const isParentNode = (node: Node): node is Node & ParentNode => 'querySelector' in node;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function readPrefersReducedMotion (): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

// During IME composition Escape belongs to the input method; WebKit reports it as keyCode 229.
function isComposingKey (event: { isComposing?: boolean; keyCode?: number }): boolean {
  return !!event.isComposing || event.keyCode === 229;
}

// tippy's box has tabindex="-1": without this a click on the bubble would take focus from the anchor (or an input),
// hide the tooltip on focusout and drop focus to the body.
function onPressContent (event: Event) {
  event.preventDefault();
}

function setOrRemoveAttribute (element: Element, name: string, value: string | undefined) {
  if (value === undefined) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

type Timer = ReturnType<typeof setTimeout>;

function clearTimer (timer: { current: Timer | null }) {
  if (timer.current !== null) clearTimeout(timer.current);
  timer.current = null;
}

// A delay setTimeout can run as given, or the fallback for null, NaN, a negative or an oversized value. Vue skips the
// prop validator for null, and setTimeout runs at once for the others, so guard here where the timer is set.
function timerMs (value: number | null, fallback: number): number {
  const ms = value === null ? NaN : Number(value);
  return Number.isFinite(ms) && ms >= 0 && ms <= TOOLTIP_MAX_TIMER_MS ? ms : fallback;
}

/**
 * A tooltip is a floating label that briefly explains an action, function, or an element.
 * Its content is exclusively text and shouldn't be vital information for users.
 * If richer media is desired, consider using a popover instead.
 * @see https://dialtone.dialpad.com/components/tooltip.html
 */
export function DtTooltip ({
  ref,
  id,
  fallbackPlacements = DEFAULT_FALLBACK_PLACEMENTS,
  inverted = false,
  offset = DEFAULT_OFFSET,
  showArrow = true,
  placement = 'top',
  sticky = true,
  appendTo = 'body',
  contentClass,
  anchorClass,
  message = '',
  enabled = true,
  open = null,
  defaultOpen = false,
  transition = true,
  delay = true,
  enterDelay = TOOLTIP_DELAY_MS,
  leaveDelay = TOOLTIP_LEAVE_DELAY_MS,
  theme = null,
  externalAnchorElement = null,
  contentMode = null,
  anchor,
  children,
  onShown,
  onOpenChange,
  ...rest
}: DtTooltipProps) {
  const generatedId = useId();
  const tooltipId = id ?? generatedId;
  const containerRef = useRef<HTMLDivElement>(null);
  const anchorWrapperRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<Instance | null>(null);
  // What tippy was last given, so the effects below only pass on changes (Vue's watchers don't run on mount).
  const appliedShow = useRef<boolean | null>(null);
  const appliedTippyProps = useRef<string | null>(null);

  useImperativeHandle(ref, () => containerRef.current as HTMLDivElement, []);

  // tippy moves its content element into its popper, so React mustn't own that element. This is it: the .d-tooltip
  // element, created once outside React's tree and handed to tippy as `content`. The children are portalled into it and
  // its attributes are set in an effect, so the DOM is Vue's: .tippy-content > .d-tooltip > content, no wrapper.
  const [contentEl] = useState(() => (typeof document === 'undefined' ? null : document.createElement('div')));

  // With `open` set the tooltip is controlled, and hover and focus don't change it; Vue ignores `open` while disabled.
  const isControlled = open !== null;
  // Vue's internalShow: what hover and focus have asked for, and what `open` last set. The ref is the same value
  // without waiting for a render, so a handler or timer sees every enter and leave handled so far, even one not
  // rendered yet, like Vue's field. So a timer firing after such a leave can't show the tooltip.
  const [internalShow, setInternalShowState] = useState(() => enabled && defaultOpen);
  const internalShowRef = useRef(internalShow);
  // Whether the tooltip is open only because of an uncontrolled defaultOpen nobody has interacted with since.
  const untouchedDefaultOpen = useRef(internalShow);
  function setInternalShow (value: boolean) {
    untouchedDefaultOpen.current = false;
    internalShowRef.current = value;
    setInternalShowState(value);
  }
  const show = enabled && (isControlled ? open : internalShow);

  // Set when the pointer reaches the anchor soon after another tooltip closed: it shows with no fade. It still fades
  // out. Vue's instantShow; the ref is the same value without waiting for a render, as for internalShow.
  const [instantShow, setInstantShowState] = useState(false);
  const instantShowRef = useRef(false);
  function setInstantShow (value: boolean) {
    instantShowRef.current = value;
    setInstantShowState(value);
  }
  // Whether the pointer, not keyboard focus or the app, opened the tooltip. Only then does leaving it let the next
  // tooltip skip its hover delay.
  const openedByPointer = useRef(false);

  // Vue's inTimer (the hover delay, or the wait for another tooltip to close) and outTimer (the leave delay).
  const inTimer = useRef<Timer | null>(null);
  const outTimer = useRef<Timer | null>(null);
  // Checks whether another tooltip opened since the app took control of this one (Vue's noneOpenedSinceControl).
  const noneOpenedSinceControl = useRef<(() => boolean) | null>(null);

  // The props that timers and registry callbacks read when they run, not as they were when they were set up: those
  // outlive the render that created them and can't be Effect Events, which only effects may call. Declared first, so
  // every other layout effect sees the committed props.
  const enterDelayMs = timerMs(enterDelay, TOOLTIP_DELAY_MS);
  const leaveDelayMs = timerMs(leaveDelay, TOOLTIP_LEAVE_DELAY_MS);
  const live = useRef({ enabled, open, delay, enterDelayMs, leaveDelayMs });
  useLayoutEffect(() => {
    live.current = { enabled, open, delay, enterDelayMs, leaveDelayMs };
  });

  // The function the registry holds for this tooltip (Vue's closeNow): closes an uncontrolled tooltip and cancels its
  // pending show and hide. Escape uses it, and so does the registry when another tooltip opens; it does not reopen
  // when that one closes. Created once, from refs and a state setter only, so the registry can compare it by identity.
  const [closeNow] = useState(() => function closeNow () {
    clearTimer(inTimer);
    stopWaiting(closeNow);
    cancelHandOff(closeNow);
    clearTimer(outTimer);
    untouchedDefaultOpen.current = false;
    internalShowRef.current = false;
    setInternalShowState(false);
  });

  // Follows the OS reduced motion setting, live. Read when first rendered, so tippy is created with the right duration.
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(readPrefersReducedMotion);
  // Reduced motion turns the fade off by giving tippy a zero duration. A CSS override would not work: tippy waits for
  // transitionend before it unmounts, and a zero-length transition never fires it.
  // A controlled tooltip always fades in: Vue clears instantShow when the app takes control, before it renders, so this
  // doesn't wait for the state that onControlChange resets after the commit.
  const fadeDuration: number | [number, number] = prefersReducedMotion
    ? 0
    : (instantShow && !isControlled ? [0, TOOLTIP_FADE_MS] : TOOLTIP_FADE_MS);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = (event: { matches: boolean }) => setPrefersReducedMotion(event.matches);
    setPrefersReducedMotion(query.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  // Everything tippy is given through setProps, compared by value: an array prop mutated in place still reaches tippy on
  // the next render (Vue watches those deeply), and a new array with the same values doesn't call setProps again.
  const tippyPropsKey = JSON.stringify([
    showArrow, offset, delay, enterDelayMs, placement, sticky, inverted, theme, transition, fallbackPlacements,
    fadeDuration, isControlled,
  ]);

  // interactive lets the pointer rest on the bubble (tippy turns pointer-events on only while shown). A controlled
  // tooltip ignores pointer leave, so it gains nothing and keeps letting clicks through. The aria option keeps what a
  // non-interactive tippy sets: aria-describedby on the anchor and no aria-expanded.
  const isHoverable = !isControlled;

  // Props are read from the render's scope. tippy's callbacks, the external anchor's listeners and the delay's timer
  // outlive the render that set them up, and some effects read props without reacting to them: those go through Effect
  // Events, which always run with the latest render's props.

  function resolveAnchor (): Element | undefined {
    return externalAnchorElement ?? getAnchor(anchorWrapperRef.current);
  }

  const { 'data-dt-mode': dtMode, 'data-dt-contrast': dtContrast } = useMode(contentMode, resolveAnchor, externalAnchorElement);

  function resolveAppendTo (): TippyProps['appendTo'] | undefined {
    if (appendTo !== 'body') return appendTo;
    // When inside a native <dialog>, append there to stay in the browser's top layer.
    const anchorEl = resolveAnchor();
    const dialog = anchorEl?.closest('dialog');
    if (dialog) return dialog;
    // Otherwise the anchor's own body. A detached anchor or a shadow root has none, and tippy then throws on
    // `parentNode.contains(popper)`, so fall back to document.body.
    const root = anchorEl?.getRootNode();
    return (root && isParentNode(root) && root.querySelector('body')) || document.body;
  }

  function calculateAnchorZindex (): number {
    // If a modal is currently active render at modal-element z-index, otherwise at tooltip z-index. Drawers have no
    // Dialtone component yet: render at 651 too when the tooltip is within one.
    const container = containerRef.current;
    const root = container?.getRootNode();
    if ((root && isParentNode(root) && root.querySelector(OPEN_MODAL_SELECTOR)) || container?.closest('.d-zi-drawer')) {
      return 651;
    }
    return 400;
  }

  function hasVisibleFocus (): boolean {
    return resolveAnchor()?.matches(':focus-visible') ?? false;
  }

  // Whether the content element has anything to show: no content cancels a show (Vue's tooltipHasContent).
  function tooltipHasContent (): boolean {
    return !!contentEl?.textContent?.trim();
  }

  // The bubble is on screen, not only asked to show: empty content can stop a show.
  function isShowing (): boolean {
    return Boolean(internalShowRef.current && tipRef.current?.state.isVisible);
  }

  // The handlers below, and the timers and registry callbacks they set up, read `live` and refs only, so a render's
  // copy of them never goes stale.

  function clearHideTimer () {
    clearTimer(outTimer);
  }

  function triggerHide () {
    clearHideTimer();
    if (live.current.open === null) setInternalShow(false);
  }

  function scheduleHide () {
    clearHideTimer();
    // Marked before the zero-delay return too: React dispatches A's leave and B's enter from one native
    // mouseout before committing, so B must already see A as leaving to wait for it, as in Vue.
    markLeaving(closeNow, openedByPointer.current);
    // No timer for 0, so a test that awaits one mouseleave sees the tooltip hidden.
    if (live.current.leaveDelayMs === 0) {
      hideAfterPointerLeft();
      return;
    }
    outTimer.current = setTimeout(() => {
      outTimer.current = null;
      hideAfterPointerLeft();
    }, live.current.leaveDelayMs);
  }

  // Escape, focus loss and unmount close without this, so they leave the next tooltip's delay alone.
  function hideAfterPointerLeft () {
    const wasShowing = isShowing();
    triggerHide();
    // a controlled tooltip stays open, so the pointer isn't moving along from it
    if (wasShowing && live.current.open === null && openedByPointer.current) startWarmWindow(closeNow);
  }

  // While the open tooltip waits out its leave delay, a neighbor with no delay, or one that skipped it, that the
  // pointer reaches waits for it to close instead of closing it, so the pointer can still cross the neighbor to that
  // bubble. It waits at most TOOLTIP_DELAY_MS, on purpose not this tooltip's enterDelay: enterDelay is the wait for a
  // pointer passing over, not this cap. A tooltip that waited out its enter delay has waited long enough, so it opens
  // now.
  function showOrWait () {
    const showNow = (): boolean => {
      if (!live.current.enabled || live.current.open !== null) return false;
      openedByPointer.current = true;
      setInternalShow(true);
      return true;
    };
    const showWhenFree = () => {
      clearTimer(inTimer);
      if (!showNow()) stopWaiting(closeNow);
    };
    // A tooltip with no content never shows, so it must not take the place of a waiting one.
    const empty = tipRef.current && !tooltipHasContent();
    if ((live.current.delay && !instantShowRef.current) || empty || !waitForSlot(closeNow, showWhenFree)) {
      showNow();
      return;
    }
    clearTimer(inTimer);
    // Another copy of Dialtone on the page can open a tooltip without cancelling this wait.
    const noneOpenedSince = noneOpenedSinceNow();
    inTimer.current = setTimeout(() => {
      inTimer.current = null;
      stopWaiting(closeNow);
      if (noneOpenedSince()) showNow();
    }, TOOLTIP_DELAY_MS);
  }

  // Vue's triggerShow.
  function triggerShow (type: string) {
    if (type === 'focusin') {
      // Only show on visible focus when triggered by focus. A mouse user only wants tooltips on hover: closing a
      // popover with the mouse focuses its anchor, and that shouldn't show the anchor's tooltip.
      if (live.current.open === null && hasVisibleFocus()) {
        openedByPointer.current = false;
        setInternalShow(true);
      }
    } else if (live.current.open === null) {
      showOrWait();
    }
  }

  // The pointer is moving along the toolbar: another tooltip is waiting out its leave delay, or closed soon ago. The
  // tooltip then skips the hover delay; while another is leaving, it waits for it.
  function pointerMovesAlong (type: string): boolean {
    return type !== 'focusin' && (closedRecently() || anotherPointerTooltipIsLeaving(closeNow));
  }

  // Keyboard focus shows at once: the delay only filters out a pointer passing over the anchor.
  function waitsHoverDelay (type: string): boolean {
    return live.current.delay && !instantShowRef.current && inTimer.current === null && type !== 'focusin';
  }

  function onEnterAnchor (type: string) {
    if (!live.current.enabled) return;
    // Focus that isn't from the keyboard, such as a click or a popover handing focus back, changes nothing: it doesn't
    // keep this one open or cancel a pending show without a fade.
    if (type === 'focusin' && !hasVisibleFocus()) return;
    clearHideTimer();
    markStaying(closeNow);
    untouchedDefaultOpen.current = false;
    if (internalShowRef.current) return;
    setInstantShow(pointerMovesAlong(type));
    // As in Vue, with `delay` the first pointer enter starts the timer, and any other enter until the next leave shows
    // at once.
    if (waitsHoverDelay(type)) {
      const noneOpenedSince = noneOpenedSinceNow();
      inTimer.current = setTimeout(() => {
        // the tooltip may have been disabled, or another opened, during the wait
        if (live.current.enabled && noneOpenedSince()) triggerShow(type);
      }, live.current.enterDelayMs);
    } else {
      triggerShow(type);
    }
  }

  function onLeaveAnchor (type: string, code?: string, composing = false) {
    if (type === 'keydown' && code !== 'Escape') return;
    // Same IME exception as the document handler: a composing Escape belongs to the input method.
    if (type === 'keydown' && composing) return;
    clearTimer(inTimer);
    stopWaiting(closeNow);
    // Focus loss and Escape hide at once; only the pointer gets the grace time.
    if (type === 'mouseleave') {
      scheduleHide();
      return;
    }
    triggerHide();
  }

  // tippy's onShow and onShown.
  const onShow = useEffectEvent((callingMethod: 'onShow' | 'onShown'): false | undefined => {
    // Don't show a tooltip without content.
    if (!tooltipHasContent()) return false;
    // One open at a time: a tooltip the user opens closes the others once it is sure to show. Controlled ones stay out.
    if (callingMethod === 'onShow' && !isControlled) claimTooltip(closeNow);
    if (transition && callingMethod === 'onShow') return undefined;
    onShown?.(true);
    if (isControlled) onOpenChange?.(true);
    return undefined;
  });

  // tippy's onHidden.
  const onHide = useEffectEvent(() => {
    onShown?.(false);
    if (isControlled) onOpenChange?.(false);
  });

  // Vue's setProps, with its tippyProps inlined. Called when tippy mounts, and by the watchers below.
  const setTippyProps = useEffectEvent(() => {
    const tip = tipRef.current;
    if (!tip) return;
    tip.setProps({
      arrow: showArrow ? TOOLTIP_ARROW_SVG : false,
      offset,
      // Vue passes false and null below; tippy's types want 0 and '', which tippy treats the same way.
      delay: delay ? enterDelayMs : 0,
      placement,
      sticky,
      theme: inverted ? 'inverted' : (theme ?? ''),
      animation: transition ? 'fade' : false,
      interactive: isHoverable,
      duration: fadeDuration,
      // onShown only fires with a transition, once it has finished.
      onShown: () => { onShow('onShown'); },
      // onShow always fires, but before the transition completes.
      onShow: () => onShow('onShow'),
      onHidden: onHide,
      popperOptions: getPopperOptions({
        fallbackPlacements,
        hasHideModifierEnabled: true,
      }),
      // Not reactive: resolved whenever tippy is updated.
      appendTo: resolveAppendTo(),
      zIndex: calculateAnchorZindex(),
    });
  });

  const contentClassName = cx('d-tooltip', { [TOOLTIP_KIND_MODIFIERS.inverted]: inverted }, contentClass);

  useLayoutEffect(() => {
    if (!contentEl) return;
    contentEl.id = tooltipId;
    contentEl.className = contentClassName;
    contentEl.setAttribute('data-qa', 'dt-tooltip');
    setOrRemoveAttribute(contentEl, 'data-dt-mode', dtMode);
    setOrRemoveAttribute(contentEl, 'data-dt-contrast', dtContrast);
  }, [contentEl, tooltipId, contentClassName, dtMode, dtContrast]);

  // Vue checks once, when it mounts.
  const warnIfOpenIgnored = useEffectEvent(() => {
    if (!enabled && open !== null) {
      console.warn('Tooltip: You cannot use both the enabled and open props at the same time.');
      console.warn('The open prop will be ignored.');
    }
  });
  useEffect(() => {
    warnIfOpenIgnored();
  }, []);

  // Vue's initOptions: read when the effect below creates the instance, so changing them doesn't create another. The
  // other options arrive through setTippyProps when tippy mounts. arrow is duplicated because tippy renders its default
  // arrow while mounting synchronously for showOnCreate, before onMount runs.
  const createTip = useEffectEvent((anchorEl: Element, content: HTMLElement, showOnCreate: boolean): Instance => {
    const tip = createTippy(anchorEl, {
      content,
      arrow: showArrow ? TOOLTIP_ARROW_SVG : false,
      duration: fadeDuration,
      interactive: isHoverable,
      aria: { content: 'describedby', expanded: false },
      trigger: 'manual',
      hideOnClick: false,
      // disable tooltip from displaying on touch devices
      touch: false,
      onMount: setTippyProps,
      showOnCreate,
      appendTo: resolveAppendTo(),
      popperOptions: getPopperOptions({
        hasHideModifierEnabled: true,
      }),
    });
    appliedTippyProps.current = tippyPropsKey;
    return tip;
  });

  // Whether the external anchor the tooltip is bound to has left the document. Vue's isAnchorRemoved. An Effect Event,
  // so the effect that shows the tooltip reads it without re-running when the anchor changes: after a swap it waits
  // for tipEpoch, once the parent has answered.
  const isAnchorRemoved = useEffectEvent((): boolean => !!externalAnchorElement && !externalAnchorElement.isConnected);

  // The external anchor props now name another element, or none: bumped when a new instance has to show on the new
  // anchor, once the parent has had its say about the close the swap caused (Vue's rebindAnchor and showOnNewAnchor).
  const [tipEpoch, setTipEpoch] = useState(0);
  // The external anchor the last instance effect ran for, to tell a swap from the first run.
  const lastExternalAnchor = useRef(externalAnchorElement);
  // Whether a tippy instance has been bound to an external anchor yet (the rendered anchor doesn't count).
  const hadInstance = useRef(false);

  // One tippy instance per anchor element, created once the anchor is in the DOM. It reads `show` and the helpers as
  // they are when the anchor changes, and not on their own: a new instance for each of them would drop the old one.
  useLayoutEffect(() => {
    // The tooltip closes with the old anchor, and a controlled parent hears onOpenChange(false) when tippy destroys it.
    // Only a change away from an external anchor a tippy instance was bound to is a swap: an external anchor that
    // arrives after the first render (a ref callback, an effect) is the first one, so defaultOpen still opens on it.
    const anchorChanged = lastExternalAnchor.current !== externalAnchorElement;
    // Vue's rebindAnchor also treats the first external anchor as a rebind: the instance bound to the rendered anchor is
    // replaced, and the new one shows on the next tick (so the empty-content check runs), not on creation.
    const swapped = anchorChanged && (hadInstance.current || !!externalAnchorElement);
    lastExternalAnchor.current = externalAnchorElement;
    // An untouched defaultOpen request still opens on the first external anchor, so it isn't closed with the rendered
    // one. Every later swap closes an uncontrolled tooltip, as Vue's rebindAnchor does.
    if (swapped && live.current.open === null && !(untouchedDefaultOpen.current && !hadInstance.current)) closeNow();
    // As in Vue, an external anchor that is taken away leaves the tooltip with no anchor at all, not the rendered one.
    const anchorEl = swapped && !externalAnchorElement ? undefined : resolveAnchor();
    if (!anchorEl || !contentEl) return undefined;
    // An external anchor outside the document has nothing to show on; a connected one passed later does.
    const anchorRemoved = !!externalAnchorElement && !externalAnchorElement.isConnected;
    const showOnCreate = show && !swapped && !anchorRemoved;
    const tip = createTip(anchorEl, contentEl, showOnCreate);
    tipRef.current = tip;
    if (externalAnchorElement) hadInstance.current = true;
    // An uncontrolled open request (defaultOpen) that the detached anchor suppressed ends here, so the first hover or
    // focus once the anchor is inserted isn't taken for a tooltip that is already open.
    const dropRequest = show && anchorRemoved && !swapped && live.current.open === null;
    if (dropRequest) closeNow();
    appliedShow.current = swapped || dropRequest ? false : show;
    if (swapped && show) setTipEpoch(epoch => epoch + 1);
    return () => {
      tipRef.current = null;
      if ((anchorEl as ReferenceElement)._tippy) tip.destroy();
    };
  }, [externalAnchorElement, contentEl]);

  // Vue's tippyProps watcher.
  useLayoutEffect(() => {
    if (appliedTippyProps.current === tippyPropsKey) return;
    appliedTippyProps.current = tippyPropsKey;
    setTippyProps();
  }, [tippyPropsKey]);

  // Vue's internalShow watcher.
  useLayoutEffect(() => {
    if (appliedShow.current === show) return;
    appliedShow.current = show;
    const tip = tipRef.current;
    if (!tip) return;
    if (show) {
      // This commit's `show` can be stale: a rebind in the same commit may have cleared the request. Vue's
      // showOnNewAnchor checks the live request too, so the successor instance never claims the shared slot.
      const liveShow = live.current.open === null ? internalShowRef.current : live.current.open;
      if (!liveShow) return;
      // A show still pending when its external anchor left the document has nothing to open on.
      if (isAnchorRemoved()) {
        onAnchorRemoved();
        return;
      }
      setTippyProps();
      tip.show();
    } else {
      tip.hide();
    }
  }, [show, tipEpoch]);

  // A removed external anchor never gets mouseleave or focusout. A controlled tooltip hides and asks its parent to
  // close; while `open` stays true, a new anchor shows it again. Vue's onAnchorRemoved.
  const onAnchorRemoved = useEffectEvent(() => {
    if (live.current.open === null) closeNow();
    else tipRef.current?.hide();
    // A box removed with its anchor never fires transitionend, so finish hiding now. The parent may have unmounted the
    // tooltip while it heard onOpenChange(false).
    const tip = tipRef.current;
    if (tip && !tip.popper.isConnected) tip.unmount();
  });

  // Close when the external anchor leaves the document, only while open. An anchor moved within one synchronous run, as
  // in a re-sorted list, is back before the observer runs and stays open; one removed and re-added across an await
  // closes. Vue's toggleAnchorRemovalWatch.
  useEffect(() => {
    const anchorEl = externalAnchorElement;
    if (!show || !anchorEl?.isConnected) return undefined;
    const observer = new MutationObserver(() => {
      if (anchorEl.isConnected) return;
      observer.disconnect();
      onAnchorRemoved();
    });
    // A removal shows up only in the records of the root it happens in: watch each shadow root the anchor sits in, and
    // the document.
    const roots: Node[] = [anchorEl.ownerDocument];
    type Root = Node & { host?: Element };
    for (let root = anchorEl.getRootNode() as Root; root.host; root = root.host.getRootNode() as Root) {
      roots.push(root);
    }
    roots.forEach(root => observer.observe(root, { childList: true, subtree: true }));
    return () => observer.disconnect();
  }, [show, externalAnchorElement]);

  // Escape closes a visible tooltip wherever focus is (WCAG 1.4.13, dismissible). The listener is on the anchor's
  // document in the capture phase, so it runs before element-level handlers. It only marks the key as handled
  // (preventDefault); it doesn't stop it. Components that check defaultPrevented (DtModal) keep their state on this
  // press, and others still see the key.
  const onDocumentKeydown = useEffectEvent((event: KeyboardEvent, stopListening: () => void) => {
    if (event.key !== 'Escape' || isComposingKey(event)) return;
    // Empty content cancels the show but leaves `show` true: let the key through.
    if (!tipRef.current?.state.isVisible) return;
    // The user dismissed tooltips, so the next one the pointer reaches waits its hover delay again.
    endWarmWindow();
    if (!isControlled) {
      closeNow();
    } else {
      onOpenChange?.(false);
      // One Escape per opening: a parent that keeps the tooltip open must not trap later ones.
      stopListening();
    }
    event.preventDefault();
  });

  // Listening while shown, as Vue's toggleEscapeListener does from its internalShow watcher. resolveAnchor is left out
  // of the dependencies on purpose, as in the instance effect above: it reads refs, and a new function every render
  // would re-add the listener (and re-arm the once-per-opening Escape) on each render.
  useEffect(() => {
    if (!show) return undefined;
    const doc = resolveAnchor()?.ownerDocument ?? document;
    const keydown = (event: KeyboardEvent) => onDocumentKeydown(event, stop);
    const stop = () => doc.removeEventListener('keydown', keydown, true);
    doc.addEventListener('keydown', keydown, true);
    return stop;
  }, [show, externalAnchorElement]);

  // An external anchor isn't rendered here, so it gets native listeners: the same events the anchor wrapper handles, and
  // the same handlers, as Effect Events.
  const onExternalAnchorEnter = useEffectEvent(onEnterAnchor);
  const onExternalAnchorLeave = useEffectEvent(onLeaveAnchor);
  useEffect(() => {
    const anchorEl = externalAnchorElement;
    if (!anchorEl) return undefined;
    const onEnter = (event: Event) => onExternalAnchorEnter(event.type);
    // Not `instanceof KeyboardEvent`: an anchor in another realm (an iframe) has its own KeyboardEvent constructor.
    const onLeave = (event: Event) =>
      onExternalAnchorLeave(
        event.type,
        'code' in event ? (event as KeyboardEvent).code : undefined,
        isComposingKey(event as KeyboardEvent),
      );
    const enterEvents = ['focusin', 'mouseenter'];
    const leaveEvents = ['focusout', 'mouseleave', 'keydown'];
    enterEvents.forEach(type => anchorEl.addEventListener(type, onEnter));
    leaveEvents.forEach(type => anchorEl.addEventListener(type, onLeave));
    return () => {
      enterEvents.forEach(type => anchorEl.removeEventListener(type, onEnter));
      leaveEvents.forEach(type => anchorEl.removeEventListener(type, onLeave));
    };
  }, [externalAnchorElement]);

  // The bubble's pointer handling, on tippy's popper, not the content, so the arrow counts as part of the bubble. Effect
  // Events, since they are native listeners added in an effect.
  const onEnterContent = useEffectEvent(() => {
    clearHideTimer();
    markStaying(closeNow);
  });

  const onLeaveContent = useEffectEvent((event: MouseEvent) => {
    // Appended to the anchor's parent, the bubble sits inside the anchor wrapper, so moving back onto the anchor never
    // fires the wrapper's mouseenter. The pointer is still on the anchor and its own mouseleave will start the grace
    // time.
    const to = event.relatedTarget;
    if (to instanceof Node && (resolveAnchor()?.contains(to) || anchorWrapperRef.current?.contains(to))) return;
    if (internalShowRef.current) scheduleHide();
  });

  useLayoutEffect(() => {
    const popper = tipRef.current?.popper;
    if (!popper) return undefined;
    const enter = () => onEnterContent();
    const leave = (event: Event) => onLeaveContent(event as MouseEvent);
    popper.addEventListener('mouseenter', enter);
    popper.addEventListener('mouseleave', leave);
    popper.addEventListener('mousedown', onPressContent);
    return () => {
      popper.removeEventListener('mouseenter', enter);
      popper.removeEventListener('mouseleave', leave);
      popper.removeEventListener('mousedown', onPressContent);
    };
  }, [externalAnchorElement, contentEl]);

  // Vue's internalShow watcher also lets go of the registry's slot once the tooltip is no longer asked to show.
  useLayoutEffect(() => {
    if (!internalShow) {
      setInstantShow(false);
      releaseTooltip(closeNow);
    }
  }, [internalShow, closeNow]);

  // The app takes or gives up control. A controlled tooltip is not the one tooltip the user opened. Vue's open watcher
  // with `immediate`, and its onControlChange.
  const onControlChange = useEffectEvent((next: boolean | null) => {
    if (next !== null) {
      if (enabled) setInternalShow(next);
      // Drop a pending hover show too, so it can't open the tooltip after the app hands it back.
      stopWaiting(closeNow);
      clearTimer(inTimer);
      // A neighbor the pointer crossed keeps its skipped fade; the app's show fades in as usual.
      setInstantShow(false);
      openedByPointer.current = false;
      releaseTooltip(closeNow);
      noneOpenedSinceControl.current = noneOpenedSinceNow();
      return;
    }
    if (!isShowing()) return;
    // A tooltip handed back stays only if it has content and no other tooltip opened meanwhile. A tooltip mounted open
    // is shown before the content check is installed, so it can be empty here.
    const keep = tooltipHasContent() && (noneOpenedSinceControl.current?.() ?? true) && claimTooltipIfFree(closeNow);
    if (!keep) closeNow();
  });
  const appliedOpen = useRef<boolean | null | undefined>(undefined);
  useLayoutEffect(() => {
    const first = appliedOpen.current === undefined;
    if (appliedOpen.current === open) return;
    appliedOpen.current = open;
    // Vue's immediate run finds nothing showing yet when `open` isn't set.
    if (first && open === null) return;
    onControlChange(open);
  }, [open]);

  // Vue's beforeUnmount: the tooltip stops waiting, lets go of the slot and drops its timers.
  useEffect(() => () => {
    endWarmWindow(closeNow);
    stopWaiting(closeNow);
    releaseTooltip(closeNow);
    clearTimer(inTimer);
    clearTimer(outTimer);
  }, [closeNow]);

  // Vue wraps a text-only anchor in a <span> by mutating the DOM, so tippy has an element to attach to. Here the span
  // is rendered: an anchor with no element at its top level gets one.
  const anchorIsText = !Children.toArray(anchor).some(isValidElement);

  return (
    <>
      <div ref={containerRef} data-qa="dt-tooltip-container" {...rest}>
        {!externalAnchorElement && (
          // The handlers catch events from the interactive element inside the span, not from the span itself.
          <span
            ref={anchorWrapperRef}
            className={cx(anchorClass) || undefined}
            data-qa="dt-tooltip-anchor"
            onFocus={() => onEnterAnchor('focusin')}
            onBlur={() => onLeaveAnchor('focusout')}
            onMouseEnter={() => onEnterAnchor('mouseenter')}
            onMouseLeave={() => onLeaveAnchor('mouseleave')}
            onKeyDown={(event) => {
              if (event.key === 'Escape' || event.key === 'Esc') {
                onLeaveAnchor('keydown', event.code, isComposingKey(event.nativeEvent));
              }
            }}
          >
            {anchorIsText ? <span>{anchor}</span> : anchor}
          </span>
        )}
      </div>
      {contentEl && createPortal(hasContent(children) ? children : message, contentEl)}
    </>
  );
}
