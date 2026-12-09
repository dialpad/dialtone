// DtPopover's `scrollbar` prop: creates the Dialtone scrollbar on the content element, once per popover, just
// after the first open's fade-in has ended (when the menu has painted and nothing on it is moving), and only once
// the content overflows. Opening costs what it does without the prop.
//
// A local directive on the content element: it is mounted when DtLazyShow first renders the content and stays
// mounted across closes, so the scrollbar is created once and kept. The binding value is null when the prop is
// off, or { open, create, hasStylesheet, onCreated, info } from DtPopover. `create` and `hasStylesheet` come from
// DtScrollbarDirective's install; this module never imports OverlayScrollbars.

// The longest of the listed transitions (duration plus delay), in seconds: `transition-duration` can list one
// entry per property, and the delays repeat when they're fewer.
function longestTransition (style) {
  const seconds = list => String(list || '0s').split(',').map(value => parseFloat(value) || 0);
  const durations = seconds(style.transitionDuration);
  const delays = seconds(style.transitionDelay);
  return Math.max(0, ...durations.map((duration, i) => duration + delays[i % delays.length]));
}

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

// OverlayScrollbars re-appends the element's children when it initializes and destroys, which drops focus inside
// a shadow root (it restores through document.activeElement, the host there). Give focus back without the
// focus and focusin events a real focus move would send (a tooltip shown on focus would open). The focused element
// itself always stays focused, but capture-phase focus and blur listeners registered before the popover's still see
// one blur-and-focus pair when the children move: OverlayScrollbars stops those events only on the element.
// OverlayScrollbars 2.10 dependency: the re-append on init and destroy. Pinned by the focus test in Popover.test.js.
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

// Only for a popover that is still open: a close ends the cycle the creation was scheduled for.
function canCreate (el, state) {
  return Boolean(state.value?.open) && !state.scrollbar && !state.failed && el.isConnected;
}

function create (el, state) {
  if (!canCreate(el, state)) return;
  const value = state.value;
  // Checked before creating: creating moves the content's children (an iframe would reload) and, without the
  // stylesheet, the bars would render as static blocks under the content.
  if (!value.hasStylesheet(el)) {
    value.info('the overlayscrollbars/overlayscrollbars.css stylesheet');
    state.failed = true;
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

// Creates it now if the content overflows, or on the first change that makes it overflow: a resize of the element
// or of any child, or a child added (which at the height limit resizes neither).
function createWhenOverflowing (el, state) {
  if (!canCreate(el, state)) return;
  if (overflows(el)) return create(el, state);
  const check = () => {
    if (!overflows(el)) return;
    stopWatching(state);
    create(el, state);
  };
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null;
  const observe = child => resize?.observe(child);
  [el, ...el.children].forEach(observe);
  const mutation = new MutationObserver((records) => {
    records.forEach(record => record.addedNodes.forEach(node => { if (node.nodeType === 1) observe(node); }));
    check();
  });
  mutation.observe(el, { childList: true });
  state.stopWatching = () => {
    resize?.disconnect();
    mutation.disconnect();
  };
}

function stopWatching (state) {
  state.stopWatching?.();
  state.stopWatching = null;
}

// A task of its own for creating the scrollbar (one long task, tens of ms at 4x CPU throttling); its channel is
// closed once used or cancelled. Returns a cancel function. (Background priority through scheduler.postTask was
// tried: keys pressed during creation waited longer, not less, so a plain task it is.)
function task (run) {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => {
    channel.port1.close();
    run();
  };
  channel.port2.postMessage(null);
  return () => channel.port1.close();
}

// Just after the first open's fade-in (the dialog's opacity transition) has ended, in a task of its own. Without
// a transition, after the dialog's first frames. The timing is an argument so other timings can be added later.
function schedule (el, state, timing = 'after-fade') {
  const dialog = el.parentElement || el;
  let frame = null;
  let fallback = null;
  let cancelled = false;
  let cancelTask = null;
  // Pending until the task has run, so a close before then still cancels it.
  const run = () => {
    if (cancelled) return;
    cancelTask = task(() => {
      if (cancelled) return;
      state.pending = null;
      createWhenOverflowing(el, state);
    });
  };
  const onFadeEnd = (event) => {
    if (event.target !== dialog || event.propertyName !== 'opacity') return;
    dialog.removeEventListener('transitionend', onFadeEnd);
    clearTimeout(fallback);
    run();
  };
  if (timing === 'after-fade') {
    // The transition's enter classes are on the dialog by its first frame.
    frame = requestAnimationFrame(() => {
      const seconds = longestTransition(window.getComputedStyle(dialog));
      if (seconds > 0) {
        dialog.addEventListener('transitionend', onFadeEnd);
        // A transition that's interrupted never ends: don't wait past its duration.
        fallback = setTimeout(() => { dialog.removeEventListener('transitionend', onFadeEnd); run(); }, seconds * 1000 + 100);
      } else {
        frame = requestAnimationFrame(() => { frame = requestAnimationFrame(run); });
      }
    });
  }
  state.pending = {
    cancel () {
      cancelled = true;
      cancelAnimationFrame(frame);
      clearTimeout(fallback);
      cancelTask?.();
      dialog.removeEventListener('transitionend', onFadeEnd);
    },
  };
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
  if (!value.open) return cancelPending(state);
  if (!state.pending && !state.stopWatching) schedule(el, state);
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
