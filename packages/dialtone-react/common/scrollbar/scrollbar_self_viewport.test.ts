import { createSelfViewportScrollbar, hasScrollbarStylesheet } from './scrollbar_self_viewport';

// jsdom has no scroll-driven animations: a ScrollTimeline stand-in, and Element#animate recording its calls.
class FakeScrollTimeline {
  source: Element;
  axis: string;

  constructor ({ source, axis }: { source: Element; axis: string }) {
    this.source = source;
    this.axis = axis;
  }
}

interface RecordedAnimation {
  target: Element;
  keyframes: Record<string, string[]>;
  options: { timeline: FakeScrollTimeline; rangeEnd: string };
  cancel: ReturnType<typeof vi.fn>;
}

// The scrollbar a created element has, without the type's `null` where scroll-driven animations aren't supported.
const created = (el: HTMLElement) => createSelfViewportScrollbar(el)!;

describe('createSelfViewportScrollbar', () => {
  let el: HTMLElement;
  let list: HTMLUListElement;
  let animations: RecordedAnimation[];

  const bars = () => [...el.children].filter(child => child.classList.contains('os-scrollbar')) as HTMLElement[];
  const part = (selector: string) => el.querySelector(selector) as HTMLElement;
  const define = (target: object, name: string, value: unknown) => {
    Object.defineProperty(target, name, { configurable: true, value });
  };
  const wheelOver = (selector: string, init: WheelEventInit) => {
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
    part(selector).dispatchEvent(wheel);
    return wheel;
  };

  beforeEach(() => {
    animations = [];
    vi.stubGlobal('ScrollTimeline', FakeScrollTimeline);
    Element.prototype.animate = vi.fn(function (this: Element, keyframes: Record<string, string[]>, options) {
      const animation = { target: this, keyframes, options, cancel: vi.fn() };
      animations.push(animation);
      return animation;
    }) as unknown as typeof Element.prototype.animate;
    el = document.createElement('div');
    el.setAttribute('data-qa', 'self-viewport');
    // jsdom has no layout: a list taller than its scroller.
    define(el, 'scrollHeight', 400);
    define(el, 'clientHeight', 100);
    list = document.createElement('ul');
    list.innerHTML = '<li>One</li><li>Two</li>';
    el.append(list);
    document.body.append(el);
  });

  afterEach(() => {
    el.remove();
    vi.unstubAllGlobals();
    delete (Element.prototype as { animate?: unknown }).animate;
  });

  describe('Presentation Tests', () => {
    it('should use the element as its own viewport, with the bars as its direct children', () => {
      createSelfViewportScrollbar(el);

      expect(el.firstElementChild).toBe(list);
      expect(bars()).toHaveLength(2);
    });

    // Styles for a self viewport's bars (kept while a modal locks the page, forced colors, reduced motion) key on this,
    // not on where the bars sit: a v-dt-scrollbar nested in another one's viewport has its bars there too.
    it('should mark its bars as a self viewport\'s', () => {
      createSelfViewportScrollbar(el);

      expect(bars().map(bar => bar.hasAttribute('data-dt-scrollbar-self'))).toEqual([true, true]);
    });

    // A wrapper viewport gets tabindex="-1" and takes focus on open; the element itself must not.
    it('should make nothing new focusable', () => {
      createSelfViewportScrollbar(el);

      expect([el, ...el.querySelectorAll('*')].filter(node => node.hasAttribute('tabindex'))).toEqual([]);
    });

    it('should leave the element native where scroll-driven animations are unsupported', () => {
      vi.stubGlobal('ScrollTimeline', undefined);
      const scrollbar = createSelfViewportScrollbar(el);

      expect(scrollbar).toBeNull();
      expect(bars()).toHaveLength(0);
    });
  });

  describe('Accessibility Tests', () => {
    it('should hide both bars from assistive technology', () => {
      createSelfViewportScrollbar(el);

      expect(bars().map(bar => bar.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
    });

    it('should use instant track clicks under reduced motion', () => {
      vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })));
      const scrollbar = created(el);

      expect(scrollbar.instance.options().scrollbars.clickScroll).toBe('instant');
    });
  });

  describe('Interactivity Tests', () => {
    // OverlayScrollbars cancels wheels over its bars and forwards only some; the browser should scroll instead.
    it('should leave a wheel over its own bar to the browser', () => {
      createSelfViewportScrollbar(el);
      const wheel = wheelOver('.os-scrollbar-vertical .os-scrollbar-track', { deltaY: 3, deltaMode: 1 });

      expect(wheel.defaultPrevented).toBe(false);
    });

    // Invariant: a wheel over the bar scrolls the element only the browser's way, isn't cancelled, and reaches
    // listeners above the element exactly as it was, as a wheel over native content does.
    it('should let a wheel over its own bar reach listeners above, unchanged', () => {
      createSelfViewportScrollbar(el);
      el.scrollBy = vi.fn();
      const seen: Array<{ deltaMode: number; defaultPrevented: boolean }> = [];
      const onDocumentWheel = (event: WheelEvent) => {
        seen.push({ deltaMode: event.deltaMode, defaultPrevented: event.defaultPrevented });
      };
      document.addEventListener('wheel', onDocumentWheel);
      wheelOver('.os-scrollbar-vertical .os-scrollbar-track', { deltaY: 100, deltaMode: 0 });
      document.removeEventListener('wheel', onDocumentWheel);

      expect(seen).toEqual([{ deltaMode: 0, defaultPrevented: false }]);
      // OverlayScrollbars' own scroll for a pixel wheel would add to the browser's.
      expect(el.scrollBy).not.toHaveBeenCalled();
    });

    it('should let a listener above still cancel a wheel over the bar', () => {
      createSelfViewportScrollbar(el);
      const cancel = (event: Event) => event.preventDefault();
      document.addEventListener('wheel', cancel, { passive: false });
      const wheel = wheelOver('.os-scrollbar-vertical .os-scrollbar-track', { deltaY: 100 });
      document.removeEventListener('wheel', cancel);

      expect(wheel.defaultPrevented).toBe(true);
    });

    // OverlayScrollbars' wheel class turns off the bar's pointer events for a moment: a click on the track or a
    // drag of the thumb right after a wheel would miss.
    it('should leave the bar ready for a click right after a wheel', () => {
      createSelfViewportScrollbar(el);
      wheelOver('.os-scrollbar-vertical .os-scrollbar-track', { deltaY: 100 });

      expect(part('.os-scrollbar-vertical').classList.contains('os-scrollbar-wheel')).toBe(false);
    });

    it('should show a capture listener on the element itself the real wheel', () => {
      createSelfViewportScrollbar(el);
      const seen: number[] = [];
      const onWheel = (event: WheelEvent) => {
        seen.push(event.deltaMode);
        event.stopPropagation();
      };
      el.addEventListener('wheel', onWheel, { capture: true });
      const wheel = wheelOver('.os-scrollbar-vertical .os-scrollbar-track', { deltaY: 100, deltaMode: 0 });

      expect(seen).toEqual([0]);
      // Stopped before the bar, and still the real event afterwards.
      expect(wheel.deltaMode).toBe(0);
    });

    it('should keep what a listener above put on the wheel event', () => {
      createSelfViewportScrollbar(el);
      const wrapped = vi.fn();
      const wrap = (event: Event) => Object.defineProperty(event, 'preventDefault', { configurable: true, value: wrapped });
      let seen: unknown = null;
      const onWheel = (event: Event) => { seen = event.preventDefault; };
      window.addEventListener('wheel', wrap, { capture: true });
      document.addEventListener('wheel', onWheel);
      wheelOver('.os-scrollbar-vertical .os-scrollbar-track', { deltaY: 100 });
      window.removeEventListener('wheel', wrap, { capture: true });
      document.removeEventListener('wheel', onWheel);

      expect(seen).toBe(wrapped);
    });

    // OverlayScrollbars moves bars inside the scroller in its scroll handler, a frame after the compositor has
    // scrolled them with the content; a scroll-driven animation keeps them in place on the compositor instead.
    it('should keep each bar in place with a block-axis scroll-driven animation on its transform', () => {
      createSelfViewportScrollbar(el);
      const pinned = animations.filter(a => a.keyframes.transform && a.options.timeline.axis === 'block');

      expect(bars().every(bar => pinned.some(a => a.target === bar))).toBe(true);
      expect(pinned.every(a => a.options.timeline.source === el)).toBe(true);
    });

    // The block pin's `transform` replaces OverlayScrollbars' own `translate(x, y)`, its X part included, so with a
    // row wider than the menu the bars also need an inline-axis pin, on `translate` so it doesn't fight the first.
    describe('When the content also overflows horizontally', () => {
      beforeEach(() => {
        define(el, 'scrollWidth', 300);
        define(el, 'clientWidth', 200);
      });

      it('should keep each bar in place on both axes', () => {
        createSelfViewportScrollbar(el);
        const inline = animations.filter(a => a.keyframes.translate && a.options.timeline.axis === 'inline');

        expect(bars().every(bar => animations.some(a => a.target === bar && a.keyframes.transform))).toBe(true);
        expect(new Set(inline.map(a => a.target))).toEqual(new Set(bars()));
        // scrollWidth 300 - clientWidth 200: a maximum of 100, and the range runs 1 px past it.
        expect(inline.map(a => [a.options.rangeEnd, a.keyframes.translate[1]])).toEqual([
          ['101px', '101px 0px'],
          ['101px', '101px 0px'],
        ]);
      });

      it('should move the bars the other way in right-to-left content', () => {
        el.style.direction = 'rtl';
        createSelfViewportScrollbar(el);
        const inline = animations.filter(a => a.keyframes.translate);

        expect(inline.map(a => a.keyframes.translate[1])).toEqual(['-101px 0px', '-101px 0px']);
      });
    });

    // Invariant: with no vertical overflow there's no `transform` pin to replace OverlayScrollbars' X offset, so an
    // inline pin would add a second one.
    it('should leave both axes to OverlayScrollbars when only the content\'s width overflows', () => {
      define(el, 'scrollHeight', 100);
      define(el, 'scrollWidth', 300);
      define(el, 'clientWidth', 200);
      createSelfViewportScrollbar(el);

      expect(animations).toHaveLength(0);
    });

    // Invariant: after the content shrinks while scrolled, the offset is clamped like native. The bars sit at the
    // current offset inside the scroller and keep the old height alive, so the browser can't clamp it by itself.
    // (Layout-dependent: jsdom geometry is stubbed here; DtDropdown's Scrollbar Shrink Check story checks it in
    // Chromium.)
    it('should clamp the scroll offset to the content when the content shrinks', () => {
      const callbacks: Array<(entries: unknown[]) => void> = [];
      vi.stubGlobal('ResizeObserver', class {
        constructor (callback: (entries: unknown[]) => void) { callbacks.push(callback); }
        observe () {}
        disconnect () {}
      });
      createSelfViewportScrollbar(el);
      let scrollTop = 300;
      // The bars hold the scroll height at 400 until they're out of layout; the rows alone are 150 high now.
      Object.defineProperty(el, 'scrollHeight', {
        configurable: true,
        get: () => (bars().every(bar => bar.style.display === 'none') ? 150 : 400),
      });
      Object.defineProperty(el, 'scrollTop', {
        configurable: true,
        get: () => scrollTop,
        set: (value: number) => { scrollTop = value; },
      });
      callbacks.forEach(callback => callback([]));

      expect(scrollTop).toBe(50);
      expect(bars().every(bar => bar.style.display !== 'none')).toBe(true);
    });

    it('should follow a child added after creation', async () => {
      const observed: Element[] = [];
      vi.stubGlobal('ResizeObserver', class {
        observe (target: Element) { observed.push(target); }
        disconnect () {}
      });
      createSelfViewportScrollbar(el);
      const added = document.createElement('li');
      list.after(added);
      await Promise.resolve();

      expect(observed).toContain(added);
    });

    it('should stop following a child removed after creation', async () => {
      const unobserved: Element[] = [];
      vi.stubGlobal('ResizeObserver', class {
        observe () {}
        unobserve (target: Element) { unobserved.push(target); }
        disconnect () {}
      });
      createSelfViewportScrollbar(el);
      list.remove();
      await Promise.resolve();

      expect(unobserved).toContain(list);
    });

    // At exactly the scroll maximum an animation is in its after phase and leaves the compositor, so the handle
    // drops out for a frame at the end: the range runs 1 px past the maximum, and the ends scale with it.
    it('should end each pin 1 px past the scroll maximum', () => {
      const callbacks: Array<(entries: unknown[]) => void> = [];
      vi.stubGlobal('ResizeObserver', class {
        constructor (callback: (entries: unknown[]) => void) { callbacks.push(callback); }
        observe () {}
        disconnect () {}
      });
      createSelfViewportScrollbar(el);
      define(part('.os-scrollbar-vertical .os-scrollbar-track'), 'clientHeight', 100);
      define(part('.os-scrollbar-vertical .os-scrollbar-handle'), 'offsetHeight', 25);
      callbacks.forEach(callback => callback([]));
      const latest = animations.slice(-3);

      // scrollHeight 400 - clientHeight 100: a maximum of 300.
      expect(latest.map(a => a.options.rangeEnd)).toEqual(['301px', '301px', '301px']);
      expect(latest.slice(0, 2).map(a => a.keyframes.transform[1])).toEqual(['translateY(301px)', 'translateY(301px)']);
      // The thumb travels 75 px over 300 px of scroll; over 301 px, 75.25.
      expect(latest[2].keyframes.transform[1]).toBe('translateY(75.25px)');
    });

    it('should move the thumb with the same block-axis timeline', () => {
      createSelfViewportScrollbar(el);
      const handle = part('.os-scrollbar-vertical .os-scrollbar-handle');

      expect(animations.some(a => a.target === handle && a.options.timeline.axis === 'block')).toBe(true);
    });
  });

  // jsdom doesn't apply styles inside a shadow root, so the found cases use the document.
  describe('Stylesheet Tests', () => {
    // The two rules of overlayscrollbars.css the check looks for.
    const OVERLAYSCROLLBARS_RULES = '.os-scrollbar { position: absolute; } ' +
      '[data-overlayscrollbars-initialize]:not([data-overlayscrollbars]):not(html):not(body) { overflow: auto; }';
    const addStyle = (css: string) => {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.append(style);
      return style;
    };

    it('should report the stylesheet missing when nothing positions the bars', () => {
      const host = document.createElement('div');
      document.body.append(host);
      const shadowEl = document.createElement('div');
      host.attachShadow({ mode: 'open' }).append(shadowEl);

      expect(hasScrollbarStylesheet(shadowEl)).toBe(false);
      host.remove();
    });

    it('should find the stylesheet where the element renders', () => {
      const style = addStyle(OVERLAYSCROLLBARS_RULES);

      expect(hasScrollbarStylesheet(el)).toBe(true);
      style.remove();
    });

    it('should not take another stylesheet\'s bar rule for it', () => {
      const style = addStyle('.os-scrollbar { position: absolute; }');

      expect(hasScrollbarStylesheet(el)).toBe(false);
      style.remove();
    });

    it('should notice the stylesheet removed after it was found', () => {
      const style = addStyle(OVERLAYSCROLLBARS_RULES);
      hasScrollbarStylesheet(el);
      style.remove();

      expect(hasScrollbarStylesheet(el)).toBe(false);
    });
  });

  // Invariant: a creation that fails part-way (an engine with ScrollTimeline but partial support for these
  // animations) leaves the element exactly native: no instance, bars or attributes.
  describe('When setting up the scrollbar throws', () => {
    it('should roll back to the native scrollbar', () => {
      Element.prototype.animate = vi.fn(() => {
        throw new TypeError('unsupported keyframes');
      }) as unknown as typeof Element.prototype.animate;
      const scrollbar = createSelfViewportScrollbar(el);

      expect(scrollbar).toBeNull();
      expect(bars()).toHaveLength(0);
      expect(el.getAttributeNames().filter(name => name.startsWith('data-overlayscrollbars'))).toEqual([]);
      expect(el.firstElementChild).toBe(list);
    });
  });

  describe('Cleanup Tests', () => {
    // Creating re-appends the element's children (an iframe among them reloads); removing it moves none.
    it('should move the element\'s own children when created, and none when destroyed', async () => {
      const moves: Node[] = [];
      const watch = new MutationObserver(records => records.forEach((record) => {
        record.removedNodes.forEach((node) => { if (node === list) moves.push(node); });
      }));
      watch.observe(el, { childList: true });
      const scrollbar = created(el);
      await Promise.resolve();
      const movesOnCreate = moves.length;
      scrollbar.destroy();
      await Promise.resolve();
      watch.disconnect();

      expect(movesOnCreate).toBeGreaterThan(0);
      expect(moves.length).toBe(movesOnCreate);
    });

    it('should give the native scrollbar back on destroy', () => {
      // DtPopover binds this from its first render; overlayscrollbars.css hides the native bar on it.
      el.setAttribute('data-overlayscrollbars-initialize', '');
      created(el).destroy();

      expect(el.hasAttribute('data-overlayscrollbars-initialize')).toBe(false);
    });

    it('should leave no bars, attributes or animations behind on destroy', () => {
      const scrollbar = created(el);
      scrollbar.destroy();

      expect(bars()).toHaveLength(0);
      expect(el.getAttributeNames().filter(name => name.startsWith('data-overlayscrollbars'))).toEqual([]);
      expect(animations.every(a => a.cancel.mock.calls.length === 1)).toBe(true);
    });

    // OverlayScrollbars 2.10 listens for image loads in the content and, on destroy, removes a listener only if
    // its event fires again.
    it('should remove the load listeners it added to images inside on destroy', () => {
      const img = document.createElement('img');
      list.append(img);
      const added = vi.spyOn(img, 'addEventListener');
      const removed = vi.spyOn(img, 'removeEventListener');
      const scrollbar = created(el);
      scrollbar.destroy();
      const loadAdds = added.mock.calls.filter(([type]) => type === 'load').length;
      const loadRemoves = removed.mock.calls.filter(([type]) => type === 'load').length;

      expect(loadRemoves).toBe(loadAdds);
    });
  });
});
