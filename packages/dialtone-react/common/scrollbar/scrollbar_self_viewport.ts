import { OverlayScrollbars, ClickScrollPlugin } from 'overlayscrollbars';

// The Dialtone scrollbar on an element that already scrolls, with no wrapper: the element is its own viewport and
// OverlayScrollbars appends its two bars as the element's last children. Used by v-dt-scrollbar's
// `viewport: 'self'` (useScrollbar) and, through the scrollbar adapter, by DtPopover's `scrollbar` prop.

type ScrollbarInstance = ReturnType<typeof OverlayScrollbars>;

// Scroll-driven animations aren't in TypeScript's DOM lib yet.
declare const ScrollTimeline: new (options: { source: Element; axis: 'block' | 'inline' }) => AnimationTimeline;

/** Whether the browser has scroll-driven animations, which the self-viewport scrollbar needs. */
export const supportsScrollTimeline = () => typeof ScrollTimeline !== 'undefined';

/** A scrollbar created on an element that is its own viewport. */
export interface SelfViewportScrollbar {
  instance: ScrollbarInstance;
  bars: HTMLElement[];
  destroy: () => void;
}

export interface SelfViewportOptions {
  /** An OverlayScrollbars autoHide value; `never` keeps the bars visible. */
  autoHide?: 'never' | 'leave' | 'scroll' | 'move';
}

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
function followReducedMotion (os: ScrollbarInstance) {
  const query = reducedMotionQuery();
  if (!query) return () => {};
  const apply = () => os.options({ scrollbars: { clickScroll: query.matches ? 'instant' : true } });
  query.addEventListener?.('change', apply);
  return () => query.removeEventListener?.('change', apply);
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
// pixel wheels itself and adds `os-scrollbar-wheel`. Pinned by the wheel tests in scrollbar_self_viewport.test.ts
// and DtDropdown's Scrollbar Wheel Check story, which the Storybook test runner plays in Chromium.
// deltaMode 1 is WheelEvent.DOM_DELTA_LINE (not read here: no WheelEvent where this module is imported on a server).
const AT_BAR = { preventDefault: () => {}, deltaMode: 1 };

function shadowAtBars (event: WheelEvent, bars: HTMLElement[]) {
  (Object.keys(AT_BAR) as Array<keyof typeof AT_BAR>).forEach((key) => {
    // An own property a listener above defined wins over the prototype's, as it would without this.
    let own = Object.getOwnPropertyDescriptor(event, key);
    const read = () => {
      if (!own) return Reflect.get(WheelEvent.prototype, key, event);
      return own.get ? own.get.call(event) : own.value;
    };
    Object.defineProperty(event, key, {
      configurable: true,
      get: () => (bars.includes(event.currentTarget as HTMLElement) ? AT_BAR[key] : read()),
      set: (value) => { own = { value }; },
    });
  });
}

function passWheelThrough (el: HTMLElement, bars: HTMLElement[]) {
  const shadow = (event: Event) => {
    if (bars.some(bar => bar.contains(event.target as Node))) shadowAtBars(event as WheelEvent, bars);
  };
  // OverlayScrollbars adds the class to both bars when a wheel reaches one, so clear it from both.
  const ready = () => bars.forEach(bar => bar.classList.remove('os-scrollbar-wheel'));
  el.addEventListener('wheel', shadow, { capture: true, passive: true });
  bars.forEach(bar => bar.addEventListener('wheel', ready, { capture: true, passive: true }));
  return () => {
    el.removeEventListener('wheel', shadow, { capture: true });
    bars.forEach(bar => bar.removeEventListener('wheel', ready, { capture: true }));
  };
}

// The content's own scroll range, without the bars. The bars sit inside the scroller at the current offset (pinned
// here, or moved by OverlayScrollbars), so while they're in layout the range can't be smaller than that offset.
function contentScrollRange (el: HTMLElement, bars: HTMLElement[]) {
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
function clampToContent (el: HTMLElement, range: { block: number; inline: number }) {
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
// scrollbar_self_viewport.test.ts, DtDropdown's Scrollbar Shrink Check story and a Chromium frame-by-frame check.
function pinBars (el: HTMLElement, os: ScrollbarInstance) {
  const { scrollbarVertical, scrollbarHorizontal } = os.elements();
  const bars = [scrollbarVertical.scrollbar, scrollbarHorizontal.scrollbar];
  const block = new ScrollTimeline({ source: el, axis: 'block' });
  const inline = new ScrollTimeline({ source: el, axis: 'inline' });
  let animations: Animation[] = [];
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
    const pin = (
      target: HTMLElement,
      keyframes: PropertyIndexedKeyframes,
      timeline: AnimationTimeline,
      end: number,
    ) => {
      // Kept as they're made, so a throw part-way (see createSelfViewportScrollbar) leaves none running.
      animations.push(target.animate(
        keyframes,
        { timeline, fill: 'both', rangeStart: '0px', rangeEnd: `${end}px` } as KeyframeAnimationOptions,
      ));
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
  const observe = (node: Node) => {
    if (node.nodeType === 1 && !bars.includes(node as HTMLElement)) resize?.observe(node as Element);
  };
  [el, ...Array.from(el.children)].forEach(observe);
  const mutation = new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach(observe);
      record.removedNodes.forEach((node) => { if (node.nodeType === 1) resize?.unobserve(node as Element); });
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
 * Pinned by the stylesheet tests in scrollbar_self_viewport.test.ts and scrollbar.test.ts.
 */
export function hasScrollbarStylesheet (el: HTMLElement): boolean {
  const root = el.getRootNode();
  // Both rules apply even when hidden (the bar's, except for a bar that is a direct child of body).
  const holder = document.createElement('div');
  holder.style.display = 'none';
  const bar = document.createElement('div');
  bar.className = 'os-scrollbar';
  const initialized = document.createElement('div');
  initialized.setAttribute('data-overlayscrollbars-initialize', '');
  holder.append(bar, initialized);
  const host: ParentNode = root.nodeType === Node.DOCUMENT_FRAGMENT_NODE
    ? (root as DocumentFragment)
    : el.ownerDocument.body;
  host.append(holder);
  const found = window.getComputedStyle(bar).position === 'absolute' &&
    window.getComputedStyle(initialized).overflow === 'auto';
  holder.remove();
  return found;
}

/**
 * Creates the Dialtone scrollbar on `el` itself. `el` is an element that scrolls (overflow auto) and is connected.
 * Returns null where scroll-driven animations aren't supported: the element keeps its native scrollbar.
 */
export function createSelfViewportScrollbar (
  el: HTMLElement,
  { autoHide = 'never' }: SelfViewportOptions = {},
): SelfViewportScrollbar | null {
  if (!supportsScrollTimeline()) return null;
  registerPlugin();
  registerScrollPercentProperty();
  const os = OverlayScrollbars({ target: el, elements: { viewport: el } }, {
    // OverlayScrollbars 2.10 listens for image loads inside the content and on destroy removes a listener only if
    // its event fires again, so a destroyed instance stays attached to the images. The resize observer in
    // pinBars covers what these events were for. Pinned by the load-listener test in
    // scrollbar_self_viewport.test.ts.
    update: { elementEvents: null },
    scrollbars: {
      autoHide,
      autoHideDelay: autoHide === 'never' || autoHide === 'leave' ? 0 : 1300,
      clickScroll: reducedMotionQuery()?.matches ? 'instant' : true,
    },
  });
  const cleanups: Array<() => void> = [];
  const destroy = () => {
    cleanups.forEach(cleanup => cleanup());
    os.destroy();
    el.removeAttribute('data-overlayscrollbars-initialize');
  };
  const { scrollbarVertical, scrollbarHorizontal } = os.elements();
  const bars = [scrollbarVertical.scrollbar, scrollbarHorizontal.scrollbar];
  try {
    bars.forEach((bar) => {
      bar.setAttribute('aria-hidden', 'true');
      // What scrollbar.less keys a self viewport's bar styles on: a v-dt-scrollbar nested in another one's viewport
      // has its bars as direct children of a viewport too.
      bar.setAttribute('data-dt-scrollbar-self', '');
    });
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
