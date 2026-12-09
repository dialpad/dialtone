import { OverlayScrollbars, ClickScrollPlugin } from 'overlayscrollbars';

// The Dialtone scrollbar on an element that already scrolls, with no wrapper: the element is its own viewport and
// OverlayScrollbars appends its two bars as the element's last children. Used by v-dt-scrollbar's
// `viewport: 'self'` and, through DtScrollbarDirective's install, by DtPopover's `scrollbar` prop.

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
function followReducedMotion (os) {
  const query = reducedMotionQuery();
  if (!query) return () => {};
  const apply = () => os.options({ scrollbars: { clickScroll: query.matches ? 'instant' : true } });
  query.addEventListener?.('change', apply);
  return () => query.removeEventListener?.('change', apply);
}

// OverlayScrollbars cancels every wheel over its bars and, for a pixel-mode wheel, scrolls the viewport itself, at
// most once per tick: line- and page-mode wheels do nothing there and fast pixel wheels lose notches. The browser
// should scroll instead, and the wheel should reach every listener above as it would over the content.
// OverlayScrollbars' listener is a capture listener on the bar. For that one listener, the event's own
// `preventDefault` becomes a no-op and its `deltaMode` reads as non-pixel (so OverlayScrollbars neither cancels it
// nor scrolls): set in the capture phase on the scrolling element, which runs first, and removed by a listener on
// the bar added after OverlayScrollbars' own, which runs right after it. Every other listener sees the real event.
const NEUTRALIZED = ['preventDefault', 'deltaMode'];

function passWheelThrough (el, bars) {
  const neutralize = (event) => {
    if (!bars.some(bar => bar.contains(event.target))) return;
    Object.defineProperty(event, 'preventDefault', { configurable: true, value: () => {} });
    Object.defineProperty(event, 'deltaMode', { configurable: true, value: WheelEvent.DOM_DELTA_LINE });
  };
  const restore = (event) => {
    NEUTRALIZED.forEach(key => { delete event[key]; });
  };
  el.addEventListener('wheel', neutralize, { capture: true, passive: true });
  bars.forEach(bar => bar.addEventListener('wheel', restore, { capture: true, passive: true }));
  // Also on the way back up, should anything between the two have stopped the event.
  el.addEventListener('wheel', restore, { passive: true });
  return () => {
    el.removeEventListener('wheel', neutralize, { capture: true });
    el.removeEventListener('wheel', restore);
    bars.forEach(bar => bar.removeEventListener('wheel', restore, { capture: true }));
  };
}

// Bars inside the scroller scroll with the content on the compositor; OverlayScrollbars moves them back in its
// scroll handler, a frame later, so they ride along and snap back. Scroll-driven animations on the block axis keep
// them in place on the compositor instead: `transform` on each bar, and the thumb along its track. Their ranges
// end 1px past the scroll maximum, because at exactly the maximum an animation is in its after phase and leaves
// the compositor. Menus scroll vertically: while the content also overflows horizontally, the `transform` pin
// would replace OverlayScrollbars' own transform, its X part included, so both axes are left to it then.
function pinBars (el, os) {
  const { scrollbarVertical, scrollbarHorizontal } = os.elements();
  const bars = [scrollbarVertical.scrollbar, scrollbarHorizontal.scrollbar];
  const block = new ScrollTimeline({ source: el, axis: 'block' });
  let animations = [];
  let lastKey = '';

  const apply = () => {
    const blockMax = el.scrollHeight - el.clientHeight;
    const inlineMax = el.scrollWidth - el.clientWidth;
    const thumbTravel = scrollbarVertical.track.clientHeight - scrollbarVertical.handle.offsetHeight;
    const key = [blockMax, inlineMax > 0, thumbTravel].join(':');
    if (key === lastKey) return;
    lastKey = key;
    animations.forEach(animation => animation.cancel());
    animations = [];
    if (inlineMax > 0 || blockMax <= 0) return;
    const blockEnd = blockMax + 1;
    const timing = { timeline: block, fill: 'both', rangeStart: '0px', rangeEnd: `${blockEnd}px` };
    animations = bars.map(bar => bar.animate({ transform: ['translateY(0px)', `translateY(${blockEnd}px)`] }, timing));
    animations.push(scrollbarVertical.handle.animate(
      { transform: ['translateY(0px)', `translateY(${thumbTravel * (blockEnd / blockMax)}px)`] }, timing,
    ));
  };

  // Content that grows or shrinks (items added or removed, an image that loads, a font that swaps) changes the
  // range before OverlayScrollbars' own debounced update, and with its element events off (see below) it wouldn't
  // notice an image load at all: update it, which re-applies the ranges through its `updated` event. Children
  // added later are observed too.
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { os.update(); apply(); }) : null;
  const observe = (node) => { if (node.nodeType === 1 && !bars.includes(node)) resize?.observe(node); };
  [el, ...el.children].forEach(observe);
  const mutation = new MutationObserver((records) => {
    records.forEach(record => record.addedNodes.forEach(observe));
    apply();
  });
  mutation.observe(el, { childList: true });

  apply();
  os.on('updated', apply);
  return () => {
    resize?.disconnect();
    mutation.disconnect();
    os.off('updated', apply);
    animations.forEach(animation => animation.cancel());
  };
}

const stylesheetRoots = new WeakSet();

/**
 * Whether overlayscrollbars.css applies where `el` renders (its document, or its shadow root). Checked before
 * creating: creating moves the element's children, and without the stylesheet the bars render as static blocks.
 * A positive answer is cached per root.
 * @param {HTMLElement} el
 * @returns {boolean}
 */
export function hasScrollbarStylesheet (el) {
  const root = el.getRootNode();
  if (stylesheetRoots.has(root)) return true;
  // The stylesheet positions every bar absolutely (except a bar that is a direct child of body), even when hidden.
  const holder = document.createElement('div');
  holder.style.display = 'none';
  const probe = document.createElement('div');
  probe.className = 'os-scrollbar';
  holder.append(probe);
  (root.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? root : el.ownerDocument.body).append(holder);
  const found = window.getComputedStyle(probe).position === 'absolute';
  holder.remove();
  if (found) stylesheetRoots.add(root);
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
    // pinBars covers what these events were for.
    update: { elementEvents: null },
    scrollbars: {
      autoHide,
      autoHideDelay: autoHide === 'never' || autoHide === 'leave' ? 0 : 1300,
      clickScroll: reducedMotionQuery()?.matches ? 'instant' : true,
    },
  });
  const { scrollbarVertical, scrollbarHorizontal } = os.elements();
  const bars = [scrollbarVertical.scrollbar, scrollbarHorizontal.scrollbar];
  bars.forEach(bar => bar.setAttribute('aria-hidden', 'true'));
  const cleanups = [followReducedMotion(os), passWheelThrough(el, bars), pinBars(el, os)];

  return {
    instance: os,
    bars,
    destroy () {
      cleanups.forEach(cleanup => cleanup());
      os.destroy();
      el.removeAttribute('data-overlayscrollbars-initialize');
    },
  };
}
