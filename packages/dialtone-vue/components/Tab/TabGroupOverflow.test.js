import { mount } from '@vue/test-utils';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { OverlayScrollbars } from 'overlayscrollbars';
import { DtScrollbarDirective } from '@/directives/scrollbar_directive/scrollbar.js';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import DtTabGroup from './TabGroup.vue';
import DtTab from './Tab.vue';

vi.mock('overlayscrollbars', () => {
  const OverlayScrollbarsMock = vi.fn().mockImplementation(() => ({
    destroy: vi.fn(),
    options: vi.fn(),
    elements: vi.fn(() => ({
      scrollbarVertical: { scrollbar: document.createElement('div') },
      scrollbarHorizontal: { scrollbar: document.createElement('div') },
    })),
  }));
  OverlayScrollbarsMock.plugin = vi.fn();
  return { OverlayScrollbars: OverlayScrollbarsMock, ClickScrollPlugin: vi.fn() };
});

const baseProps = { ariaLabel: 'Views', selected: 'p2' };

let mockProps = {};
let mockSlots = {};
let mockGlobal = {};

const tabs = () => ['1', '2', '3'].map(id => h(DtTab, { key: id, id, panelId: `p${id}` }, () => `Tab ${id}`));

describe('DtTabGroup overflow Tests', () => {
  let wrapper;
  let warn;
  // Restored in afterEach, so a failed assertion doesn't leave them on for the next test.
  let resizeObserver;
  let error;

  const updateWrapper = () => {
    wrapper = mount(DtTabGroup, {
      attachTo: document.body,
      props: { ...baseProps, ...mockProps },
      slots: { tabs, ...mockSlots },
      global: mockGlobal,
    });
  };

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('CSS', { registerProperty: vi.fn() });
    OverlayScrollbars.mockClear();
  });

  afterEach(() => {
    // Mounted with attachTo, so the next test's tabs aren't in the same document.
    wrapper?.unmount();
    wrapper = undefined;
    warn.mockRestore();
    error?.mockRestore();
    resizeObserver?.mockRestore();
    vi.unstubAllGlobals();
    mockProps = {};
    mockSlots = {};
    mockGlobal = {};
  });

  describe('Presentation Tests', () => {
    // `wrap` is today's markup: nothing of the scroll mode renders, and nothing observes sizes.
    it.each([undefined, 'wrap'])('renders the tablist as the group\'s first child when overflow is %s', overflow => {
      resizeObserver = vi.spyOn(globalThis, 'ResizeObserver');
      mockProps = { overflow };
      updateWrapper();

      expect([
        wrapper.element.firstElementChild.getAttribute('role'),
        wrapper.find('[data-qa="dt-tab-group-scroll"]').exists(),
        resizeObserver.mock.calls.length,
      ]).toEqual(['tablist', false, 0]);
    });

    // The wrap tablist's markup is a consumer contract: an added attribute or class is a change for every app.
    it.each([
      [undefined, 'horizontal', 'd-tablist d-tablist--horizontal-underline'],
      ['wrap', 'horizontal', 'd-tablist d-tablist--horizontal-underline'],
      [undefined, 'vertical', 'd-tablist d-tablist--vertical'],
      ['wrap', 'vertical', 'd-tablist d-tablist--vertical'],
    ])('renders the wrap tablist with today\'s attributes when overflow is %s, %s', (overflow, orientation, classes) => {
      mockProps = { overflow, orientation };
      updateWrapper();

      expect([...wrapper.element.firstElementChild.attributes].map(a => `${a.name}=${a.value}`))
        .toEqual([`class=${classes}`, 'role=tablist', 'aria-label=Views', `aria-orientation=${orientation}`]);
    });

    it('mounts scroll mode where ResizeObserver doesn\'t exist', () => {
      vi.stubGlobal('ResizeObserver', undefined);
      mockProps = { overflow: 'scroll' };

      expect(() => updateWrapper()).not.toThrow();
    });

    it('renders the tablist inside a scroll host and viewport when overflow is scroll', () => {
      mockProps = { overflow: 'scroll' };
      updateWrapper();

      const host = wrapper.find('[data-qa="dt-tab-group-scroll"]');
      const tablist = host.find('[data-qa="dt-tab-group-scroll-viewport"] > [role="tablist"]');
      expect([tablist.exists(), tablist.findAll(':scope > *').map(el => el.attributes('role'))])
        .toEqual([true, ['tab', 'tab', 'tab']]);
    });
  });

  describe('Interactivity Tests', () => {
    it('validates overflow against wrap, scroll and menu', () => {
      expect(['wrap', 'scroll', 'menu', 'other'].map(value => DtTabGroup.props.overflow.validator(value)))
        .toEqual([true, true, true, false]);
    });

    // The menu's DtDropdown needs the focus trap directive every Dialtone app installs; not the scrollbar's.
    it.each([undefined, 'wrap', 'scroll', 'menu'])('logs no warning without the scrollbar plugin when overflow is %s', overflow => {
      mockProps = { overflow };
      mockGlobal = { plugins: [DtFocustrapDirective] };
      updateWrapper();

      expect(warn).not.toHaveBeenCalled();
    });

    // Not at mount: started on a row that's already scrolled, the overlay scrollbar shows itself.
    it('starts the app\'s scrollbar directive on the first pointer over the row, shown on pointer movement', async () => {
      mockProps = { overflow: 'scroll' };
      mockGlobal = { plugins: [DtScrollbarDirective] };
      updateWrapper();
      const host = wrapper.find('[data-qa="dt-tab-group-scroll"]');
      const startedAtMount = OverlayScrollbars.mock.calls.length;

      await host.trigger('pointerenter');
      await host.trigger('pointerenter');

      const [[{ target }, options]] = OverlayScrollbars.mock.calls;
      expect([startedAtMount, OverlayScrollbars.mock.calls.length, target, options.scrollbars.autoHide])
        .toEqual([0, 1, wrapper.find('[data-qa="dt-tab-group-scroll-host"]').element, 'move']);
    });

    // The directive throws before it builds the overlay, for example when CSS.registerProperty fails for a reason
    // other than an already registered property.
    it('keeps the native scrollbar when the scrollbar directive fails to start', async () => {
      error = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubGlobal('CSS', { registerProperty: () => { throw new TypeError('invalid property descriptor'); } });
      mockProps = { overflow: 'scroll' };
      mockGlobal = { plugins: [DtScrollbarDirective] };
      updateWrapper();
      const host = wrapper.find('[data-qa="dt-tab-group-scroll"]');

      await host.trigger('pointerenter');

      expect([host.classes('d-tablist__scroll--overlay'), error.mock.calls.length]).toEqual([false, 1]);
    });

    it('doesn\'t start the scrollbar on a touch', async () => {
      mockProps = { overflow: 'scroll' };
      mockGlobal = { plugins: [DtScrollbarDirective] };
      updateWrapper();

      await wrapper.find('[data-qa="dt-tab-group-scroll"]').trigger('pointerenter', { pointerType: 'touch' });

      expect(OverlayScrollbars).not.toHaveBeenCalled();
    });

    it.each([
      ['the group unmounts', () => wrapper.unmount()],
      ['overflow changes to wrap', () => wrapper.setProps({ overflow: 'wrap' })],
    ])('stops the scrollbar when %s', async (_, change) => {
      mockProps = { overflow: 'scroll' };
      mockGlobal = { plugins: [DtScrollbarDirective] };
      updateWrapper();
      await wrapper.find('[data-qa="dt-tab-group-scroll"]').trigger('pointerenter');

      await change();

      expect(OverlayScrollbars.mock.results[0].value.destroy).toHaveBeenCalledTimes(1);
    });

    // The scroll branch's tablist repeats wrap's listeners.
    it.each([
      ['a click', tablist => tablist.find('#dt-tab-3').trigger('click')],
      ['Enter', tablist => tablist.trigger('keydown.enter')],
      ['Space', tablist => tablist.trigger('keydown.space')],
    ])('selects with %s in scroll mode', async (_, select) => {
      mockProps = { overflow: 'scroll' };
      updateWrapper();
      const tablist = wrapper.find('[role="tablist"]');
      document.getElementById('dt-tab-2').focus();
      await tablist.trigger('keydown.right');

      await select(tablist);

      expect([wrapper.emitted('before-change')[0][1], wrapper.emitted('change')[0][0].selected])
        .toEqual([{ selected: 'p3' }, 'p3']);
    });

    it.each([['home', 'dt-tab-1'], ['end', 'dt-tab-3']])('moves focus with %s in scroll mode, canceling its default', async (key, id) => {
      mockProps = { overflow: 'scroll' };
      updateWrapper();
      document.getElementById('dt-tab-2').focus();
      let keydownEvent;
      document.addEventListener('keydown', event => { keydownEvent = event; }, { once: true });

      await wrapper.find('[role="tablist"]').trigger(`keydown.${key}`);

      expect([document.activeElement.id, keydownEvent.defaultPrevented]).toEqual([id, true]);
    });

    it('warns once, and keeps the single row, when spread is set with an explicit overflow="wrap"', async () => {
      mockProps = { spread: 'grow', overflow: 'wrap' };
      updateWrapper();
      await wrapper.setProps({ selected: 'p3' });

      expect([warn.mock.calls.length, wrapper.find('[role="tablist"]').classes('d-tablist--spread-grow')])
        .toEqual([1, true]);
      expect(warn.mock.calls[0][0]).toContain('spread keeps one row');
    });

    it('doesn\'t warn when spread is set and overflow is unset', () => {
      mockProps = { spread: 'grow' };
      updateWrapper();

      expect(warn).not.toHaveBeenCalled();
    });
  });

  // jsdom has no layout: a 300px viewport over three 100px tabs, scrolled by the viewport's own offset.
  describe('Scroll position', () => {
    let offset;
    let scrollBy;

    const stubLayout = () => {
      offset = 0;
      scrollBy = vi.fn(function ({ left }) { offset += left; });
      HTMLElement.prototype.scrollBy = scrollBy;
      Object.defineProperty(HTMLElement.prototype, 'scrollLeft', { configurable: true, get: () => offset });
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
        if (this.dataset.qa === 'dt-tab-group-scroll-viewport') return { left: 0, right: 300, top: 0, bottom: 40 };
        const index = ['dt-tab-1', 'dt-tab-2', 'dt-tab-3'].indexOf(this.id);
        const left = index * 250 - offset;
        return index < 0 ? { left: 0, right: 0, top: 0, bottom: 0 } : { left, right: left + 100, top: 0, bottom: 40 };
      });
    };
    // The page's layout moves the row back to its start, resizing it (a container setting up its own scrollbar does).
    const clampToStart = viewport => {
      Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 280 });
      offset = 0;
      viewport.dispatchEvent(new Event('scroll'));
    };
    // Page code scrolls the row, its size unchanged: to its start, or to bring the first tab into view.
    const scrollTo = (viewport, position) => {
      offset = position;
      viewport.dispatchEvent(new Event('scroll'));
    };
    // The row's first measurement (the ResizeObserver's first delivery): before it, the layout is still settling.
    let observers;
    const stubObserver = () => {
      observers = [];
      vi.stubGlobal('ResizeObserver', class {
        constructor (callback) { this.callback = callback; observers.push(this); }
        observe () {}
        unobserve () {}
        disconnect () {}
      });
    };
    const measure = () => observers.forEach(observer => observer.callback([]));

    beforeEach(stubLayout);

    afterEach(() => {
      delete HTMLElement.prototype.scrollBy;
      delete HTMLElement.prototype.scrollLeft;
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it('brings the selected tab back when the row is moved before its first measurement', () => {
      stubObserver();
      mockProps = { overflow: 'scroll', selected: 'p3' };
      updateWrapper();
      const viewport = wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]').element;

      // A container setting up its own scrollbar moves the row into its wrapper, which resets the scroll position.
      scrollTo(viewport, 0);

      expect([scrollBy.mock.calls.length, offset > 0]).toEqual([2, true]);
    });

    it('brings the selected tab back when the page\'s layout moves the row', () => {
      mockProps = { overflow: 'scroll', selected: 'p3' };
      updateWrapper();
      const viewport = wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]').element;

      clampToStart(viewport);

      expect([scrollBy.mock.calls.length, offset > 0]).toEqual([2, true]);
    });

    it('leaves the row where page code sets its scroll position', () => {
      stubObserver();
      mockProps = { overflow: 'scroll', selected: 'p3' };
      updateWrapper();
      const viewport = wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]').element;
      measure();

      scrollTo(viewport, 0);

      expect([scrollBy.mock.calls.length, offset]).toEqual([1, 0]);
    });

    it('leaves the row where scrollIntoView on another tab puts it', () => {
      stubObserver();
      mockProps = { overflow: 'scroll', selected: 'p3' };
      updateWrapper();
      const viewport = wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]').element;
      measure();
      HTMLElement.prototype.scrollIntoView = function () {
        scrollTo(viewport, ['dt-tab-1', 'dt-tab-2', 'dt-tab-3'].indexOf(this.id) * 250);
      };

      document.getElementById('dt-tab-2').scrollIntoView();

      delete HTMLElement.prototype.scrollIntoView;
      expect([scrollBy.mock.calls.length, offset]).toEqual([1, 250]);
    });

    it('leaves the row where the reader scrolled it', () => {
      mockProps = { overflow: 'scroll', selected: 'p3' };
      updateWrapper();
      const viewport = wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]').element;

      viewport.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      clampToStart(viewport);

      expect(scrollBy.mock.calls.length).toBe(1);
    });
  });

  // Invariant: arrow-key focus reveals the focused tab whole, after any scroll source. jsdom has no layout: a 300px
  // viewport with 48px scroll padding over three 100px tabs, 110px apart, scrolled by the viewport's own offset.
  describe('Focus reveal', () => {
    let offset;
    let scrollBy;
    let viewWidth;

    beforeEach(() => {
      offset = 0;
      viewWidth = 300;
      scrollBy = vi.fn(function ({ left }) { offset += left; });
      HTMLElement.prototype.scrollBy = scrollBy;
      Object.defineProperty(HTMLElement.prototype, 'scrollLeft', { configurable: true, get: () => offset });
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
        if (this.dataset.qa === 'dt-tab-group-scroll-viewport') return { left: 0, right: viewWidth, top: 0, bottom: 40 };
        const index = ['dt-tab-1', 'dt-tab-2', 'dt-tab-3'].indexOf(this.id);
        const left = index * 110 - offset;
        return index < 0
          ? { left: 0, right: 0, top: 0, bottom: 0 }
          : { left, right: left + 100, top: 0, bottom: 40, width: 100, height: 40 };
      });
      const computed = window.getComputedStyle;
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
        const style = computed(el, pseudo);
        if (el.dataset?.qa !== 'dt-tab-group-scroll-viewport') return style;
        return { ...style, direction: 'ltr', scrollPaddingInlineStart: '48px', scrollPaddingBlockStart: '48px' };
      });
    });

    afterEach(() => {
      delete HTMLElement.prototype.scrollBy;
      delete HTMLElement.prototype.scrollLeft;
      // jsdom has no animate: the indicator test stubs it.
      delete HTMLElement.prototype.animate;
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    // Stands in for ResizeObserver; resize() reports a new viewport width to every observer.
    const stubResizeObserver = () => {
      const observers = [];
      vi.stubGlobal('ResizeObserver', class {
        constructor (callback) { this.callback = callback; observers.push(this); }
        observe () {}
        unobserve () {}
        disconnect () {}
      });
      return width => {
        viewWidth = width;
        observers.forEach(observer => observer.callback([]));
      };
    };

    // Tab 2 is selected; Right moves focus to tab 3, which the group scrolls 68px into view, leaving tab 2 in view.
    const arrowToTab3 = async () => {
      mockProps = { overflow: 'scroll', selected: 'p2' };
      updateWrapper();
      const viewport = wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]').element;
      document.getElementById('dt-tab-2').focus();
      await wrapper.find('[role="tablist"]').trigger('keydown.right');
      return viewport;
    };

    it('keeps the focused tab in view after the scroll the group made for it', async () => {
      const viewport = await arrowToTab3();

      viewport.dispatchEvent(new Event('scroll'));

      expect(offset).toBe(68);
    });

    it('brings the focused tab back when the page\'s layout moves the row', async () => {
      const viewport = await arrowToTab3();
      viewport.dispatchEvent(new Event('scroll'));

      // The layout resizes the row and moves it back to its start.
      Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 280 });
      offset = 0;
      viewport.dispatchEvent(new Event('scroll'));

      expect(offset).toBe(68);
    });

    // A narrower viewport cuts off focused tab 3 while selected tab 2 stays in view: focus wins.
    it('keeps the focused tab whole when the viewport narrows', async () => {
      const resize = stubResizeObserver();
      const viewport = await arrowToTab3();
      viewport.dispatchEvent(new Event('scroll'));

      resize(200);

      // Tab 3 spans 220 to 320 unscrolled: whole in a 200px viewport with 48px of padding from an offset of 168.
      expect(offset).toBe(168);
    });

    // In a navigation group the tabs are links, with no tab role: focus still wins.
    it('keeps the focused link whole when the viewport narrows, in a navigation group', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const resize = stubResizeObserver();
      mockProps = { overflow: 'scroll', navigation: true, selected: '2' };
      updateWrapper();
      const viewport = wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]').element;
      document.getElementById('dt-tab-2').focus();
      await wrapper.find('#dt-tab-2').trigger('keydown.right');
      viewport.dispatchEvent(new Event('scroll'));

      resize(200);

      expect(offset).toBe(168);
    });

    // As a click's slide: the row scrolls the new tab into view first, so the slide starts where the old tab is then.
    // Tab 3 (220 to 320) scrolls 68px into view; tab 1 then spans -68 to 32, so the slide covers 220px.
    it('slides the indicator from where the old tab is after the scroll, in a navigation group', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const animate = vi.fn(() => ({ cancel: vi.fn() }));
      HTMLElement.prototype.animate = animate;
      mockProps = { overflow: 'scroll', navigation: true, selected: '1' };
      updateWrapper();

      await wrapper.setProps({ selected: '3' });
      await nextTick();

      expect(animate.mock.calls.map(([frames]) => frames[0].translate).filter(Boolean)).toEqual(['-220px 0']);
    });

    // The reader scrolled the focused tab away: that scroll is deliberate, and a resize leaves it.
    it('leaves the row where the reader scrolled it when a resize follows, with a clicked tab focused', async () => {
      const resize = stubResizeObserver();
      mockProps = { overflow: 'scroll', selected: 'p2' };
      updateWrapper();
      const viewport = wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]').element;
      document.getElementById('dt-tab-3').click();
      await nextTick();
      viewport.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      offset = 0;
      viewport.dispatchEvent(new Event('scroll'));
      const scrolls = scrollBy.mock.calls.length;

      resize(280);

      expect([document.activeElement.id, scrollBy.mock.calls.length, offset]).toEqual(['dt-tab-3', scrolls, 0]);
    });

    // Focus can land on a tab that's already whole without the group scrolling: page code focusing it, Shift+Tab back
    // to it, a click on a disabled tab. In a 400px viewport tab 3 (220 to 320) is whole; narrowed to 280 it isn't, and
    // it's whole again from an offset of 88.
    it('keeps a tab whole on a resize when focus landed on it without a scroll', () => {
      viewWidth = 400;
      const resize = stubResizeObserver();
      mockProps = { overflow: 'scroll', selected: 'p2' };
      updateWrapper();

      document.getElementById('dt-tab-3').focus();
      resize(280);

      expect(offset).toBe(88);
    });

    // A tab given its own role isn't a tab to the row: focus on it doesn't hold the row, as on staging.
    it('doesn\'t hold the row for a focused tab given another role', () => {
      viewWidth = 400;
      const resize = stubResizeObserver();
      mockProps = { overflow: 'scroll', selected: 'p2' };
      mockSlots = {
        tabs: () => ['1', '2', '3'].map(id => h(DtTab, { key: id, id, panelId: `p${id}`, role: id === '3' ? 'link' : undefined }, () => `Tab ${id}`)),
      };
      updateWrapper();

      document.getElementById('dt-tab-3').focus();
      resize(280);

      expect(offset).toBe(0);
    });

    it('keeps a clicked disabled tab whole on a resize', () => {
      viewWidth = 400;
      const resize = stubResizeObserver();
      mockProps = { overflow: 'scroll', selected: 'p2' };
      mockSlots = {
        tabs: () => ['1', '2', '3'].map(id => h(DtTab, { key: id, id, panelId: `p${id}`, disabled: id === '3' }, () => `Tab ${id}`)),
      };
      updateWrapper();
      const tab3 = document.getElementById('dt-tab-3');

      // A browser focuses the tab on the click; the group selects nothing and scrolls nothing.
      tab3.focus();
      tab3.click();
      resize(280);

      expect([wrapper.emitted('change'), offset]).toEqual([undefined, 88]);
    });
  });

  describe('Accessibility Tests', () => {
    // In scroll mode an uncanceled arrow key would also scroll the viewport natively; in wrap it stays as today.
    it.each([['scroll', true], [undefined, false]])('cancels the arrow key\'s default when overflow is %s: %s', async (overflow, canceled) => {
      mockProps = { overflow };
      updateWrapper();
      document.getElementById('dt-tab-2').focus();
      let keydownEvent;
      document.addEventListener('keydown', event => { keydownEvent = event; }, { once: true });

      await wrapper.find('[role="tablist"]').trigger('keydown.right');

      expect(keydownEvent.defaultPrevented).toBe(canceled);
    });

    it('server-renders and hydrates the scroll mode without a mismatch', async () => {
      const app = () => createSSRApp({ render: () => h(DtTabGroup, { ...baseProps, overflow: 'scroll' }, { tabs }) });
      const html = await renderToString(app());
      const container = document.createElement('div');
      container.innerHTML = html;
      document.body.appendChild(container);

      const client = app();
      client.mount(container);

      expect(warn.mock.calls.filter(([message]) => /hydration/i.test(message))).toEqual([]);
      client.unmount();
      container.remove();
    });
  });
});
