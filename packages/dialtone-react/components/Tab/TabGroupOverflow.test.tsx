import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { OverlayScrollbars } from 'overlayscrollbars';
import { DtScrollbarProvider } from '../../common/scrollbar';
import { DtTab } from './Tab';
import { DtTabGroup, type DtTabGroupProps } from './TabGroup';
import type { TabOrientation, TabOverflow } from './TabsConstants';

vi.mock('overlayscrollbars', () => {
  const OverlayScrollbarsMock = vi.fn().mockImplementation(() => ({
    destroy: vi.fn(),
    options: vi.fn(),
    elements: vi.fn(() => ({
      scrollbarVertical: { scrollbar: document.createElement('div') },
      scrollbarHorizontal: { scrollbar: document.createElement('div') },
    })),
  }));
  return { OverlayScrollbars: Object.assign(OverlayScrollbarsMock, { plugin: vi.fn() }), ClickScrollPlugin: vi.fn() };
});

const baseProps: DtTabGroupProps = { ariaLabel: 'Views', selected: 'p2' };

const tabs = (disabledId?: string) => ['1', '2', '3'].map(id => (
  <DtTab key={id} id={id} panelId={`p${id}`} disabled={id === disabledId}>{`Tab ${id}`}</DtTab>
));

const ui = (props: DtTabGroupProps = {}, { scrollbar = false } = {}) => {
  const group = <DtTabGroup {...baseProps} tabs={tabs()} {...props} />;
  return scrollbar ? <DtScrollbarProvider>{group}</DtScrollbarProvider> : group;
};

const tabEl = (id: string) => screen.getByRole('tab', { name: `Tab ${id}` });
const tablistEl = () => screen.getByRole('tablist');
const viewportEl = () => screen.getByTestId('dt-tab-group-scroll-viewport');
const focus = (el: HTMLElement) => act(() => { el.focus(); });
const scrolled = (el: HTMLElement) => act(() => { el.dispatchEvent(new Event('scroll')); });

// What the OverlayScrollbars mock was called with: the options' autoHide, and the target element.
const scrollbarCalls = () => vi.mocked(OverlayScrollbars).mock.calls as unknown as
  Array<[{ target: HTMLElement }, { scrollbars: { autoHide: string } }]>;

describe('DtTabGroup overflow Tests', () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('CSS', { registerProperty: vi.fn() });
    vi.mocked(OverlayScrollbars).mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Presentation Tests', () => {
    // `wrap` is today's markup: nothing of the scroll mode renders, and nothing observes sizes.
    it.each([undefined, 'wrap'] as const)('renders the tablist as the group\'s first child when overflow is %s', overflow => {
      const resizeObserver = vi.fn();
      vi.stubGlobal('ResizeObserver', class {
        constructor () { resizeObserver(); }
        observe () {}
        unobserve () {}
        disconnect () {}
      });
      render(ui({ overflow }));

      expect([
        screen.getByTestId('dt-tab-group').firstElementChild?.getAttribute('role'),
        screen.queryByTestId('dt-tab-group-scroll') !== null,
        resizeObserver.mock.calls.length,
      ]).toEqual(['tablist', false, 0]);
    });

    // The wrap tablist's markup is a consumer contract: an added attribute or class is a change for every app.
    const wrapCases: Array<[TabOverflow | undefined, TabOrientation, string]> = [
      [undefined, 'horizontal', 'd-tablist d-tablist--horizontal-underline'],
      ['wrap', 'horizontal', 'd-tablist d-tablist--horizontal-underline'],
      [undefined, 'vertical', 'd-tablist d-tablist--vertical'],
      ['wrap', 'vertical', 'd-tablist d-tablist--vertical'],
    ];
    it.each(wrapCases)('renders the wrap tablist with today\'s attributes when overflow is %s, %s', (overflow, orientation, classes) => {
      render(ui({ overflow, orientation }));

      expect([...tablistEl().attributes].map(a => `${a.name}=${a.value}`))
        .toEqual([`class=${classes}`, 'role=tablist', 'aria-label=Views', `aria-orientation=${orientation}`]);
    });

    it('mounts scroll mode where ResizeObserver doesn\'t exist', () => {
      vi.stubGlobal('ResizeObserver', undefined);

      expect(() => render(ui({ overflow: 'scroll' }))).not.toThrow();
    });

    it('renders the tablist inside a scroll host and viewport when overflow is scroll', () => {
      render(ui({ overflow: 'scroll' }));

      const host = screen.getByTestId('dt-tab-group-scroll');
      const viewport = within(host).getByTestId('dt-tab-group-scroll-viewport');
      const tablist = within(viewport).getByRole('tablist');
      expect([tablist.parentElement === viewport, [...tablist.children].map(el => el.getAttribute('role'))])
        .toEqual([true, ['tab', 'tab', 'tab']]);
    });
  });

  describe('Interactivity Tests', () => {
    it('validates overflow against wrap, scroll and menu', () => {
      // The prop is a literal union, so the type is the validator; what the group does with a value is the behaviour.
      const modeOf = (overflow: TabOverflow) => {
        const { unmount } = render(ui({ overflow }));
        const mode = screen.queryByTestId('dt-tab-group-scroll')
          ? 'scroll'
          : (tablistEl().classList.contains('d-tablist--overflow-menu') ? 'menu' : 'wrap');
        unmount();
        return mode;
      };

      expect([
        modeOf('wrap'),
        modeOf('scroll'),
        modeOf('menu'),
        // @ts-expect-error 'other' isn't one of the overflow modes; the group ignores it and keeps wrap's markup.
        modeOf('other'),
      ]).toEqual(['wrap', 'scroll', 'menu', 'wrap']);
    });

    it.each([undefined, 'wrap', 'scroll', 'menu'] as const)('logs no warning without the scrollbar plugin when overflow is %s', overflow => {
      render(ui({ overflow }));

      expect(warn).not.toHaveBeenCalled();
    });

    // Not at mount: started on a row that's already scrolled, the overlay scrollbar shows itself.
    it('starts the app\'s scrollbar directive on the first pointer over the row, shown on pointer movement', () => {
      render(ui({ overflow: 'scroll' }, { scrollbar: true }));
      const host = screen.getByTestId('dt-tab-group-scroll');
      const startedAtMount = scrollbarCalls().length;

      fireEvent.pointerEnter(host);
      fireEvent.pointerEnter(host);

      const [[{ target }, options]] = scrollbarCalls();
      expect([startedAtMount, scrollbarCalls().length, target, options.scrollbars.autoHide])
        .toEqual([0, 1, screen.getByTestId('dt-tab-group-scroll-host'), 'move']);
    });

    // The directive throws before it builds the overlay, for example when CSS.registerProperty fails for a reason
    // other than an already registered property.
    it('keeps the native scrollbar when the scrollbar directive fails to start', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubGlobal('CSS', { registerProperty: () => { throw new TypeError('invalid property descriptor'); } });
      render(ui({ overflow: 'scroll' }, { scrollbar: true }));
      const host = screen.getByTestId('dt-tab-group-scroll');

      fireEvent.pointerEnter(host);

      // React also logs the error an error boundary catches; the group's own message is the one that matters.
      const failures = error.mock.calls.filter(([message]) => String(message).includes('failed to start'));
      expect([host.classList.contains('d-tablist__scroll--overlay'), failures.length]).toEqual([false, 1]);
    });

    it('doesn\'t start the scrollbar on a touch', () => {
      render(ui({ overflow: 'scroll' }, { scrollbar: true }));

      // jsdom's pointer events carry no pointerType; React derives pointerenter from the pointerover that carries it.
      const pointerOver = new MouseEvent('pointerover', { bubbles: true });
      Object.defineProperty(pointerOver, 'pointerType', { value: 'touch' });
      act(() => { screen.getByTestId('dt-tab-group-scroll').dispatchEvent(pointerOver); });

      expect(OverlayScrollbars).not.toHaveBeenCalled();
    });

    const stopCases: Array<[string, (result: ReturnType<typeof render>) => void]> = [
      ['the group unmounts', result => result.unmount()],
      ['overflow changes to wrap', result => result.rerender(ui({ overflow: 'wrap' }, { scrollbar: true }))],
    ];
    it.each(stopCases)('stops the scrollbar when %s', (_, change) => {
      const result = render(ui({ overflow: 'scroll' }, { scrollbar: true }));
      fireEvent.pointerEnter(screen.getByTestId('dt-tab-group-scroll'));

      change(result);

      expect(vi.mocked(OverlayScrollbars).mock.results[0].value.destroy).toHaveBeenCalledTimes(1);
    });

    // The scroll branch's tablist repeats wrap's listeners.
    const selectCases: Array<[string, (user: UserEvent) => Promise<void>]> = [
      ['a click', user => user.click(tabEl('3'))],
      ['Enter', user => user.keyboard('{Enter}')],
      ['Space', user => user.keyboard(' ')],
    ];
    it.each(selectCases)('selects with %s in scroll mode', async (_, select) => {
      const user = userEvent.setup();
      const onBeforeChange = vi.fn();
      const onChange = vi.fn();
      render(ui({ overflow: 'scroll', onBeforeChange, onChange }));
      focus(tabEl('2'));
      await user.keyboard('{ArrowRight}');

      await select(user);

      expect([onBeforeChange.mock.calls[0][1], onChange.mock.calls[0][0].selected])
        .toEqual([{ selected: 'p3' }, 'p3']);
    });

    it.each([['home', 'dt-tab-1'], ['end', 'dt-tab-3']])('moves focus with %s in scroll mode, canceling its default', async (key, id) => {
      const user = userEvent.setup();
      render(ui({ overflow: 'scroll' }));
      focus(tabEl('2'));
      let keydownEvent: KeyboardEvent | undefined;
      document.addEventListener('keydown', event => { keydownEvent = event; }, { once: true });

      await user.keyboard(`{${key === 'home' ? 'Home' : 'End'}}`);

      expect([document.activeElement?.id, keydownEvent?.defaultPrevented]).toEqual([id, true]);
    });

    it('warns once, and keeps the single row, when spread is set with an explicit overflow="wrap"', () => {
      const props: DtTabGroupProps = { spread: 'grow', overflow: 'wrap' };
      const { rerender } = render(<StrictMode>{ui(props)}</StrictMode>);
      rerender(<StrictMode>{ui({ ...props, selected: 'p3' })}</StrictMode>);

      expect([warn.mock.calls.length, tablistEl().classList.contains('d-tablist--spread-grow')])
        .toEqual([1, true]);
      expect(String(warn.mock.calls[0][0])).toContain('spread keeps one row');
    });

    it('doesn\'t warn when spread is set and overflow is unset', () => {
      render(ui({ spread: 'grow' }));

      expect(warn).not.toHaveBeenCalled();
    });
  });

  // Stands in for layout, which jsdom has none of: a 300px viewport over three 100px tabs spaced `spacing` apart,
  // scrolled by the viewport's own offset.
  interface Layout {
    offset: number;
    viewWidth: number;
    scrollBy: ReturnType<typeof vi.fn>;
  }
  const stubLayout = (spacing: number, viewWidth = 300): Layout => {
    const layout: Layout = {
      offset: 0,
      viewWidth,
      scrollBy: vi.fn((options: ScrollToOptions) => { layout.offset += options.left ?? 0; }),
    };
    Object.defineProperty(HTMLElement.prototype, 'scrollBy', {
      configurable: true, writable: true, value: layout.scrollBy,
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollLeft', { configurable: true, get: () => layout.offset });
    const rect = (left: number, right: number) => (
      { left, right, top: 0, bottom: 40, width: right - left, height: 40 } as DOMRect
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.dataset.qa === 'dt-tab-group-scroll-viewport') return rect(0, layout.viewWidth);
      const index = ['dt-tab-1', 'dt-tab-2', 'dt-tab-3'].indexOf(this.id);
      const left = index * spacing - layout.offset;
      return index < 0 ? rect(0, 0) : rect(left, left + 100);
    });
    return layout;
  };
  const restoreLayout = () => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollBy');
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollLeft');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  };

  // Stands in for ResizeObserver; `deliver` reports to every observer, after the test changed the layout.
  const stubObserver = () => {
    const observers: Array<{ callback: () => void }> = [];
    vi.stubGlobal('ResizeObserver', class {
      callback: () => void;
      constructor (callback: () => void) { this.callback = callback; observers.push(this); }
      observe () {}
      unobserve () {}
      disconnect () {}
    });
    return () => act(() => observers.forEach(observer => observer.callback()));
  };

  // jsdom has no layout: a 300px viewport over three 100px tabs, scrolled by the viewport's own offset.
  describe('Scroll position', () => {
    let layout: Layout;

    // The page's layout moves the row back to its start, resizing it (a container setting up its own scrollbar does).
    const clampToStart = (viewport: HTMLElement) => {
      Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 280 });
      layout.offset = 0;
      scrolled(viewport);
    };
    // Page code scrolls the row, its size unchanged: to its start, or to bring the first tab into view.
    const scrollTo = (viewport: HTMLElement, position: number) => {
      layout.offset = position;
      scrolled(viewport);
    };

    beforeEach(() => { layout = stubLayout(250); });

    afterEach(restoreLayout);

    it('brings the selected tab back when the row is moved before its first measurement', () => {
      stubObserver();
      render(ui({ overflow: 'scroll', selected: 'p3' }));

      // A container setting up its own scrollbar moves the row into its wrapper, which resets the scroll position.
      scrollTo(viewportEl(), 0);

      expect([layout.scrollBy.mock.calls.length, layout.offset > 0]).toEqual([2, true]);
    });

    it('brings the selected tab back when the page\'s layout moves the row', () => {
      render(ui({ overflow: 'scroll', selected: 'p3' }));

      clampToStart(viewportEl());

      expect([layout.scrollBy.mock.calls.length, layout.offset > 0]).toEqual([2, true]);
    });

    it('leaves the row where page code sets its scroll position', () => {
      const measure = stubObserver();
      render(ui({ overflow: 'scroll', selected: 'p3' }));
      measure();

      scrollTo(viewportEl(), 0);

      expect([layout.scrollBy.mock.calls.length, layout.offset]).toEqual([1, 0]);
    });

    it('leaves the row where scrollIntoView on another tab puts it', () => {
      const measure = stubObserver();
      render(ui({ overflow: 'scroll', selected: 'p3' }));
      const viewport = viewportEl();
      measure();
      HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
        scrollTo(viewport, ['dt-tab-1', 'dt-tab-2', 'dt-tab-3'].indexOf(this.id) * 250);
      };

      tabEl('2').scrollIntoView();

      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
      expect([layout.scrollBy.mock.calls.length, layout.offset]).toEqual([1, 250]);
    });

    it('leaves the row where the reader scrolled it', () => {
      render(ui({ overflow: 'scroll', selected: 'p3' }));
      const viewport = viewportEl();

      viewport.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      clampToStart(viewport);

      expect(layout.scrollBy.mock.calls.length).toBe(1);
    });
  });

  // Invariant: arrow-key focus reveals the focused tab whole, after any scroll source. jsdom has no layout: a 300px
  // viewport with 48px scroll padding over three 100px tabs, 110px apart, scrolled by the viewport's own offset.
  describe('Focus reveal', () => {
    let layout: Layout;

    beforeEach(() => {
      layout = stubLayout(110);
      const computed = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
        const style = computed(el, pseudo);
        if (!(el instanceof HTMLElement) || el.dataset.qa !== 'dt-tab-group-scroll-viewport') return style;
        return { ...style, direction: 'ltr', scrollPaddingInlineStart: '48px', scrollPaddingBlockStart: '48px' };
      });
    });

    afterEach(restoreLayout);

    // Tab 2 is selected; Right moves focus to tab 3, which the group scrolls 68px into view, leaving tab 2 in view.
    const arrowToTab3 = async () => {
      const user = userEvent.setup();
      render(ui({ overflow: 'scroll', selected: 'p2' }));
      const viewport = viewportEl();
      focus(tabEl('2'));
      await user.keyboard('{ArrowRight}');
      return viewport;
    };

    it('keeps the focused tab in view after the scroll the group made for it', async () => {
      const viewport = await arrowToTab3();

      scrolled(viewport);

      expect(layout.offset).toBe(68);
    });

    it('brings the focused tab back when the page\'s layout moves the row', async () => {
      const viewport = await arrowToTab3();
      scrolled(viewport);

      // The layout resizes the row and moves it back to its start.
      Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 280 });
      layout.offset = 0;
      scrolled(viewport);

      expect(layout.offset).toBe(68);
    });

    // A narrower viewport cuts off focused tab 3 while selected tab 2 stays in view: focus wins.
    it('keeps the focused tab whole when the viewport narrows', async () => {
      const resize = stubObserver();
      const viewport = await arrowToTab3();
      scrolled(viewport);

      layout.viewWidth = 200;
      resize();

      // Tab 3 spans 220 to 320 unscrolled: whole in a 200px viewport with 48px of padding from an offset of 168.
      expect(layout.offset).toBe(168);
    });

    // In a navigation group the tabs are links, with no tab role: focus still wins.
    it('keeps the focused link whole when the viewport narrows, in a navigation group', async () => {
      const user = userEvent.setup();
      const resize = stubObserver();
      const linkTabs = ['1', '2', '3'].map(id => <DtTab key={id} id={id} href={`#${id}`}>{`Tab ${id}`}</DtTab>);
      render(ui({ overflow: 'scroll', navigation: true, selected: '2', tabs: linkTabs }));
      const viewport = viewportEl();
      focus(document.getElementById('dt-tab-2') as HTMLElement);
      await user.keyboard('{ArrowRight}');
      scrolled(viewport);

      layout.viewWidth = 200;
      resize();

      expect(layout.offset).toBe(168);
    });

    // As a click's slide: the row scrolls the new tab into view first, so the slide starts where the old tab is then.
    // Tab 3 (220 to 320) scrolls 68px into view; tab 1 then spans -68 to 32, so the slide covers 220px.
    it('slides the indicator from where the old tab is after the scroll, in a navigation group', () => {
      const animate = vi.fn((_frames: Keyframe[]) => ({ cancel: vi.fn() }));
      Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, writable: true, value: animate });
      const { rerender } = render(ui({ overflow: 'scroll', navigation: true, selected: '1' }));

      rerender(ui({ overflow: 'scroll', navigation: true, selected: '3' }));

      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
      expect(animate.mock.calls.map(([frames]) => frames[0].translate).filter(Boolean)).toEqual(['-220px 0']);
    });

    // A tab given its own role isn't a tab to the row: focus on it doesn't hold the row, as on staging.
    it('doesn\'t hold the row for a focused tab given another role', () => {
      layout.viewWidth = 400;
      const resize = stubObserver();
      const ownRoleTabs = ['1', '2', '3'].map(id => (
        <DtTab key={id} id={id} panelId={`p${id}`} {...(id === '3' && { role: 'link' })}>{`Tab ${id}`}</DtTab>
      ));
      render(ui({ overflow: 'scroll', selected: 'p2', tabs: ownRoleTabs }));

      focus(document.getElementById('dt-tab-3') as HTMLElement);
      layout.viewWidth = 280;
      resize();

      expect(layout.offset).toBe(0);
    });

    // The reader scrolled the focused tab away: that scroll is deliberate, and a resize leaves it.
    it('leaves the row where the reader scrolled it when a resize follows, with a clicked tab focused', () => {
      const resize = stubObserver();
      render(ui({ overflow: 'scroll', selected: 'p2' }));
      const viewport = viewportEl();
      act(() => tabEl('3').click());
      viewport.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      layout.offset = 0;
      scrolled(viewport);
      const scrolls = layout.scrollBy.mock.calls.length;

      layout.viewWidth = 280;
      resize();

      expect([document.activeElement?.id, layout.scrollBy.mock.calls.length, layout.offset])
        .toEqual(['dt-tab-3', scrolls, 0]);
    });

    // Focus can land on a tab that's already whole without the group scrolling: page code focusing it, Shift+Tab back
    // to it, a click on a disabled tab. In a 400px viewport tab 3 (220 to 320) is whole; narrowed to 280 it isn't, and
    // it's whole again from an offset of 88.
    it('keeps a tab whole on a resize when focus landed on it without a scroll', () => {
      layout.viewWidth = 400;
      const resize = stubObserver();
      render(ui({ overflow: 'scroll', selected: 'p2' }));

      focus(tabEl('3'));
      layout.viewWidth = 280;
      resize();

      expect(layout.offset).toBe(88);
    });

    it('keeps a clicked disabled tab whole on a resize', () => {
      layout.viewWidth = 400;
      const resize = stubObserver();
      const onChange = vi.fn();
      render(ui({ overflow: 'scroll', selected: 'p2', tabs: tabs('3'), onChange }));
      const tab3 = tabEl('3');

      // A browser focuses the tab on the click; the group selects nothing and scrolls nothing.
      focus(tab3);
      act(() => tab3.click());
      layout.viewWidth = 280;
      resize();

      expect([onChange.mock.calls.length, layout.offset]).toEqual([0, 88]);
    });
  });

  describe('Accessibility Tests', () => {
    // In scroll mode an uncanceled arrow key would also scroll the viewport natively; in wrap it stays as today.
    it.each([['scroll', true], [undefined, false]] as const)('cancels the arrow key\'s default when overflow is %s: %s', async (overflow, canceled) => {
      const user = userEvent.setup();
      render(ui({ overflow }));
      focus(tabEl('2'));
      let keydownEvent: KeyboardEvent | undefined;
      document.addEventListener('keydown', event => { keydownEvent = event; }, { once: true });

      await user.keyboard('{ArrowRight}');

      expect(keydownEvent?.defaultPrevented).toBe(canceled);
    });

    it('server-renders and hydrates the scroll mode without a mismatch', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const recoverable: unknown[] = [];
      const html = renderToString(ui({ overflow: 'scroll' }));
      const container = document.createElement('div');
      container.innerHTML = html;
      document.body.appendChild(container);

      let root: ReturnType<typeof hydrateRoot> | undefined;
      await act(async () => {
        root = hydrateRoot(container, ui({ overflow: 'scroll' }), { onRecoverableError: e => recoverable.push(e) });
      });

      expect([
        recoverable,
        error.mock.calls.filter(([message]) => /hydrat/i.test(String(message))),
        within(container).getByTestId('dt-tab-group-scroll').isConnected,
      ]).toEqual([[], [], true]);
      act(() => root?.unmount());
      container.remove();
    });
  });
});
