// DtPopover's `scrollbar` prop: creates the Dialtone scrollbar on the content element, once per popover, just
// after an open's enter transition has ended (when the menu has painted and nothing on it is moving), and only once
// the content overflows. Opening costs what it does without the prop.
//
// A local directive on the content element: it is mounted when DtLazyShow first renders the content and stays
// mounted across closes, so the scrollbar is created once and kept. The binding value is null when the prop is
// off, or { entered, stylesheetMissing, isOpen, create, hasStylesheet, onCreated, onStylesheetMissing, info } from
// DtPopover: `entered` from the end of an enter transition (Vue's after-enter) until a leave transition starts, so
// a close and reopen in one task keeps it; `stylesheetMissing`, DtPopover's record of a failed stylesheet check,
// until the content has hidden; and `isOpen` read live. `create` and `hasStylesheet` come from
// DtScrollbarDirective's install; this module never imports OverlayScrollbars.

// The focused element, through open shadow roots.
function deepActiveElement (root) {
  let active = root.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

function composedContains (container, node) {
  for (let current = node; current; current = current.parentNode || current.host) {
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
// OverlayScrollbars 2.10 dependency: the re-append on init. Pinned by the focus test in Popover.test.js and the
// children test in scrollbar_self_viewport.test.js.
function keepingFocus (el, run) {
  const root = el.getRootNode();
  const focused = deepActiveElement(root);
  const scroll = { top: el.scrollTop, left: el.scrollLeft };
  run();
  if (focused && composedContains(el, focused) && deepActiveElement(root) !== focused) {
    const swallow = (event) => { if (event.target === focused) event.stopImmediatePropagation(); };
    root.addEventListener('focus', swallow, true);
    root.addEventListener('focusin', swallow, true);
    focused.focus({ preventScroll: true });
    root.removeEventListener('focus', swallow, true);
    root.removeEventListener('focusin', swallow, true);
  }
  if (Math.abs(el.scrollTop - scroll.top) > 1) el.scrollTop = scroll.top;
  if (Math.abs(el.scrollLeft - scroll.left) > 1) el.scrollLeft = scroll.left;
}

function overflows (el) {
  return el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth;
}

// Only for a popover that is open right now: a close ends the cycle the creation was scheduled for.
function canCreate (el, state) {
  return Boolean(state.value?.isOpen()) && !state.scrollbar && !state.failed && el.isConnected;
}

function create (el, state) {
  if (!canCreate(el, state)) return;
  const value = state.value;
  // Checked before each creation: creating moves the content's children (an iframe would reload) and, without the
  // stylesheet, the bars would render as static blocks under the content. DtPopover records it (its
  // `stylesheetMissing`) and drops the initialize attribute until the content has hidden; the next open looks again.
  if (!value.hasStylesheet(el)) {
    value.info('the overlayscrollbars/overlayscrollbars.css stylesheet');
    value.onStylesheetMissing();
    return;
  }
  let scrollbar = null;
  keepingFocus(el, () => {
    try {
      scrollbar = value.create(el);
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
function task (run) {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => {
    channel.port1.close();
    run();
  };
  channel.port2.postMessage(null);
  return () => channel.port1.close();
}

// Pending until the task has run, so a close before then still cancels it.
function createInTask (el, state) {
  const cancel = task(() => {
    state.pending = null;
    create(el, state);
  });
  state.pending = { cancel };
}

// Creates it now if the content overflows, or after the first change that makes it overflow: a resize of the
// element or of a child (its border box, so padding and borders count), or any change to the content's nodes or
// text (a row added inside a child that keeps its size, a label rewritten in place).
function createWhenOverflowing (el, state) {
  if (!canCreate(el, state)) return;
  if (overflows(el)) return create(el, state);
  const check = () => {
    if (!overflows(el)) return;
    stopWatching(state);
    createInTask(el, state);
  };
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null;
  const observe = (node) => { if (node.nodeType === 1) resize?.observe(node, { box: 'border-box' }); };
  [el, ...el.children].forEach(observe);
  const mutation = new MutationObserver((records) => {
    records.filter(record => record.target === el).forEach((record) => {
      record.addedNodes.forEach(observe);
      record.removedNodes.forEach((node) => { if (node.nodeType === 1) resize?.unobserve(node); });
    });
    check();
  });
  mutation.observe(el, { childList: true, subtree: true, characterData: true });
  state.stopWatching = () => {
    resize?.disconnect();
    mutation.disconnect();
  };
}

function stopWatching (state) {
  state.stopWatching?.();
  state.stopWatching = null;
}

// From the end of an open's enter transition: Vue's after-enter has waited for every property it moves. The
// timing is an argument so other timings can be added later.
function schedule (el, state, timing = 'after-enter') {
  if (timing !== 'after-enter') return;
  const cancel = task(() => {
    state.pending = null;
    createWhenOverflowing(el, state);
  });
  state.pending = { cancel };
}

function cancelPending (state) {
  state.pending?.cancel();
  state.pending = null;
  stopWatching(state);
}

function destroy (el, state) {
  cancelPending(state);
  if (!state.scrollbar) return;
  const scrollbar = state.scrollbar;
  state.scrollbar = null;
  keepingFocus(el, () => scrollbar.destroy());
  state.value?.onCreated(false);
}

// With the prop off, nothing is kept on the element: popovers that don't use the scrollbar carry no state for it.
function sync (el, value) {
  if (!value) {
    if (el._dtPopoverScrollbar) destroy(el, el._dtPopoverScrollbar);
    delete el._dtPopoverScrollbar;
    return;
  }
  const state = el._dtPopoverScrollbar ?? (el._dtPopoverScrollbar = {});
  state.value = value;
  if (state.scrollbar || state.failed) return;
  // The app never installed DtScrollbarDirective: say so once, keep the native scrollbar.
  if (!value.create) {
    value.info('app.use(DtScrollbarDirective)');
    state.failed = true;
    return;
  }
  if (!value.entered) return cancelPending(state);
  // A missing stylesheet is looked for again on the next open, not on every update of this one.
  if (!state.pending && !state.stopWatching && !value.stylesheetMissing) schedule(el, state);
}

export const popoverScrollbar = {
  mounted (el, binding) {
    sync(el, binding.value);
  },
  updated (el, binding) {
    sync(el, binding.value);
  },
  unmounted (el) {
    sync(el, null);
  },
};

export default popoverScrollbar;
