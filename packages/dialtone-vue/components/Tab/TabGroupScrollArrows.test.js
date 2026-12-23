import { mount } from '@vue/test-utils';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { OverlayScrollbars } from 'overlayscrollbars';
import {
  DtIconChevronDown, DtIconChevronLeft, DtIconChevronRight, DtIconChevronUp,
} from '@dialpad/dialtone-icons/vue';
import { DtScrollbarDirective } from '@/directives/scrollbar_directive/scrollbar.js';
import { DtButton } from '../Button';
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

const IDS = ['1', '2', '3', '4', '5'];
const baseProps = { ariaLabel: 'Views', selected: 'p1', overflow: 'scroll', showOverflowArrows: true };
const tabs = () => IDS.map(id => h(DtTab, { key: id, id, panelId: `p${id}` }, () => `Tab ${id}`));

let mockProps = {};
let mockGlobal = {};

describe('DtTabGroup overflow arrows Tests', () => {
  let wrapper;
  let warn;

  // The arrows render after mount, so one more tick.
  const updateWrapper = async () => {
    wrapper = mount(DtTabGroup, {
      attachTo: document.body,
      props: { ...baseProps, ...mockProps },
      slots: { tabs },
      global: mockGlobal,
    });
    await nextTick();
  };

  const root = () => wrapper.find('[data-qa="dt-tab-group-scroll"]');
  const viewport = () => wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]');
  const arrowWrap = edge => wrapper.find(`[data-qa="dt-tab-group-scroll-arrow-${edge}"]`);
  const arrow = edge => wrapper.find(`[data-qa="dt-tab-group-scroll-arrow-${edge}"] [data-qa="dt-button"]`);

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('CSS', { registerProperty: vi.fn() });
    OverlayScrollbars.mockClear();
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    // jsdom has neither; a test that needs one assigns it.
    delete HTMLElement.prototype.scrollBy;
    delete HTMLElement.prototype.scrollTo;
    mockProps = {};
    mockGlobal = {};
  });

  describe('Presentation Tests', () => {
    // Without the prop the scroll mode's markup is what it was: a consumer contract.
    it('adds no element or class when showOverflowArrows is unset', async () => {
      mockProps = { showOverflowArrows: undefined };
      await updateWrapper();

      expect([root().classes(), root().element.children.length]).toEqual([['d-tablist__scroll'], 1]);
    });

    it.each([undefined, 'wrap'])('renders no arrows and warns once when overflow is %s', async overflow => {
      mockProps = { overflow };
      await updateWrapper();

      expect([wrapper.findAll('[data-qa^="dt-tab-group-scroll-arrow"]').length, warn.mock.calls.length])
        .toEqual([0, 1]);
      expect(warn.mock.calls[0][0]).toContain('showOverflowArrows needs overflow="scroll"');
    });

    it.each([
      ['horizontal', 'left and right', DtIconChevronLeft, DtIconChevronRight],
      ['vertical', 'up and down', DtIconChevronUp, DtIconChevronDown],
    ])('shows chevrons for a %s row: %s', async (orientation, _, startIcon, endIcon) => {
      mockProps = { orientation };
      await updateWrapper();

      expect([arrow('start').findComponent(startIcon).exists(), arrow('end').findComponent(endIcon).exists()])
        .toEqual([true, true]);
    });

    // Muted in an inverted group too: its tabs are.
    it.each([
      [{ size: 100 }, 'd-tablist__scroll--xs'],
      [{ size: 'xl', inverted: true }, 'd-tablist__scroll--xl'],
    ])('gives muted arrows the group\'s size for %o', async (props, sizeClass) => {
      mockProps = props;
      await updateWrapper();

      const button = arrowWrap('start').findComponent(DtButton);
      expect([root().classes().includes(sizeClass), button.props('size'), button.props('kind')])
        .toEqual([true, props.size, 'muted']);
    });

    // DtButton has no "default" size; the legacy tab size is the middle one.
    it('gives the arrows size 300 for the legacy default size', async () => {
      mockProps = { size: 'default' };
      await updateWrapper();

      expect(['start', 'end'].map(edge => arrowWrap(edge).findComponent(DtButton).props('size'))).toEqual([300, 300]);
    });

    it('adds and removes the arrows as the prop changes', async () => {
      mockProps = { showOverflowArrows: false };
      await updateWrapper();
      const count = () => root().findAll('[data-qa^="dt-tab-group-scroll-arrow"]').length;
      const counts = [count()];

      await wrapper.setProps({ showOverflowArrows: true });
      counts.push(count());
      await wrapper.setProps({ showOverflowArrows: false });
      counts.push(count());

      expect(counts).toEqual([0, 2, 0]);
    });

    // The server has no locale to read, and hydration doesn't patch a label it got wrong.
    it('leaves the arrows out of server-rendered markup', async () => {
      const app = createSSRApp({ render: () => h(DtTabGroup, baseProps, { tabs }) });

      const html = await renderToString(app);

      expect([html.includes('d-tablist__scroll--arrows'), html.includes('dt-tab-group-scroll-arrow')])
        .toEqual([true, false]);
    });

    // Chromium's smooth scroll can stop a pixel short of the end. Without the arrows, the fade stays as it was.
    it.each([
      [true, false],
      [false, true],
    ])('a pixel short of a column\'s end, with arrows %s, has more to scroll: %s', async (showOverflowArrows, more) => {
      mockProps = { orientation: 'vertical', showOverflowArrows };
      await updateWrapper();
      Object.defineProperties(viewport().element, { scrollHeight: { value: 288 }, clientHeight: { value: 200 } });
      viewport().element.scrollTop = 87;

      await viewport().trigger('scroll');

      expect(root().classes('d-tablist__scroll--fade-end')).toBe(more);
    });
  });

  describe('Interactivity Tests', () => {
    it('never starts the overlay scrollbar', async () => {
      mockGlobal = { plugins: [DtScrollbarDirective] };
      await updateWrapper();

      await root().trigger('pointerenter');

      expect([OverlayScrollbars.mock.calls.length, root().classes('d-tablist__scroll--overlay')]).toEqual([0, false]);
    });

    it('stops a running overlay scrollbar when the arrows turn on', async () => {
      mockProps = { showOverflowArrows: false };
      mockGlobal = { plugins: [DtScrollbarDirective] };
      await updateWrapper();
      await root().trigger('pointerenter');

      await wrapper.setProps({ showOverflowArrows: true });

      expect(OverlayScrollbars.mock.results[0].value.destroy).toHaveBeenCalledTimes(1);
    });

    it('doesn\'t change the selection on a click', async () => {
      await updateWrapper();

      await arrow('end').trigger('click');

      expect([wrapper.emitted('before-change'), wrapper.emitted('change')]).toEqual([undefined, undefined]);
    });

    // A smooth scroll still running would carry the newly selected tab out of view.
    it('ends an arrow\'s scroll where it is when the selection changes', async () => {
      const scrollTo = vi.fn();
      HTMLElement.prototype.scrollTo = scrollTo;
      await updateWrapper();
      scrollTo.mockClear();

      await wrapper.setProps({ selected: 'p3' });

      // A step off and back: a scroll to the same position doesn't end it everywhere.
      expect(scrollTo.mock.calls.map(([{ left, behavior }]) => [left, behavior])).toEqual([[1, 'instant'], [0, 'instant']]);
    });

    // A second quick click would otherwise land on the tab under an arrow that just hid.
    it('holds an arrow\'s spot from a mouse press until the pointer leaves', async () => {
      await updateWrapper();
      const held = () => arrowWrap('end').element.hasAttribute('data-held');

      await arrowWrap('end').trigger('pointerdown', { pointerType: 'mouse' });
      const pressed = held();
      await arrowWrap('end').trigger('pointerleave');

      expect([pressed, held()]).toEqual([true, false]);
    });

    // A finger's pointerleave comes before its click, so it can't be what releases the spot.
    it.each(['touch', 'pen'])('keeps an arrow\'s spot held through a %s pointerleave', async pointerType => {
      await updateWrapper();

      await arrowWrap('end').trigger('pointerdown', { pointerType });
      await arrowWrap('end').trigger('pointerleave', { pointerType });

      expect(arrowWrap('end').element.hasAttribute('data-held')).toBe(true);
    });

    // A later click on the tab there is a real one.
    it('releases an arrow\'s spot 500ms after the arrow hides', async () => {
      await updateWrapper();
      Object.defineProperties(viewport().element, { scrollWidth: { value: 500 }, clientWidth: { value: 200 } });
      await viewport().trigger('scroll');
      vi.useFakeTimers();
      await arrowWrap('end').trigger('pointerdown', { pointerType: 'mouse' });
      viewport().element.scrollLeft = 300;
      await viewport().trigger('scroll');
      const held = () => arrowWrap('end').element.hasAttribute('data-held');

      vi.advanceTimersByTime(499);
      const before = held();
      vi.advanceTimersByTime(1);
      const after = held();
      vi.useRealTimers();

      expect([before, after]).toEqual([true, false]);
    });

    // The timer that fired for an earlier hide mustn't stand in for the next one.
    it('releases a spot held after the arrows were turned off and on', async () => {
      await updateWrapper();
      Object.defineProperties(viewport().element, { scrollWidth: { value: 500 }, clientWidth: { value: 200 } });
      const scrollAt = async left => {
        viewport().element.scrollLeft = left;
        await viewport().trigger('scroll');
      };
      vi.useFakeTimers();
      await scrollAt(150);
      await scrollAt(300);
      vi.advanceTimersByTime(500);
      await wrapper.setProps({ showOverflowArrows: false });
      await scrollAt(150);
      await wrapper.setProps({ showOverflowArrows: true });
      await arrowWrap('end').trigger('pointerdown', { pointerType: 'touch' });
      await scrollAt(300);

      vi.advanceTimersByTime(500);
      const held = arrowWrap('end').element.hasAttribute('data-held');
      vi.useRealTimers();

      expect(held).toBe(false);
    });

    // The arrows sit beside the scrolling viewport, so the wheel over one doesn't reach it by itself.
    describe('When the wheel turns over an arrow', () => {
      let scrollBy;

      beforeEach(() => {
        scrollBy = vi.fn();
        HTMLElement.prototype.scrollBy = scrollBy;
      });

      const wheel = async deltas => {
        await updateWrapper();
        Object.defineProperties(viewport().element, {
          scrollHeight: { value: 400 },
          clientHeight: { value: 200 },
        });
        await viewport().trigger('scroll');
        scrollBy.mockClear();
        const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...deltas });
        arrow('end').element.dispatchEvent(event);
        return event;
      };

      it.each([
        ['horizontal', { deltaX: 40 }, { left: 40 }],
        ['horizontal', { deltaY: 40, shiftKey: true }, { left: 40 }],
        ['vertical', { deltaY: 40 }, { top: 40 }],
      ])('scrolls the %s row for %o', async (orientation, deltas, target) => {
        mockProps = { orientation };

        const event = await wheel(deltas);

        expect([scrollBy.mock.calls, event.defaultPrevented]).toEqual([[[{ ...target, behavior: 'instant' }]], true]);
      });

      it.each([
        ['a vertical wheel over a row', 'horizontal', { deltaY: 40 }],
        ['a mostly vertical swipe over a row', 'horizontal', { deltaX: 1, deltaY: 40 }],
        ['a column that can\'t scroll that way', 'vertical', { deltaY: -40 }],
        ['a pinch zoom', 'vertical', { deltaY: 40, ctrlKey: true }],
      ])('leaves %s to the page', async (_, orientation, deltas) => {
        mockProps = { orientation };

        const event = await wheel(deltas);

        expect([scrollBy.mock.calls.length, event.defaultPrevented]).toEqual([0, false]);
      });
    });
  });

  // jsdom has no layout: a 300px viewport with 68px scroll padding over five 100px tabs, 110px apart.
  describe('Paging', () => {
    let offset;
    let scrollBy;
    let tabSize;
    let hidden;
    let viewSize;
    let resize;

    beforeEach(() => {
      vi.stubGlobal('ResizeObserver', class {
        constructor (callback) { resize = callback; }
        observe () {}
        disconnect () {}
      });
      viewSize = 300;
      offset = 0;
      tabSize = 100;
      hidden = undefined;
      scrollBy = vi.fn();
      HTMLElement.prototype.scrollBy = scrollBy;
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
        if (this.dataset.qa === 'dt-tab-group-scroll-viewport') return { left: 0, right: viewSize, top: 0, bottom: viewSize };
        const index = IDS.indexOf(this.id.replace('dt-tab-', ''));
        if (index < 0 || IDS[index] === hidden) return { left: 0, right: 0, top: 0, bottom: 0 };
        const start = index * 110 - offset;
        const rtl = Boolean(this.closest('[dir="rtl"]'));
        const left = rtl ? 300 - start - tabSize : start;
        return { left, right: left + tabSize, top: start, bottom: start + tabSize };
      });
      const computed = window.getComputedStyle;
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
        if (el.dataset?.qa !== 'dt-tab-group-scroll-viewport') return computed(el, pseudo);
        return {
          direction: el.closest('[dir="rtl"]') ? 'rtl' : 'ltr',
          scrollPaddingInlineStart: '68px',
          scrollPaddingBlockStart: '68px',
        };
      });
    });

    const click = async (edge, { at = 0, dir } = {}) => {
      await updateWrapper();
      if (dir) wrapper.element.setAttribute('dir', dir);
      offset = at;
      scrollBy.mockClear();
      await arrow(edge).trigger('click');
    };

    // Next: the first tab cut off at the end moves to the start of the clear area. Previous: the mirror.
    it.each([
      ['next', 'end', {}, { left: 152 }],
      ['previous', 'start', { at: 220 }, { left: -132 }],
      ['next, right to left', 'end', { dir: 'rtl' }, { left: -152 }],
    ])('scrolls smoothly to the %s tab', async (_, edge, options, target) => {
      await click(edge, options);

      expect(scrollBy.mock.calls).toEqual([[{ ...target, behavior: 'smooth' }]]);
    });

    // The third tab ends at 236: past the scroll padding (232) but short of the fade (240), so it's whole.
    it('passes over a tab that is whole up to the fade', async () => {
      await click('end', { at: 84 });

      expect(scrollBy.mock.calls).toEqual([[{ left: 178, behavior: 'smooth' }]]);
    });

    // A tab the app hides (v-show) has an empty box at the page's origin.
    it('skips a hidden tab', async () => {
      hidden = '5';

      await click('start', { at: 220 });

      expect(scrollBy.mock.calls).toEqual([[{ left: -132, behavior: 'smooth' }]]);
    });

    it('scrolls down to the next tab in a column', async () => {
      mockProps = { orientation: 'vertical' };

      await click('end');

      expect(scrollBy.mock.calls).toEqual([[{ top: 152, behavior: 'smooth' }]]);
    });

    it('moves a page when the next tab is wider than the clear area', async () => {
      tabSize = 500;

      await click('end');

      expect(scrollBy.mock.calls).toEqual([[{ left: 164, behavior: 'smooth' }]]);
    });

    it('scrolls instantly under reduced motion', async () => {
      vi.stubGlobal('matchMedia', query => ({ matches: query === '(prefers-reduced-motion: reduce)' }));

      await click('end');

      expect(scrollBy.mock.calls[0][0].behavior).toBe('instant');
    });

    // A row narrower than the selected tab can't show it whole; that isn't the reader scrolling it away.
    it('reveals the selected tab again after a row too narrow to hold it', async () => {
      await updateWrapper();
      viewSize = 50;
      resize();
      viewSize = 300;
      offset = 80;
      scrollBy.mockClear();

      resize();

      // The first tab starts 80px before the row, 148 short of the scroll padding.
      expect(scrollBy.mock.calls).toEqual([[{ left: -148, behavior: 'instant' }]]);
    });

    // Too wide to be whole there, but scrolled by the reader, partly or right out of sight: that stands.
    it.each([30, 300])('leaves the row where the reader took it, %ipx, from a tab wider than the row', async position => {
      await updateWrapper();
      viewSize = 50;
      resize();
      await viewport().trigger('wheel');
      offset = position;
      viewport().element.scrollLeft = position;
      await viewport().trigger('scroll');
      viewSize = 300;
      scrollBy.mockClear();

      resize();

      expect(scrollBy).not.toHaveBeenCalled();
    });

    // A new selection is the group's to show, whatever the reader had scrolled away before.
    it('reveals a tab selected while the row was too narrow to hold it', async () => {
      await updateWrapper();
      await viewport().trigger('wheel');
      offset = 300;
      await viewport().trigger('scroll');
      viewSize = 50;
      resize();
      await wrapper.setProps({ selected: 'p3' });
      offset = 0;
      viewSize = 300;
      scrollBy.mockClear();

      resize();

      // The third tab ends at 320, 88 past the padded box.
      expect(scrollBy.mock.calls).toEqual([[{ left: 88, behavior: 'instant' }]]);
    });

    it('keeps a focused tab, not the selected one, in view when the arrows turn on', async () => {
      mockProps = { showOverflowArrows: false };
      viewSize = 330;
      await updateWrapper();
      wrapper.find('#dt-tab-3').element.focus();
      scrollBy.mockClear();

      await wrapper.setProps({ showOverflowArrows: true });

      // The third tab is whole but ends at 320, 58 past the padded box.
      expect(scrollBy.mock.calls).toEqual([[{ left: 58, behavior: 'instant' }]]);
    });
  });

  describe('Accessibility Tests', () => {
    it('names the arrows and keeps them out of the tab order', async () => {
      await updateWrapper();

      expect(['start', 'end'].map(edge => [arrow(edge).attributes('aria-label'), arrow(edge).attributes('tabindex')]))
        .toEqual([['Previous tabs', '-1'], ['Next tabs', '-1']]);
    });

    it('keeps focus where it was when an arrow is pressed', async () => {
      await updateWrapper();
      const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });

      arrow('end').element.dispatchEvent(press);

      expect(press.defaultPrevented).toBe(true);
    });

    it('moves focus to the selected tab when a focused arrow is about to hide', async () => {
      await updateWrapper();
      Object.defineProperties(viewport().element, { scrollWidth: { value: 500 }, clientWidth: { value: 200 } });
      await viewport().trigger('scroll');
      arrow('end').element.focus();
      viewport().element.scrollLeft = 300;

      await viewport().trigger('scroll');

      expect(document.activeElement.id).toBe('dt-tab-1');
    });

    it('moves focus to the selected tab when the arrows are turned off', async () => {
      await updateWrapper();
      arrow('end').element.focus();

      await wrapper.setProps({ showOverflowArrows: false });

      expect(document.activeElement.id).toBe('dt-tab-1');
    });

    it('moves that focus to a tab when none is selected', async () => {
      mockProps = { selected: '' };
      await updateWrapper();
      Object.defineProperties(viewport().element, { scrollWidth: { value: 500 }, clientWidth: { value: 200 } });
      await viewport().trigger('scroll');
      arrow('end').element.focus();
      viewport().element.scrollLeft = 300;

      await viewport().trigger('scroll');

      expect(document.activeElement.id).toBe('dt-tab-1');
    });
  });
});
