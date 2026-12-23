import { OverlayScrollbars, ClickScrollPlugin } from 'overlayscrollbars';

// The Dialtone scrollbar on an element that already scrolls, with no wrapper: the element is its own viewport and
// OverlayScrollbars appends its two bars as the element's last children. Used by v-dt-scrollbar's
// `viewport: 'self'` and, through DtScrollbarDirective's install, by DtPopover's `scrollbar` prop. DtInput's textarea
// is its own viewport too, with its bars beside it: see createTextareaScrollbar.

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

let pluginRegistered = false;
function registerPlugin () {
  if (pluginRegistered) return;
  OverlayScrollbars.plugin(ClickScrollPlugin);
  pluginRegistered = true;
}

// @property inside a shadow root doesn't register globally, and without the registration the thumb never moves.
export function registerScrollPercentProperty () {
  if (typeof CSS === 'undefined' || !CSS.registerProperty) return;
  try {
    CSS.registerProperty({ name: '--os-scroll-percent', syntax: '<number>', inherits: true, initialValue: '0' });
  } catch (error) {
    // Already registered (the stylesheet's own @property): expected. Anything else is a real failure.
    if (!(error instanceof DOMException) || error.name !== 'InvalidModificationError') throw error;
  }
}

function reducedMotionQuery () {
  return typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED_MOTION) : null;
}

// Track clicks page with a smooth scroll; under reduced motion they jump instead (to the clicked point, since
// OverlayScrollbars has no instant paging).
function clickScroll () {
  return reducedMotionQuery()?.matches ? 'instant' : true;
}

function followReducedMotion (os) {
  const query = reducedMotionQuery();
  if (!query) return () => {};
  const apply = () => os.options({ scrollbars: { clickScroll: clickScroll() } });
  query.addEventListener?.('change', apply);
  return () => query.removeEventListener?.('change', apply);
}

function markBars (os) {
  const { scrollbarVertical, scrollbarHorizontal } = os.elements();
  const bars = [scrollbarVertical.scrollbar, scrollbarHorizontal.scrollbar];
  bars.forEach((bar) => {
    bar.setAttribute('aria-hidden', 'true');
    // What scrollbar.less keys a self viewport's bar styles on: a v-dt-scrollbar nested in another one's viewport
    // has its bars as direct children of a viewport too.
    bar.setAttribute('data-dt-scrollbar-self', '');
  });
  return bars;
}

// OverlayScrollbars cancels every wheel over its bars and, for a pixel-mode wheel, scrolls the viewport itself, at
// most once per tick: line- and page-mode wheels do nothing there and fast pixel wheels lose notches. The browser
// should scroll instead, and the wheel should reach every listener above as it would over the content.
// OverlayScrollbars' listener is a capture listener on the bar. While the event is at a bar, its `preventDefault`
// is a no-op and its `deltaMode` reads as non-pixel, so OverlayScrollbars neither cancels it nor scrolls; at every
// other listener, and after dispatch, both read as they would without this (including anything a listener above put
// on the event). A listener on each bar, added after OverlayScrollbars' own, then takes off the `os-scrollbar-wheel`
// class it adds, which would turn off the bar's pointer events for a moment after each wheel.
// OverlayScrollbars 2.10 dependency: its bar listener reads `deltaMode`, calls `event.preventDefault()`, scrolls
// pixel wheels itself and adds `os-scrollbar-wheel`. Pinned by the wheel tests in scrollbar_self_viewport.test.js
// and DtDropdown's Scrollbar Wheel Check story, which the Storybook test runner plays in Chromium.
// deltaMode 1 is WheelEvent.DOM_DELTA_LINE (not read here: no WheelEvent where this module is imported on a server).
const AT_BAR = { preventDefault: () => {}, deltaMode: 1 };

function shadowAtBars (event, bars) {
  Object.keys(AT_BAR).forEach((key) => {
    // An own property a listener above defined wins over the prototype's, as it would without this.
    let own = Object.getOwnPropertyDescriptor(event, key);
    const read = () => {
      if (!own) return Reflect.get(WheelEvent.prototype, key, event);
      return own.get ? own.get.call(event) : own.value;
    };
    Object.defineProperty(event, key, {
      configurable: true,
      get: () => (bars.includes(event.currentTarget) ? AT_BAR[key] : read()),
      set: (value) => { own = { value }; },
    });
  });
}

const allowPressAfterWheel = event => event.currentTarget.classList.remove('os-scrollbar-wheel');

function passWheelThrough (el, bars) {
  const shadow = (event) => {
    if (bars.some(bar => bar.contains(event.target))) shadowAtBars(event, bars);
  };
  el.addEventListener('wheel', shadow, { capture: true, passive: true });
  bars.forEach(bar => bar.addEventListener('wheel', allowPressAfterWheel, { capture: true, passive: true }));
  return () => {
    el.removeEventListener('wheel', shadow, { capture: true });
    bars.forEach(bar => bar.removeEventListener('wheel', allowPressAfterWheel, { capture: true }));
  };
}

// The content's own scroll range, without the bars. The bars sit inside the scroller at the current offset (pinned
// here, or moved by OverlayScrollbars), so while they're in layout the range can't be smaller than that offset.
function contentScrollRange (el, bars) {
  const displays = bars.map(bar => bar.style.display);
  bars.forEach((bar) => { bar.style.display = 'none'; });
  const range = {
    block: Math.max(0, el.scrollHeight - el.clientHeight),
    inline: Math.max(0, el.scrollWidth - el.clientWidth),
  };
  bars.forEach((bar, i) => { bar.style.display = displays[i]; });
  return range;
}

// After the content shrinks (a filter, async results, a removed row), clamp the offset as the browser does for the
// native scrollbar; the bars would otherwise hold the old range open and leave the menu scrolled past its rows.
function clampToContent (el, range) {
  if (!el.clientHeight) return; // Hidden (a closed popover): there's no offset to keep.
  if (el.scrollTop > range.block) el.scrollTop = range.block;
  if (Math.abs(el.scrollLeft) > range.inline) el.scrollLeft = Math.sign(el.scrollLeft) * range.inline;
}

// Bars inside the scroller scroll with the content on the compositor; OverlayScrollbars moves them back in its
// scroll handler, a frame later, so they ride along and snap back. Scroll-driven animations on the block axis keep
// them in place on the compositor instead: `transform` on each bar, and the thumb along its track. Their ranges
// end 1px past the scroll maximum, because at exactly the maximum an animation is in its after phase and leaves
// the compositor. The `transform` pin replaces OverlayScrollbars' own transform, its X part included, so a row
// wider than the menu adds an inline-axis pin on `translate`. With no vertical overflow there's no `transform` pin,
// and an inline one would add a second X offset to OverlayScrollbars' own: both axes are left to it then. The
// horizontal thumb stays with OverlayScrollbars either way.
// OverlayScrollbars 2.10 dependency: bars inside the viewport get an inline `transform: translate(x, y)` from its
// scroll handler, and the thumb moves by `--os-scroll-percent`. Pinned by the pin and clamp tests in
// scrollbar_self_viewport.test.js, DtDropdown's Scrollbar Shrink Check story and a Chromium frame-by-frame check.
function pinBars (el, os) {
  const { scrollbarVertical, scrollbarHorizontal } = os.elements();
  const bars = [scrollbarVertical.scrollbar, scrollbarHorizontal.scrollbar];
  const block = new ScrollTimeline({ source: el, axis: 'block' });
  const inline = new ScrollTimeline({ source: el, axis: 'inline' });
  let animations = [];
  let lastKey = '';

  const apply = () => {
    const { block: blockMax, inline: inlineMax } = contentScrollRange(el, bars);
    const thumbTravel = scrollbarVertical.track.clientHeight - scrollbarVertical.handle.offsetHeight;
    // Right-to-left content scrolls toward negative offsets, so the bars move the other way.
    const inlineSign = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    const key = [blockMax, inlineMax, thumbTravel, inlineSign].join(':');
    if (key === lastKey) return;
    lastKey = key;
    animations.forEach(animation => animation.cancel());
    animations = [];
    if (blockMax <= 0) return;
    const pin = (target, keyframes, timeline, end) => {
      // Kept as they're made, so a throw part-way (see createSelfViewportScrollbar) leaves none running.
      animations.push(target.animate(keyframes, { timeline, fill: 'both', rangeStart: '0px', rangeEnd: `${end}px` }));
    };
    const blockEnd = blockMax + 1;
    bars.forEach(bar => pin(bar, { transform: ['translateY(0px)', `translateY(${blockEnd}px)`] }, block, blockEnd));
    const thumbEnd = thumbTravel * (blockEnd / blockMax);
    pin(scrollbarVertical.handle, { transform: ['translateY(0px)', `translateY(${thumbEnd}px)`] }, block, blockEnd);
    if (inlineMax <= 0) return;
    const inlineEnd = inlineMax + 1;
    bars.forEach(bar => pin(bar, { translate: ['0px 0px', `${inlineSign * inlineEnd}px 0px`] }, inline, inlineEnd));
  };

  const cancelAnimations = () => animations.forEach(animation => animation.cancel());
  try {
    apply();
  } catch (error) {
    cancelAnimations();
    throw error;
  }

  // Content that grows or shrinks (items added or removed, an image that loads, a font that swaps) changes the
  // range before OverlayScrollbars' own debounced update, and with its element events off (see below) it wouldn't
  // notice an image load at all: update it, which re-applies the ranges through its `updated` event. Children
  // added later are observed too, and removed ones let go. Limit: content that grows inside a child whose own size
  // is fixed (an image loading in a fixed-height row) resizes nothing observed here, so the ranges follow it at
  // OverlayScrollbars' next update instead.
  const resize = typeof ResizeObserver === 'function'
    ? new ResizeObserver(() => {
      clampToContent(el, contentScrollRange(el, bars));
      os.update();
      apply();
    })
    : null;
  const observe = (node) => { if (node.nodeType === 1 && !bars.includes(node)) resize?.observe(node); };
  [el, ...el.children].forEach(observe);
  const mutation = new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach(observe);
      record.removedNodes.forEach((node) => { if (node.nodeType === 1) resize?.unobserve(node); });
    });
    apply();
  });
  mutation.observe(el, { childList: true });

  os.on('updated', apply);
  return () => {
    resize?.disconnect();
    mutation.disconnect();
    os.off('updated', apply);
    cancelAnimations();
  };
}

/**
 * Whether overlayscrollbars.css applies where `el` renders (its document, or its shadow root). Checked before
 * each creation, never cached (a stylesheet can be removed or arrive late): creating moves the element's children,
 * and without the stylesheet the bars render as static blocks.
 * OverlayScrollbars 2.10 dependency: its stylesheet positions `.os-scrollbar` absolutely and gives an element with
 * `data-overlayscrollbars-initialize` `overflow: auto`; both together tell it from another stylesheet's bar rule.
 * Pinned by the stylesheet tests in scrollbar_self_viewport.test.js and scrollbar.test.js.
 * @param {HTMLElement} el
 * @returns {boolean}
 */
export function hasScrollbarStylesheet (el) {
  const root = el.getRootNode();
  // Both rules apply even when hidden (the bar's, except for a bar that is a direct child of body).
  const holder = document.createElement('div');
  holder.style.display = 'none';
  const bar = document.createElement('div');
  bar.className = 'os-scrollbar';
  const initialized = document.createElement('div');
  initialized.setAttribute('data-overlayscrollbars-initialize', '');
  holder.append(bar, initialized);
  (root.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? root : el.ownerDocument.body).append(holder);
  const found = window.getComputedStyle(bar).position === 'absolute' &&
    window.getComputedStyle(initialized).overflow === 'auto';
  holder.remove();
  return found;
}

/**
 * Creates the Dialtone scrollbar on `el` itself.
 * @param {HTMLElement} el an element that scrolls (overflow auto) and is connected.
 * @param {object} [options]
 * @param {string} [options.autoHide] an OverlayScrollbars autoHide value; `never` keeps the bars visible.
 * @returns {{ instance: object, bars: HTMLElement[], destroy: Function } | null} null where scroll-driven
 *   animations aren't supported: the element keeps its native scrollbar.
 */
export function createSelfViewportScrollbar (el, { autoHide = 'never' } = {}) {
  if (typeof ScrollTimeline === 'undefined') return null;
  registerPlugin();
  registerScrollPercentProperty();
  const os = OverlayScrollbars({ target: el, elements: { viewport: el } }, {
    // OverlayScrollbars 2.10 listens for image loads inside the content and on destroy removes a listener only if
    // its event fires again, so a destroyed instance stays attached to the images. The resize observer in
    // pinBars covers what these events were for. Pinned by the load-listener test in
    // scrollbar_self_viewport.test.js.
    update: { elementEvents: null },
    scrollbars: {
      autoHide,
      autoHideDelay: autoHide === 'never' || autoHide === 'leave' ? 0 : 1300,
      clickScroll: clickScroll(),
    },
  });
  const cleanups = [];
  const destroy = () => {
    cleanups.forEach(cleanup => cleanup());
    os.destroy();
    el.removeAttribute('data-overlayscrollbars-initialize');
  };
  const bars = markBars(os);
  try {
    cleanups.push(followReducedMotion(os));
    cleanups.push(passWheelThrough(el, bars));
    cleanups.push(pinBars(el, os));
  } catch {
    // An engine that has ScrollTimeline but rejects these animations: roll back to the native scrollbar.
    destroy();
    return null;
  }
  return { instance: os, bars, destroy };
}

// The space the browser's resize handle takes in the textarea's block-end corner (15 to 16px in every engine).
const RESIZE_HANDLE_SPACE = 'var(--dt-spacing-200)';
const BLOCK_END_OFFSET = '--dt-scrollbar-offset-block-end';
const VIEWPORT_MARKS = 'data-overlayscrollbars-viewport';

// OverlayScrollbars marks each axis whose text fitted when it last measured as hidden, and its stylesheet then stops
// the textarea scrolling. scrollbar.less overrides that, but not when the app imports the library's stylesheet into a
// cascade layer: an `!important` rule in a layer beats one outside it. Marked visible instead, which a textarea
// treats as auto, the text can always be scrolled to, and an app's overflow utilities still win.
function unlockScrolling (el) {
  const marks = el.getAttribute(VIEWPORT_MARKS);
  el.setAttribute(VIEWPORT_MARKS, marks.replace(/\boverflow([XY])Hidden\b/g, 'overflow$1Visible'));
}

// OverlayScrollbars stops the document's next click after any press on a bar, taking it for the press's own. A press
// without one (a right-press, a cancelled touch) would cost the user their next click, anywhere on the page. By the
// next press or key, the press's own click has come or never will: a click sent to the bar then uses up the stop.
function releaseNextClick (event) {
  const bar = event.currentTarget;
  const doc = bar.ownerDocument;
  const clicked = new AbortController();
  const options = { capture: true, signal: clicked.signal };
  const sendClick = () => {
    const target = bar.isConnected ? bar : doc.body;
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
  };
  doc.addEventListener('click', () => clicked.abort(), options);
  doc.addEventListener('pointerdown', sendClick, options);
  doc.addEventListener('keydown', sendClick, options);
}

/**
 * Creates the Dialtone scrollbar for a textarea. A textarea can't hold the bars, so they go in `slot`, the
 * positioned element around it. The textarea still does its own scrolling: the caret, selection, resizing and
 * height stay the browser's. It isn't moved and gets no tabindex, as it would as v-dt-scrollbar's `child` viewport.
 * Needs no scroll-driven animations: the bars don't scroll with the text, so nothing has to pin them.
 * OverlayScrollbars 2.10 dependency: `scrollbars.slot` with an element that is its own viewport. Pinned by the
 * createTextareaScrollbar tests in scrollbar_self_viewport.test.js.
 * @param {HTMLTextAreaElement} el
 * @param {HTMLElement} slot the element that holds the textarea and nothing else.
 * @returns {{ update: Function, destroy: Function }} call `update` after setting the textarea's value from code.
 */
export function createTextareaScrollbar (el, slot) {
  registerPlugin();
  registerScrollPercentProperty();
  const os = OverlayScrollbars({ target: el, elements: { viewport: el }, scrollbars: { slot } }, {
    scrollbars: {
      // v-dt-scrollbar's default mode. With a mouse, scrollbar.less decides instead: see its hover rules.
      autoHide: 'leave',
      autoHideDelay: 0,
      clickScroll: clickScroll(),
    },
  });
  // Pressing a native scrollbar leaves the focus where it is.
  const keepFocus = event => event.preventDefault();
  // OverlayScrollbars cancels a wheel over its bars and scrolls only for bars inside its own host.
  // A wheel can count lines, or pages (Windows set to scroll a screen at a time): one page is the textarea's own size.
  // The deltas are read before deltaMode: Firefox reports a mouse wheel in lines to code that asks for the mode first.
  const scrollText = (event) => {
    const { deltaX, deltaY, deltaMode } = event;
    let width = 1;
    let height = 1;
    if (deltaMode === WheelEvent.DOM_DELTA_PAGE) {
      width = el.clientWidth;
      height = el.clientHeight;
    } else if (deltaMode === WheelEvent.DOM_DELTA_LINE) {
      const style = getComputedStyle(el);
      // A `normal` line height has no number: the font size is the nearest one.
      width = height = parseFloat(style.lineHeight) || parseFloat(style.fontSize);
    }
    el.scrollBy(deltaX * width, deltaY * height);
  };
  markBars(os).forEach((bar) => {
    bar.addEventListener('mousedown', keepFocus);
    bar.addEventListener('wheel', scrollText, { passive: true });
    bar.addEventListener('wheel', allowPressAfterWheel, { passive: true });
    bar.addEventListener('pointerdown', releaseNextClick);
  });
  slot.classList.add('d-scrollbar');

  // Read from the element, not from DtInput's props: `resize` also comes from utility classes and consumer CSS.
  const clearResizeHandle = () => {
    if (getComputedStyle(el).resize === 'none') slot.style.removeProperty(BLOCK_END_OFFSET);
    else slot.style.setProperty(BLOCK_END_OFFSET, RESIZE_HANDLE_SPACE);
  };
  // Also after a class or size change, which OverlayScrollbars notices by itself.
  const refresh = () => {
    unlockScrolling(el);
    clearResizeHandle();
  };
  os.on('updated', refresh);
  refresh();

  // Typing changes neither the DOM nor the element's size, so OverlayScrollbars can't notice it.
  const update = () => os.update();
  el.addEventListener('input', update);
  const stopFollowingMotion = followReducedMotion(os);

  return {
    update,
    destroy: () => {
      el.removeEventListener('input', update);
      stopFollowingMotion();
      os.destroy();
      slot.classList.remove('d-scrollbar');
      slot.style.removeProperty(BLOCK_END_OFFSET);
    },
  };
}
