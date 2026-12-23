import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  createSelfViewportScrollbar, createTextareaScrollbar, hasScrollbarStylesheet,
} from './scrollbar_self_viewport.js';

// jsdom has no scroll-driven animations: a ScrollTimeline stand-in, and Element#animate recording its calls.
class FakeScrollTimeline {
  constructor ({ source, axis }) {
    this.source = source;
    this.axis = axis;
  }
}

describe('createSelfViewportScrollbar', () => {
  let el;
  let list;
  let animations;

  const bars = () => [...el.children].filter(child => child.classList.contains('os-scrollbar'));

  beforeEach(() => {
    animations = [];
    vi.stubGlobal('ScrollTimeline', FakeScrollTimeline);
    Element.prototype.animate = vi.fn(function (keyframes, options) {
      const animation = { target: this, keyframes, options, cancel: vi.fn() };
      animations.push(animation);
      return animation;
    });
    el = document.createElement('div');
    el.setAttribute('data-qa', 'self-viewport');
    // jsdom has no layout: a list taller than its scroller.
    Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 400 });
    Object.defineProperty(el, 'clientHeight', { configurable: true, value: 100 });
    list = document.createElement('ul');
    list.innerHTML = '<li>One</li><li>Two</li>';
    el.append(list);
    document.body.append(el);
  });

  afterEach(() => {
    el.remove();
    vi.unstubAllGlobals();
    delete Element.prototype.animate;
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
      vi.stubGlobal('matchMedia', vi.fn(query => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })));
      const scrollbar = createSelfViewportScrollbar(el);

      expect(scrollbar.instance.options().scrollbars.clickScroll).toBe('instant');
    });
  });

  describe('Interactivity Tests', () => {
    // OverlayScrollbars cancels wheels over its bars and forwards only some; the browser should scroll instead.
    it('should leave a wheel over its own bar to the browser', () => {
      createSelfViewportScrollbar(el);
      const track = el.querySelector('.os-scrollbar-vertical .os-scrollbar-track');
      const wheel = new WheelEvent('wheel', { deltaY: 3, deltaMode: 1, bubbles: true, cancelable: true });
      track.dispatchEvent(wheel);

      expect(wheel.defaultPrevented).toBe(false);
    });

    // Invariant: a wheel over the bar scrolls the element only the browser's way, isn't cancelled, and reaches
    // listeners above the element exactly as it was, as a wheel over native content does.
    it('should let a wheel over its own bar reach listeners above, unchanged', () => {
      createSelfViewportScrollbar(el);
      el.scrollBy = vi.fn();
      const seen = [];
      const onDocumentWheel = (event) => {
        seen.push({ deltaMode: event.deltaMode, defaultPrevented: event.defaultPrevented });
      };
      document.addEventListener('wheel', onDocumentWheel);
      const track = el.querySelector('.os-scrollbar-vertical .os-scrollbar-track');
      const wheel = new WheelEvent('wheel', { deltaY: 100, deltaMode: 0, bubbles: true, cancelable: true });
      track.dispatchEvent(wheel);
      document.removeEventListener('wheel', onDocumentWheel);

      expect(seen).toEqual([{ deltaMode: 0, defaultPrevented: false }]);
      // OverlayScrollbars' own scroll for a pixel wheel would add to the browser's.
      expect(el.scrollBy).not.toHaveBeenCalled();
    });

    it('should let a listener above still cancel a wheel over the bar', () => {
      createSelfViewportScrollbar(el);
      const cancel = event => event.preventDefault();
      document.addEventListener('wheel', cancel, { passive: false });
      const track = el.querySelector('.os-scrollbar-vertical .os-scrollbar-track');
      const wheel = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
      track.dispatchEvent(wheel);
      document.removeEventListener('wheel', cancel, { passive: false });

      expect(wheel.defaultPrevented).toBe(true);
    });

    // OverlayScrollbars' wheel class turns off the bar's pointer events for a moment: a click on the track or a
    // drag of the thumb right after a wheel would miss.
    it('should leave the bar ready for a click right after a wheel', () => {
      createSelfViewportScrollbar(el);
      const bar = el.querySelector('.os-scrollbar-vertical');
      bar.querySelector('.os-scrollbar-track')
        .dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));

      expect(bar.classList.contains('os-scrollbar-wheel')).toBe(false);
    });

    it('should show a capture listener on the element itself the real wheel', () => {
      createSelfViewportScrollbar(el);
      const seen = [];
      const onWheel = (event) => {
        seen.push(event.deltaMode);
        event.stopPropagation();
      };
      el.addEventListener('wheel', onWheel, { capture: true });
      const wheel = new WheelEvent('wheel', { deltaY: 100, deltaMode: 0, bubbles: true, cancelable: true });
      el.querySelector('.os-scrollbar-vertical .os-scrollbar-track').dispatchEvent(wheel);

      expect(seen).toEqual([0]);
      // Stopped before the bar, and still the real event afterwards.
      expect(wheel.deltaMode).toBe(0);
    });

    it('should keep what a listener above put on the wheel event', () => {
      createSelfViewportScrollbar(el);
      const wrapped = vi.fn();
      const wrap = event => Object.defineProperty(event, 'preventDefault', { configurable: true, value: wrapped });
      let seen = null;
      const onWheel = (event) => { seen = event.preventDefault; };
      window.addEventListener('wheel', wrap, { capture: true });
      document.addEventListener('wheel', onWheel);
      el.querySelector('.os-scrollbar-vertical .os-scrollbar-track')
        .dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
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
        Object.defineProperty(el, 'scrollWidth', { configurable: true, value: 300 });
        Object.defineProperty(el, 'clientWidth', { configurable: true, value: 200 });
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
      Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 100 });
      Object.defineProperty(el, 'scrollWidth', { configurable: true, value: 300 });
      Object.defineProperty(el, 'clientWidth', { configurable: true, value: 200 });
      createSelfViewportScrollbar(el);

      expect(animations).toHaveLength(0);
    });

    // Invariant: after the content shrinks while scrolled, the offset is clamped like native. The bars sit at the
    // current offset inside the scroller and keep the old height alive, so the browser can't clamp it by itself.
    // (Layout-dependent: jsdom geometry is stubbed here; DtDropdown's Scrollbar Shrink Check story checks it in
    // Chromium.)
    it('should clamp the scroll offset to the content when the content shrinks', () => {
      const callbacks = [];
      vi.stubGlobal('ResizeObserver', class {
        constructor (callback) { callbacks.push(callback); }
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
      Object.defineProperty(el, 'scrollTop', { configurable: true, get: () => scrollTop, set: (value) => { scrollTop = value; } });
      callbacks.forEach(callback => callback([]));

      expect(scrollTop).toBe(50);
      expect(bars().every(bar => bar.style.display !== 'none')).toBe(true);
    });

    it('should follow a child added after creation', async () => {
      const observed = [];
      vi.stubGlobal('ResizeObserver', class {
        observe (target) { observed.push(target); }
        disconnect () {}
      });
      createSelfViewportScrollbar(el);
      const added = document.createElement('li');
      list.after(added);
      await Promise.resolve();

      expect(observed).toContain(added);
    });

    it('should stop following a child removed after creation', async () => {
      const unobserved = [];
      vi.stubGlobal('ResizeObserver', class {
        observe () {}
        unobserve (target) { unobserved.push(target); }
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
      const callbacks = [];
      vi.stubGlobal('ResizeObserver', class {
        constructor (callback) { callbacks.push(callback); }
        observe () {}
        disconnect () {}
      });
      createSelfViewportScrollbar(el);
      const track = el.querySelector('.os-scrollbar-vertical .os-scrollbar-track');
      const handle = el.querySelector('.os-scrollbar-vertical .os-scrollbar-handle');
      Object.defineProperty(track, 'clientHeight', { configurable: true, value: 100 });
      Object.defineProperty(handle, 'offsetHeight', { configurable: true, value: 25 });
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
      const handle = el.querySelector('.os-scrollbar-vertical .os-scrollbar-handle');

      expect(animations.some(a => a.target === handle && a.options.timeline.axis === 'block')).toBe(true);
    });
  });

  // jsdom doesn't apply styles inside a shadow root, so the found cases use the document.
  describe('Stylesheet Tests', () => {
    // The two rules of overlayscrollbars.css the check looks for.
    const OVERLAYSCROLLBARS_RULES = '.os-scrollbar { position: absolute; } ' +
      '[data-overlayscrollbars-initialize]:not([data-overlayscrollbars]):not(html):not(body) { overflow: auto; }';
    const addStyle = (css) => {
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
      Element.prototype.animate = vi.fn(() => { throw new TypeError('unsupported keyframes'); });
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
      const moves = [];
      const watch = new MutationObserver(records => records.forEach((record) => {
        record.removedNodes.forEach((node) => { if (node === list) moves.push(node); });
      }));
      watch.observe(el, { childList: true });
      const scrollbar = createSelfViewportScrollbar(el);
      await Promise.resolve();
      const created = moves.length;
      scrollbar.destroy();
      await Promise.resolve();
      watch.disconnect();

      expect(created).toBeGreaterThan(0);
      expect(moves.length).toBe(created);
    });

    it('should give the native scrollbar back on destroy', () => {
      // DtPopover binds this from its first render; overlayscrollbars.css hides the native bar on it.
      el.setAttribute('data-overlayscrollbars-initialize', '');
      createSelfViewportScrollbar(el).destroy();

      expect(el.hasAttribute('data-overlayscrollbars-initialize')).toBe(false);
    });

    it('should leave no bars, attributes or animations behind on destroy', () => {
      const scrollbar = createSelfViewportScrollbar(el);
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
      const scrollbar = createSelfViewportScrollbar(el);
      scrollbar.destroy();
      const loadAdds = added.mock.calls.filter(([type]) => type === 'load').length;
      const loadRemoves = removed.mock.calls.filter(([type]) => type === 'load').length;

      expect(loadRemoves).toBe(loadAdds);
    });
  });
});

describe('createTextareaScrollbar', () => {
  let slot;
  let textarea;
  let scrollHeight;
  let scrollbar;

  const verticalBar = () => slot.querySelector('.os-scrollbar-vertical');
  // OverlayScrollbars marks a bar that has nothing to scroll.
  const isUsable = () => !verticalBar().classList.contains('os-scrollbar-unusable');
  const handleSpace = () => slot.style.getPropertyValue('--dt-scrollbar-offset-block-end');

  beforeEach(() => {
    slot = document.createElement('div');
    textarea = document.createElement('textarea');
    slot.append(textarea);
    document.body.append(slot);
    // jsdom has no layout: a field 80px tall whose text height the tests set.
    scrollHeight = 80;
    Object.defineProperty(textarea, 'clientHeight', { configurable: true, value: 80 });
    Object.defineProperty(textarea, 'scrollHeight', { configurable: true, get: () => scrollHeight });
  });

  afterEach(() => {
    scrollbar?.destroy();
    scrollbar = null;
    slot.remove();
  });

  it('should put the bars beside the textarea, hidden from assistive technology', () => {
    scrollbar = createTextareaScrollbar(textarea, slot);
    const bars = [...slot.children].filter(child => child !== textarea);

    expect(textarea.children).toHaveLength(0);
    expect(bars.map(bar => bar.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
  });

  it('should hide the bar until it is needed', () => {
    scrollHeight = 400;
    scrollbar = createTextareaScrollbar(textarea, slot);

    expect(isUsable()).toBe(true);
    expect(verticalBar().classList.contains('os-scrollbar-auto-hide-hidden')).toBe(true);
  });

  // The names scrollbar.less and input.less select on. A library update that renames one fails here, not on screen.
  it('should keep the OverlayScrollbars names the styles rely on', () => {
    scrollbar = createTextareaScrollbar(textarea, slot);
    expect(verticalBar().classList.contains('os-scrollbar-visible')).toBe(false);

    scrollHeight = 400;
    scrollbar.update();
    expect(textarea.matches('[data-overlayscrollbars-viewport~="overflowYScroll"]')).toBe(true);
    expect([...verticalBar().classList]).toEqual(expect.arrayContaining(['os-scrollbar-visible', 'os-scrollbar-cornerless']));
  });

  // Right to left, OverlayScrollbars measures with the text collapsed; scrollbar.less keeps an autoGrow field's height.
  it('should keep the OverlayScrollbars name for a textarea being measured', () => {
    textarea.style.direction = 'rtl';
    // It only measures an element that has a size.
    Object.defineProperty(textarea, 'offsetHeight', { configurable: true, value: 80 });
    Object.defineProperty(textarea, 'offsetWidth', { configurable: true, value: 200 });
    const states = new MutationObserver(() => {});
    states.observe(textarea, { attributeFilter: ['data-overlayscrollbars-viewport'], attributeOldValue: true });
    scrollbar = createTextareaScrollbar(textarea, slot);

    expect(states.takeRecords().some(({ oldValue }) => oldValue?.split(' ').includes('noContent'))).toBe(true);
  });

  // OverlayScrollbars gives a viewport that isn't its target tabindex="-1", which would take the field out of the
  // Tab order, and moves it, which would drop focus.
  it('should keep the textarea focused and in the Tab order', () => {
    const onBlur = vi.fn();
    textarea.focus();
    textarea.addEventListener('blur', onBlur);
    scrollbar = createTextareaScrollbar(textarea, slot);

    expect(textarea.hasAttribute('tabindex')).toBe(false);
    expect(document.activeElement).toBe(textarea);
    expect(onBlur).not.toHaveBeenCalled();
  });

  it('should follow text typed into the textarea', () => {
    scrollbar = createTextareaScrollbar(textarea, slot);
    expect(isUsable()).toBe(false);

    scrollHeight = 400;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    expect(isUsable()).toBe(true);

    scrollHeight = 80;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    expect(isUsable()).toBe(false);
  });

  // OverlayScrollbars cancels a wheel over its bars, and these are beside the textarea, so nothing else scrolls it.
  it('should scroll the textarea for a wheel over the bar', () => {
    textarea.scrollBy = vi.fn();
    scrollbar = createTextareaScrollbar(textarea, slot);
    verticalBar().dispatchEvent(new WheelEvent('wheel', { deltaX: 2, deltaY: 30, bubbles: true, cancelable: true }));

    expect(textarea.scrollBy).toHaveBeenCalledTimes(1);
    expect(textarea.scrollBy).toHaveBeenCalledWith(2, 30);
  });

  // Windows set to scroll a screen at a time reports pages, not pixels.
  it('should scroll the textarea by its own size for a page wheel over the bar', () => {
    textarea.scrollBy = vi.fn();
    Object.defineProperty(textarea, 'clientWidth', { configurable: true, value: 200 });
    scrollbar = createTextareaScrollbar(textarea, slot);
    const wheel = { deltaX: -1, deltaY: 2, deltaMode: WheelEvent.DOM_DELTA_PAGE, bubbles: true, cancelable: true };
    verticalBar().dispatchEvent(new WheelEvent('wheel', wheel));

    expect(textarea.scrollBy).toHaveBeenCalledWith(-200, 160);
  });

  it('should scroll the textarea by its line height for a line wheel over the bar', () => {
    textarea.scrollBy = vi.fn();
    textarea.style.lineHeight = '20px';
    scrollbar = createTextareaScrollbar(textarea, slot);
    const wheel = { deltaX: -1, deltaY: 3, deltaMode: WheelEvent.DOM_DELTA_LINE, bubbles: true, cancelable: true };
    verticalBar().dispatchEvent(new WheelEvent('wheel', wheel));

    expect(textarea.scrollBy).toHaveBeenCalledWith(-20, 60);
  });

  it('should not take focus from the textarea when the bar is pressed', () => {
    scrollbar = createTextareaScrollbar(textarea, slot);
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    verticalBar().dispatchEvent(press);

    expect(press.defaultPrevented).toBe(true);
  });

  // OverlayScrollbars' wheel class turns off the bar's pointer events for a moment.
  it('should leave the bar ready for a press right after a wheel', () => {
    textarea.scrollBy = vi.fn();
    scrollbar = createTextareaScrollbar(textarea, slot);
    verticalBar().dispatchEvent(new WheelEvent('wheel', { deltaY: 30, bubbles: true, cancelable: true }));

    expect(verticalBar().classList.contains('os-scrollbar-wheel')).toBe(false);
  });

  // OverlayScrollbars stops the document's next click after any press on a bar, wherever that click is.
  describe('When the bar is pressed', () => {
    const fire = (target, type) => target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
    let button;
    let onButtonClick;
    let onSlotClick;

    beforeEach(() => {
      onButtonClick = vi.fn();
      onSlotClick = vi.fn();
      button = document.createElement('button');
      button.addEventListener('click', onButtonClick);
      document.body.append(button);
      slot.addEventListener('click', onSlotClick);
      scrollbar = createTextareaScrollbar(textarea, slot);
      fire(verticalBar(), 'pointerdown');
    });

    afterEach(() => {
      button.remove();
    });

    // A right-press or a cancelled touch has no click of its own.
    it.each([
      ['a press', () => fire(button, 'pointerdown')],
      ['a key', () => button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))],
      ['a press once the textarea is gone', () => {
        slot.remove();
        fire(button, 'pointerdown');
      }],
    ])('and no click follows, should let the next click through after %s', (_, start) => {
      start();
      fire(button, 'click');

      expect(onButtonClick).toHaveBeenCalledTimes(1);
      expect(onSlotClick).not.toHaveBeenCalled();
    });

    // A click that reached DtInput's label would focus the textarea.
    it('and its click follows, should keep that click, and send no other', () => {
      fire(verticalBar(), 'click');
      fire(button, 'pointerdown');

      expect(onSlotClick).not.toHaveBeenCalled();
    });
  });

  it('should leave room for the resize handle only while there is one', () => {
    textarea.style.resize = 'vertical';
    scrollbar = createTextareaScrollbar(textarea, slot);
    expect(handleSpace()).not.toBe('');

    textarea.style.resize = 'none';
    scrollbar.update();
    expect(handleSpace()).toBe('');
  });

  it('should give the textarea back as it was on destroy', () => {
    const before = textarea.outerHTML;
    createTextareaScrollbar(textarea, slot).destroy();

    expect(slot.innerHTML).toBe(before);
    expect(slot.classList.contains('d-scrollbar')).toBe(false);
    expect(handleSpace()).toBe('');
  });

  // OverlayScrollbars' own stylesheet and nothing of Dialtone's: what wins when an app imports it into a cascade layer.
  // Red if a library update renames the attribute or its values, or stops setting them.
  it('should never let the library lock a textarea whose text fits', () => {
    const style = document.createElement('style');
    style.textContent = readFileSync(createRequire(import.meta.url).resolve('overlayscrollbars/overlayscrollbars.css'), 'utf8');
    document.head.append(style);
    const overflow = () => [getComputedStyle(textarea).overflowX, getComputedStyle(textarea).overflowY];

    scrollbar = createTextareaScrollbar(textarea, slot);
    expect(overflow()).toEqual(['visible', 'visible']);

    // The library writes its state again at each change.
    scrollHeight = 400;
    scrollbar.update();
    expect(overflow()).toEqual(['visible', 'scroll']);

    scrollHeight = 80;
    scrollbar.update();
    expect(overflow()).toEqual(['visible', 'visible']);
    style.remove();
  });
});
