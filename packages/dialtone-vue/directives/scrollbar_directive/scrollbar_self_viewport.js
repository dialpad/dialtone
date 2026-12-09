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

// OverlayScrollbars cancels every wheel over its bars and forwards only pixel-mode deltas, at most one per tick.
// Its listener is a capture listener on the bar, so stop the event one level up, in the capture phase on the
// scrolling element, without cancelling it: the browser's own scroll of the element then runs. Wheel listeners
// above the element don't see a wheel that starts on a bar.
function passWheelThrough (el, bars) {
  const onWheel = (event) => {
    if (bars.some(bar => bar.contains(event.target))) event.stopPropagation();
  };
  el.addEventListener('wheel', onWheel, { capture: true, passive: true });
  return () => el.removeEventListener('wheel', onWheel, { capture: true });
}

// Bars inside the scroller scroll with the content on the compositor; OverlayScrollbars moves them back in its
// scroll handler, a frame later, so they ride along and snap back. Scroll-driven animations keep them in place
// on the compositor instead: `transform` on the block axis, the individual `translate` property on the inline
// axis, and the thumb along its track. Their ranges end 1px past the scroll maximum, because at exactly the
// maximum an animation is in its after phase and leaves the compositor.
function pinBars (el, os) {
  const { scrollbarVertical, scrollbarHorizontal } = os.elements();
  const bars = [scrollbarVertical.scrollbar, scrollbarHorizontal.scrollbar];
  const block = new ScrollTimeline({ source: el, axis: 'block' });
  const inline = new ScrollTimeline({ source: el, axis: 'inline' });
  let animations = [];
  let lastKey = '';

  const apply = () => {
    const blockMax = el.scrollHeight - el.clientHeight;
    const inlineMax = el.scrollWidth - el.clientWidth;
    const thumbTravel = scrollbarVertical.track.clientHeight - scrollbarVertical.handle.offsetHeight;
    const rtl = getComputedStyle(el).direction === 'rtl';
    const key = [blockMax, inlineMax, thumbTravel, rtl].join(':');
    if (key === lastKey) return;
    lastKey = key;
    animations.forEach(animation => animation.cancel());
    const blockEnd = blockMax + 1;
    const inlineEnd = (inlineMax + 1) * (rtl ? -1 : 1);
    const blockTiming = { timeline: block, fill: 'both', rangeStart: '0px', rangeEnd: `${blockEnd}px` };
    const inlineTiming = { timeline: inline, fill: 'both', rangeStart: '0px', rangeEnd: `${Math.abs(inlineEnd)}px` };
    animations = bars.flatMap(bar => [
      bar.animate({ transform: ['translateY(0px)', `translateY(${blockEnd}px)`] }, blockTiming),
      bar.animate({ translate: ['0px 0px', `${inlineEnd}px 0px`] }, inlineTiming),
    ]);
    if (blockMax > 0) {
      const handleEnd = thumbTravel * (blockEnd / blockMax);
      animations.push(scrollbarVertical.handle.animate(
        { transform: ['translateY(0px)', `translateY(${handleEnd}px)`] }, blockTiming,
      ));
    }
  };

  apply();
  os.on('updated', apply);
  // Content that grows or shrinks (items added or removed, an image that loads) changes the range before
  // OverlayScrollbars' own debounced update, and with its element events off (see below) it wouldn't notice an
  // image load at all: update it, which re-applies the ranges through its `updated` event.
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { os.update(); apply(); }) : null;
  if (observer) [el, ...el.children].filter(child => !bars.includes(child)).forEach(child => observer.observe(child));
  return () => {
    observer?.disconnect();
    os.off('updated', apply);
    animations.forEach(animation => animation.cancel());
  };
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
