import { mount } from '@vue/test-utils';
import { h } from 'vue';
import { OverlayScrollbars } from 'overlayscrollbars';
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

let mockProps = {};
let mockGlobal = {};

describe('DtTabGroup overflow arrows Tests', () => {
  let wrapper;
  let warn;

  const updateWrapper = () => {
    wrapper = mount(DtTabGroup, {
      attachTo: document.body,
      props: { ...baseProps, ...mockProps },
      slots: { tabs: () => IDS.map(id => h(DtTab, { key: id, id, panelId: `p${id}` }, () => `Tab ${id}`)) },
      global: mockGlobal,
    });
  };

  const root = () => wrapper.find('[data-qa="dt-tab-group-scroll"]');
  const arrow = edge => wrapper.find(`[data-qa="dt-tab-group-scroll-arrow-${edge}"] button`);

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('CSS', { registerProperty: vi.fn() });
    OverlayScrollbars.mockClear();
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    warn.mockRestore();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    mockProps = {};
    mockGlobal = {};
  });

  describe('Presentation Tests', () => {
    // Without the prop the scroll mode's markup is what it was: a consumer contract.
    it('adds no element or class when showOverflowArrows is unset', () => {
      mockProps = { showOverflowArrows: undefined };
      updateWrapper();

      expect([root().classes(), root().element.children.length]).toEqual([['d-tablist__scroll'], 1]);
    });

    it.each([undefined, 'wrap'])('renders no arrows and warns once when overflow is %s', overflow => {
      mockProps = { overflow };
      updateWrapper();

      expect([wrapper.findAll('[data-qa^="dt-tab-group-scroll-arrow"]').length, warn.mock.calls.length])
        .toEqual([0, 1]);
      expect(warn.mock.calls[0][0]).toContain('showOverflowArrows needs overflow="scroll"');
    });

    it.each([
      ['horizontal', 'left', 'right'],
      ['vertical', 'up', 'down'],
    ])('shows chevrons for a %s row: %s and %s', (orientation, start, end) => {
      mockProps = { orientation };
      updateWrapper();

      expect(['start', 'end'].map(edge => arrow(edge).find('svg').classes().join(' ')))
        .toEqual([expect.stringContaining(`chevron-${start}`), expect.stringContaining(`chevron-${end}`)]);
    });

    // Muted in an inverted group too: its tabs are.
    it.each([
      [{ size: 100 }, 'd-tablist__scroll--xs'],
      [{ size: 'xl', inverted: true }, 'd-tablist__scroll--xl'],
    ])('gives muted arrows the group\'s size for %o', (props, sizeClass) => {
      mockProps = props;
      updateWrapper();

      const button = wrapper.find('[data-qa="dt-tab-group-scroll-arrow-start"]').findComponent(DtButton);
      expect([root().classes().includes(sizeClass), button.props('size'), button.props('kind')])
        .toEqual([true, props.size, 'muted']);
    });

    // DtButton has no "default" size; the legacy tab size is the middle one.
    it('gives the arrows size 300 for the legacy default size', () => {
      mockProps = { size: 'default' };
      updateWrapper();

      expect(['start', 'end'].map(edge => wrapper.find(`[data-qa="dt-tab-group-scroll-arrow-${edge}"]`)
        .findComponent(DtButton).props('size'))).toEqual([300, 300]);
    });

    it('adds and removes the arrows as the prop changes', async () => {
      mockProps = { showOverflowArrows: false };
      updateWrapper();
      const count = () => root().findAll('[data-qa^="dt-tab-group-scroll-arrow"]').length;
      const counts = [count()];

      await wrapper.setProps({ showOverflowArrows: true });
      counts.push(count());
      await wrapper.setProps({ showOverflowArrows: false });
      counts.push(count());

      expect(counts).toEqual([0, 2, 0]);
    });
  });

  describe('Interactivity Tests', () => {
    it('never starts the overlay scrollbar', async () => {
      mockGlobal = { plugins: [DtScrollbarDirective] };
      updateWrapper();

      await root().trigger('pointerenter');

      expect([OverlayScrollbars.mock.calls.length, root().classes('d-tablist__scroll--overlay')]).toEqual([0, false]);
    });

    it('stops a running overlay scrollbar when the arrows turn on', async () => {
      mockProps = { showOverflowArrows: false };
      mockGlobal = { plugins: [DtScrollbarDirective] };
      updateWrapper();
      await root().trigger('pointerenter');

      await wrapper.setProps({ showOverflowArrows: true });

      expect(OverlayScrollbars.mock.results[0].value.destroy).toHaveBeenCalledTimes(1);
    });

    it('doesn\'t change the selection on a click', async () => {
      updateWrapper();

      await arrow('end').trigger('click');

      expect([wrapper.emitted('before-change'), wrapper.emitted('change')]).toEqual([undefined, undefined]);
    });

    // A smooth scroll still running would carry the newly selected tab out of view.
    it('ends an arrow\'s scroll where it is when the selection changes', async () => {
      const scrollTo = vi.fn();
      HTMLElement.prototype.scrollTo = scrollTo;
      updateWrapper();
      scrollTo.mockClear();

      await wrapper.setProps({ selected: 'p3' });
      delete HTMLElement.prototype.scrollTo;

      // A step off and back: a scroll to the same position doesn't end it everywhere.
      expect(scrollTo.mock.calls.map(([{ left, behavior }]) => [left, behavior])).toEqual([[1, 'instant'], [0, 'instant']]);
    });

    // The arrows sit beside the scrolling viewport, so the wheel over one doesn't reach it by itself.
    describe('When the wheel turns over an arrow', () => {
      let scrollBy;

      beforeEach(() => {
        scrollBy = vi.fn();
        HTMLElement.prototype.scrollBy = scrollBy;
      });

      afterEach(() => {
        delete HTMLElement.prototype.scrollBy;
      });

      const wheel = async deltas => {
        updateWrapper();
        const viewport = wrapper.find('[data-qa="dt-tab-group-scroll-viewport"]');
        Object.defineProperties(viewport.element, {
          scrollHeight: { value: 400 },
          clientHeight: { value: 200 },
        });
        await viewport.trigger('scroll');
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

    beforeEach(() => {
      offset = 0;
      tabSize = 100;
      hidden = undefined;
      scrollBy = vi.fn();
      HTMLElement.prototype.scrollBy = scrollBy;
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
        if (this.dataset.qa === 'dt-tab-group-scroll-viewport') return { left: 0, right: 300, top: 0, bottom: 300 };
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

    afterEach(() => {
      delete HTMLElement.prototype.scrollBy;
    });

    const click = async (edge, { at = 0, dir } = {}) => {
      updateWrapper();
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
  });

  describe('Accessibility Tests', () => {
    it('names the arrows and keeps them out of the tab order', () => {
      updateWrapper();

      expect(['start', 'end'].map(edge => [arrow(edge).attributes('aria-label'), arrow(edge).attributes('tabindex')]))
        .toEqual([['Previous tabs', '-1'], ['Next tabs', '-1']]);
    });

    it('keeps focus where it was when an arrow is pressed', () => {
      updateWrapper();
      const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });

      arrow('end').element.dispatchEvent(press);

      expect(press.defaultPrevented).toBe(true);
    });
  });
});
