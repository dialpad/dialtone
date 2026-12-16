import { useLayoutEffect } from 'react';
import type { SelfViewportScrollbar } from '../../common/scrollbar/scrollbar_self_viewport';

// DtPopover's `scrollbar` prop: creates the Dialtone scrollbar on the content element, once per popover, just
// after an open's enter transition has ended (when the menu has painted and nothing on it is moving), and only once
// the content overflows. Opening costs what it does without the prop.
//
// Vue's local directive on the content element, as a hook (`usePopoverScrollbar(el, value)`) that takes the
// element: it attaches when DtPopover first renders the content and stays attached across closes, so the scrollbar is
// created once and kept. The value is null when the prop is off, or { entered, stylesheetMissing, isOpen, create,
// hasStylesheet, onCreated, onStylesheetMissing, info } from DtPopover: `entered` from the end of an enter
// transition (after-enter) until a leave transition starts, so a close and reopen in one task keeps it;
// `stylesheetMissing`, DtPopover's record of a failed stylesheet check, until the content has hidden; and `isOpen`
// read live. `create` and `hasStylesheet` come from the scrollbar adapter (DtScrollbarProvider); this module never
// imports OverlayScrollbars.

/** What DtPopover binds to the content element. */
export interface PopoverScrollbarValue {
  entered: boolean;
  stylesheetMissing: boolean;
  /** Read live: observers can run after a close and before React has rendered it. */
  isOpen: () => boolean;
  create?: (el: HTMLElement) => SelfViewportScrollbar | null;
  hasStylesheet?: (el: HTMLElement) => boolean;
  onCreated: (created: boolean) => void;
  onStylesheetMissing: () => void;
  info: (missing: string) => void;
}

interface ScrollbarState {
  value?: PopoverScrollbarValue;
  scrollbar?: SelfViewportScrollbar | null;
  failed?: boolean;
  pending?: { cancel: () => void } | null;
  stopWatching?: (() => void) | null;
}

// What Vue keeps on the element (`_dtPopoverScrollbar`). With the prop off, nothing is kept: popovers that don't use
// the scrollbar carry no state for it.
const states = new WeakMap<HTMLElement, ScrollbarState>();

// The focused element, through open shadow roots.
function deepActiveElement (root: Document | ShadowRoot): Element | null {
  let active = root.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

function composedContains (container: Node, node: Node) {
  for (let current: Node | null = node; current; current = current.parentNode || (current as ShadowRoot).host) {
    if (current === container) return true;
  }
  return false;
}

// OverlayScrollbars re-appends the element's children when it initializes, which drops focus inside a shadow root
// (it restores through document.activeElement, the host there). Give focus back without the focus and focusin
// events a real focus move would send (a tooltip shown on focus would open). The focused element itself always
// stays focused, but capture-phase focus and blur listeners registered before the popover's still see one
// blur-and-focus pair when the children move: OverlayScrollbars stops those events only on the element. Destroy
// moves none of them; it runs through here too, which then changes nothing.
// OverlayScrollbars 2.10 dependency: the re-append on init. Pinned by the focus test in Popover.test.tsx and the
// children test in scrollbar_self_viewport.test.ts.
function keepingFocus (el: HTMLElement, run: () => void) {
  const root = el.getRootNode() as Document | ShadowRoot;
  const focused = deepActiveElement(root) as HTMLElement | null;
  const scroll = { top: el.scrollTop, left: el.scrollLeft };
  run();
  if (focused && composedContains(el, focused) && deepActiveElement(root) !== focused) {
    const swallow = (event: Event) => { if (event.target === focused) event.stopImmediatePropagation(); };
    root.addEventListener('focus', swallow, true);
    root.addEventListener('focusin', swallow, true);
    focused.focus({ preventScroll: true });
    root.removeEventListener('focus', swallow, true);
    root.removeEventListener('focusin', swallow, true);
  }
  if (Math.abs(el.scrollTop - scroll.top) > 1) el.scrollTop = scroll.top;
  if (Math.abs(el.scrollLeft - scroll.left) > 1) el.scrollLeft = scroll.left;
}

function overflows (el: HTMLElement) {
  return el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth;
}

// Only for a popover that is open right now: a close ends the cycle the creation was scheduled for.
function canCreate (el: HTMLElement, state: ScrollbarState) {
  return Boolean(state.value?.isOpen()) && !state.scrollbar && !state.failed && el.isConnected;
}

function create (el: HTMLElement, state: ScrollbarState) {
  if (!canCreate(el, state)) return;
  const value = state.value as PopoverScrollbarValue;
  // Checked before each creation: creating moves the content's children (an iframe would reload) and, without the
  // stylesheet, the bars would render as static blocks under the content. DtPopover records it (its
  // `stylesheetMissing`) and drops the initialize attribute until the content has hidden; the next open looks again.
  if (!value.hasStylesheet?.(el)) {
    value.info('the overlayscrollbars/overlayscrollbars.css stylesheet');
    value.onStylesheetMissing();
    return;
  }
  let scrollbar: SelfViewportScrollbar | null = null;
  keepingFocus(el, () => {
    try {
      scrollbar = value.create?.(el) ?? null;
    } catch {
      // An engine that can't run it: the same as an unsupported one, the native scrollbar stays.
      scrollbar = null;
    }
  });
  if (!scrollbar) {
    state.failed = true;
    return;
  }
  state.scrollbar = scrollbar;
  value.onCreated(true);
}

// A task of its own for creating the scrollbar (one long task, tens of ms at 4x CPU throttling), never inside an
// observer's callback (creating resizes what a ResizeObserver watches); its channel is closed once used or
// cancelled. Returns a cancel function. (Background priority through scheduler.postTask was tried: keys pressed
// during creation waited longer, not less, so a plain task it is.)
function task (run: () => void) {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => {
    channel.port1.close();
    run();
  };
  channel.port2.postMessage(null);
  return () => channel.port1.close();
}

// Pending until the task has run, so a close before then still cancels it.
function createInTask (el: HTMLElement, state: ScrollbarState) {
  const cancel = task(() => {
    state.pending = null;
    create(el, state);
  });
  state.pending = { cancel };
}

// Creates it now if the content overflows, or after the first change that makes it overflow: a resize of the
// element or of a child (its border box, so padding and borders count), or any change to the content's nodes or
// text (a row added inside a child that keeps its size, a label rewritten in place).
function createWhenOverflowing (el: HTMLElement, state: ScrollbarState) {
  if (!canCreate(el, state)) return;
  if (overflows(el)) {
    create(el, state);
    return;
  }
  const check = () => {
    if (!overflows(el)) return;
    stopWatching(state);
    createInTask(el, state);
  };
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null;
  const observe = (node: Node) => { if (node.nodeType === 1) resize?.observe(node as Element, { box: 'border-box' }); };
  [el, ...Array.from(el.children)].forEach(observe);
  const mutation = new MutationObserver((records) => {
    records.filter(record => record.target === el).forEach((record) => {
      record.addedNodes.forEach(observe);
      record.removedNodes.forEach((node) => { if (node.nodeType === 1) resize?.unobserve(node as Element); });
    });
    check();
  });
  mutation.observe(el, { childList: true, subtree: true, characterData: true });
  state.stopWatching = () => {
    resize?.disconnect();
    mutation.disconnect();
  };
}

function stopWatching (state: ScrollbarState) {
  state.stopWatching?.();
  state.stopWatching = null;
}

// From the end of an open's enter transition: DtTransition's after-enter has waited for every property it moves. The
// timing is an argument so other timings can be added later.
function schedule (el: HTMLElement, state: ScrollbarState, timing = 'after-enter') {
  if (timing !== 'after-enter') return;
  const cancel = task(() => {
    state.pending = null;
    createWhenOverflowing(el, state);
  });
  state.pending = { cancel };
}

function cancelPending (state: ScrollbarState) {
  state.pending?.cancel();
  state.pending = null;
  stopWatching(state);
}

function destroy (el: HTMLElement, state: ScrollbarState) {
  cancelPending(state);
  if (!state.scrollbar) return;
  const scrollbar = state.scrollbar;
  state.scrollbar = null;
  keepingFocus(el, () => scrollbar.destroy());
  state.value?.onCreated(false);
}

// The directive's `mounted` and `updated` (value set) and `unmounted` (null).
function sync (el: HTMLElement, value: PopoverScrollbarValue | null) {
  if (!value) {
    const state = states.get(el);
    if (state) destroy(el, state);
    states.delete(el);
    return;
  }
  let state = states.get(el);
  if (!state) {
    state = {};
    states.set(el, state);
  }
  state.value = value;
  if (state.scrollbar || state.failed) return;
  // The app never provided the scrollbar adapter: say so once, keep the native scrollbar.
  if (!value.create) {
    value.info('a <DtScrollbarProvider> around the app');
    state.failed = true;
    return;
  }
  if (!value.entered) {
    cancelPending(state);
    return;
  }
  // A missing stylesheet is looked for again on the next open, not on every update of this one.
  if (!state.pending && !state.stopWatching && !value.stylesheetMissing) schedule(el, state);
}

/**
 * Vue's local `popoverScrollbar` directive as a hook: `el` is the popover's content element, `value` what DtPopover
 * binds to it (null when the `scrollbar` prop is off). Syncs after every commit, as the directive's `updated` runs
 * after every update of the popover, and lets go of the element, as on `unmounted`, when it changes or the popover
 * unmounts.
 */
export function usePopoverScrollbar (el: HTMLElement | null, value: PopoverScrollbarValue | null): void {
  // The directive's `unmounted`.
  useLayoutEffect(() => {
    if (!el) return undefined;
    return () => sync(el, null);
  }, [el]);

  // The directive's `mounted` and `updated`. No dependencies: the value is a new object for every render, as Vue's
  // binding is, and what it holds (the live open state, the entered flag) is read at every one.
  useLayoutEffect(() => {
    if (el) sync(el, value);
  });
}
