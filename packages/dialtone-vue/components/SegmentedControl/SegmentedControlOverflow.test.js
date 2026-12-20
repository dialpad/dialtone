import { flushPromises, mount } from '@vue/test-utils';
import { h, inject, nextTick, ref } from 'vue';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import DtSegmentedControl from './SegmentedControl.vue';
import DtSegmentedControlItem from './SegmentedControlItem.vue';
import { SEGMENTED_CONTROL_SELECT_KEY } from './SegmentedControlConstants.js';
import { DROPDOWN_SCROLLBAR_DEFAULT_KEY } from '../Dropdown';

// jsdom has no layout: this stands in for ResizeObserver, and `resize` feeds the sizes a browser would report.
class ResizeObserverStub {
  static instances = [];

  constructor (callback) {
    this.callback = callback;
    this.targets = new Set();
    ResizeObserverStub.instances.push(this);
  }

  observe (el) { this.targets.add(el); }
  unobserve (el) { this.targets.delete(el); }
  disconnect () { this.targets.clear(); }
}

const ITEMS = ['all', 'favorites', 'recent', 'groups', 'shared', 'archived'];
const LABELS = { all: 'All', favorites: 'Favorites', recent: 'Recent', groups: 'Groups', shared: 'Shared', archived: 'Archived' };
// In a row, items grow to fill it, so the control reads each one's natural size from its content: its label's width.
let labelWidths = {};

const baseProps = { ariaLabel: 'Contacts filter', overflow: 'menu' };
let mockProps = {};
let mockItemProps = {};
let mockSlot = null;

describe('DtSegmentedControl overflow="menu" Tests', () => {
  let wrapper;

  const items = () => ITEMS.map(value => h(
    DtSegmentedControlItem, { key: value, value, ...mockItemProps[value] }, () => LABELS[value],
  ));

  const updateWrapper = async () => {
    wrapper = mount(DtSegmentedControl, {
      attachTo: document.body,
      props: {
        modelValue: 'all',
        ...baseProps,
        ...mockProps,
        'onUpdate:modelValue': value => wrapper.setProps({ modelValue: value }),
      },
      slots: { default: mockSlot ?? items },
      global: { plugins: [DtFocustrapDirective] },
    });
    await flushPromises();
  };

  // Every item's label is 80px (or its own width), More 40px, the gap 0.
  const resize = async (available, widths = {}, more = 40) => {
    labelWidths = widths;
    const observer = ResizeObserverStub.instances.find(o => [...o.targets].some(t => t.dataset?.qa === 'dt-segmented-control-overflow'));
    const entries = [...observer.targets].map(target => {
      const qa = target.dataset?.qa;
      if (qa === 'dt-segmented-control-overflow') return { target, contentBoxSize: [{ inlineSize: available, blockSize: available }] };
      const size = qa === 'dt-segmented-control-more' ? more : 80;
      return { target, borderBoxSize: [{ inlineSize: size, blockSize: size }] };
    });
    observer.callback(entries);
    await flushPromises();
  };

  const item = value => wrapper.find(`[data-qa="dt-segmented-control-item"][data-value="${value}"]`);
  const visibleValues = () => wrapper.findAll('[data-qa="dt-segmented-control-item"]')
    .filter(el => !el.classes('d-segmented-control__item--overflow-hidden'))
    .map(el => el.attributes('data-value'));
  const more = () => wrapper.find('[data-qa="dt-segmented-control-more-trigger"]');
  const moreShows = () => !wrapper.find('[data-qa="dt-segmented-control-more"]').classes('d-segmented-control__more--hidden');
  const rows = () => [...document.querySelectorAll('[data-qa="dt-segmented-control-overflow-item"]')];
  const row = value => rows().find(r => r.dataset.value === value);
  const openMenu = async () => {
    await more().trigger('click');
    await flushPromises();
  };
  const keydown = async (el, key) => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
  };

  beforeEach(() => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    // A label's text width from labelWidths, and numeric paddings and gaps, which jsdom leaves empty.
    // jsdom's Range has no getBoundingClientRect at all. A label is 80px (or its own width), an icon 80px.
    Range.prototype.getBoundingClientRect = function () {
      const region = this.startContainer;
      const value = region.closest?.('[data-qa="dt-segmented-control-item"]')?.dataset.value;
      if (region.classList?.contains('d-btn__label')) return { width: labelWidths[value] ?? 80 };
      return { width: region.classList?.contains('d-btn__icon') ? 80 : 0 };
    };
    const realStyle = window.getComputedStyle;
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = realStyle(el, pseudo);
      return new Proxy(style, {
        get (target, key) {
          const value = target[key];
          if (typeof value === 'function') return value.bind(target);
          return /^(padding|border|margin|columnGap|rowGap)/.test(String(key)) && !value ? '0px' : value;
        },
      });
    });
  });

  afterEach(() => {
    wrapper.unmount();
    delete Range.prototype.getBoundingClientRect;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mockProps = {};
    mockItemProps = {};
    mockSlot = null;
    labelWidths = {};
  });

  describe('Presentation Tests', () => {
    it('keeps the items that fit beside More, in written order', async () => {
      await updateWrapper();

      await resize(300);

      expect([visibleValues(), moreShows()]).toEqual([['all', 'favorites', 'recent'], true]);
    });

    it('shows every item and no More when everything fits', async () => {
      await updateWrapper();

      await resize(480);

      expect([visibleValues(), moreShows()]).toEqual([ITEMS, false]);
    });

    it('pins the selected item last in the row when it doesn\'t fit in order', async () => {
      mockProps = { modelValue: 'shared' };
      await updateWrapper();

      await resize(300);

      expect(visibleValues()).toEqual(['all', 'favorites', 'shared']);
    });

    it('keeps the selected item whole beside More, never More alone, when even that doesn\'t fit', async () => {
      mockProps = { modelValue: 'groups' };
      await updateWrapper();

      await resize(60);

      expect([visibleValues(), moreShows()]).toEqual([['groups'], true]);
    });

    it('keeps the first item beside More, never More alone, when the value matches no item and nothing fits', async () => {
      mockProps = { modelValue: 'missing' };
      await updateWrapper();

      await resize(60);

      expect([visibleValues(), moreShows()]).toEqual([['all'], true]);
    });

    it('pins an item given the selected value on the same element, without a resize', async () => {
      const lastValue = ref('archived');
      // A wrapper re-renders on its own, so neither the control nor its slot does.
      const LastItem = { setup: () => () => h(DtSegmentedControlItem, { value: lastValue.value }, () => 'Archived') };
      mockProps = { modelValue: 'picked' };
      mockSlot = () => [...items().slice(0, -1), h(LastItem, { key: 'last' })];
      await updateWrapper();
      await resize(300);

      lastValue.value = 'picked';
      await flushPromises();

      expect(visibleValues()).toEqual(['all', 'favorites', 'picked']);
    });
  });

  describe('Accessibility Tests', () => {
    it('names More by how many options it holds', async () => {
      await updateWrapper();

      await resize(300);

      expect(more().attributes('aria-label')).toBe('More, 3 options');
    });

    it('lists the hidden items as menuitemradio rows, in written order', async () => {
      await updateWrapper();
      await resize(300);

      await openMenu();

      expect(rows().map(r => [r.dataset.value, r.getAttribute('role')])).toEqual([
        ['groups', 'menuitemradio'], ['shared', 'menuitemradio'], ['archived', 'menuitemradio'],
      ]);
    });

    it('shows an icon-only item\'s aria-label as its row text', async () => {
      mockItemProps = { archived: { 'aria-label': 'Archived contacts' } };
      mockSlot = () => ITEMS.map(value => h(DtSegmentedControlItem, { key: value, value, ...mockItemProps[value] }, value === 'archived'
        ? { startIcon: () => h('svg', { 'data-qa': 'archive-icon' }) }
        : () => LABELS[value]));
      await updateWrapper();
      await resize(300);

      await openMenu();

      expect([row('archived').textContent.trim(), Boolean(row('archived').querySelector('[data-qa="archive-icon"]'))])
        .toEqual(['Archived contacts', true]);
    });

    it('warns once about an item with no text name', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockSlot = () => ITEMS.map(value => h(DtSegmentedControlItem, { key: value, value }, value === 'archived'
        ? { startIcon: () => h('svg') }
        : () => LABELS[value]));
      await updateWrapper();
      await resize(300);

      // A narrower row: a new layout, which checks the names again.
      await resize(220);

      expect(warn.mock.calls.filter(([message]) => message.includes('"archived"'))).toHaveLength(1);
    });

    // A component's own menu has the Dialtone scrollbar on by default; the app's dropdown switch can turn it off.
    it.each([
      [undefined, true],
      [false, false],
      [true, true],
    ])('gives the More menu the Dialtone scrollbar, with the app\'s dropdown switch %s: %s', async (appDefault, expected) => {
      wrapper = mount(DtSegmentedControl, {
        attachTo: document.body,
        props: { modelValue: 'all', ...baseProps },
        slots: { default: items },
        global: { plugins: [DtFocustrapDirective], provide: { [DROPDOWN_SCROLLBAR_DEFAULT_KEY]: appDefault } },
      });
      await flushPromises();

      expect(wrapper.findComponent({ name: 'DtDropdown' }).props('scrollbar')).toBe(expected);
    });

    it('gives More the tooltip "More options", or the overflowTooltip text', async () => {
      await updateWrapper();
      const byDefault = wrapper.findComponent({ name: 'DtTooltip' }).props('message');

      await wrapper.setProps({ overflowTooltip: 'More filters' });

      expect([byDefault, wrapper.findComponent({ name: 'DtTooltip' }).props('message')]).toEqual(['More options', 'More filters']);
    });

    it('shows More as a chevron pointing down in a row, and as "More" with a chevron toward the menu in a column', async () => {
      await updateWrapper();
      const inRow = [more().text(), more().findComponent({ name: 'DtIconChevronDown' }).exists()];

      await wrapper.setProps({ orientation: 'vertical' });
      await flushPromises();

      expect([...inRow, more().text(), more().findComponent({ name: 'DtIconChevronRight' }).exists(),
        more().attributes('aria-label').startsWith(more().text())]).toEqual(['', true, 'More', true, true]);
    });

    it('opens More\'s tooltip above it, or below when there\'s no room above, never to a side', async () => {
      await updateWrapper();
      const tooltip = wrapper.findComponent({ name: 'DtTooltip' });

      expect([tooltip.props('placement'), tooltip.props('fallbackPlacements')]).toEqual(['top', ['bottom']]);
    });

    describe('Arrow keys and More, in a row', () => {
      it('goes from the row\'s last item to More, selecting nothing', async () => {
        mockProps = { activationMode: 'manual' };
        await updateWrapper();
        await resize(300);
        item('recent').element.focus();

        await keydown(item('recent').element, 'ArrowRight');

        expect([document.activeElement, wrapper.emitted('update:modelValue')]).toEqual([more().element, undefined]);
      });

      it('goes from More to the row\'s first item with Right, selecting it with automatic activation', async () => {
        mockProps = { modelValue: 'favorites' };
        await updateWrapper();
        await resize(300);
        more().element.focus();

        await keydown(more().element, 'ArrowRight');

        expect([document.activeElement, wrapper.emitted('update:modelValue')?.[0]]).toEqual([item('all').element, ['all']]);
      });

      it('goes from More to the row\'s last item with Left', async () => {
        mockProps = { activationMode: 'manual' };
        await updateWrapper();
        await resize(300);
        more().element.focus();

        await keydown(more().element, 'ArrowLeft');

        expect(document.activeElement).toBe(item('recent').element);
      });

      it('goes to More with End', async () => {
        await updateWrapper();
        await resize(300);
        item('all').element.focus();

        await keydown(item('all').element, 'End');

        expect(document.activeElement).toBe(more().element);
      });

      it('skips a disabled item at the end of the row on its way to More', async () => {
        mockProps = { activationMode: 'manual' };
        mockItemProps = { recent: { disabled: true } };
        await updateWrapper();
        await resize(300);
        item('favorites').element.focus();

        await keydown(item('favorites').element, 'ArrowRight');

        expect(document.activeElement).toBe(more().element);
      });
    });

    describe('Arrow keys and More, in a column', () => {
      it('goes from the column\'s last item to More with Down, and back to it with Up', async () => {
        mockProps = { orientation: 'vertical', activationMode: 'manual' };
        await updateWrapper();
        await resize(300);
        item('recent').element.focus();

        await keydown(item('recent').element, 'ArrowDown');
        const fromItem = document.activeElement;
        await keydown(more().element, 'ArrowUp');

        expect([fromItem, document.activeElement]).toEqual([more().element, item('recent').element]);
      });

      it('goes from More to the column\'s first item with Down, without opening the menu', async () => {
        mockProps = { orientation: 'vertical', activationMode: 'manual' };
        await updateWrapper();
        await resize(300);
        more().element.focus();

        await keydown(more().element, 'ArrowDown');

        expect([document.activeElement, more().attributes('aria-expanded')]).toEqual([item('all').element, 'false']);
      });

      it('opens the menu from More with Right, toward the chevron', async () => {
        mockProps = { orientation: 'vertical' };
        await updateWrapper();
        await resize(300);
        more().element.focus();

        await keydown(more().element, 'ArrowRight');

        expect(more().attributes('aria-expanded')).toBe('true');
      });

      it('opens the menu from More with Left in right to left, toward the mirrored chevron, and not with Right', async () => {
        mockProps = { orientation: 'vertical', dir: 'rtl' };
        await updateWrapper();
        await resize(300);
        more().element.focus();

        await keydown(more().element, 'ArrowRight');
        const afterRight = more().attributes('aria-expanded');
        await keydown(more().element, 'ArrowLeft');

        expect([afterRight, more().attributes('aria-expanded')]).toEqual(['false', 'true']);
      });

      // The chevron mirrors with the dir attribute (:dir(rtl)), as Tabs' does; a CSS direction alone doesn't flip it.
      it('opens the menu toward the chevron when only a CSS direction is right to left', async () => {
        mockProps = { orientation: 'vertical', style: 'direction: rtl' };
        await updateWrapper();
        await resize(300);
        more().element.focus();

        await keydown(more().element, 'ArrowRight');

        expect(more().attributes('aria-expanded')).toBe('true');
      });
    });
  });

  describe('Interactivity Tests', () => {
    it('selects a picked row\'s item, closes the menu and focuses the item, now in the row', async () => {
      await updateWrapper();
      await resize(300);
      await openMenu();

      row('shared').click();
      await flushPromises();
      await resize(300);

      expect([
        wrapper.emitted('change')?.[0], more().attributes('aria-expanded'), visibleValues(), document.activeElement,
      ]).toEqual([['shared'], 'false', ['all', 'favorites', 'shared'], item('shared').element]);
    });

    it('keeps the menu open and the selection when before-change cancels a pick', async () => {
      mockProps = { onBeforeChange: event => event.preventDefault() };
      await updateWrapper();
      await resize(300);
      await openMenu();

      row('shared').click();
      await flushPromises();

      expect([wrapper.emitted('update:modelValue'), more().attributes('aria-expanded')]).toEqual([undefined, 'true']);
    });

    it('closes the menu with Escape and focuses More', async () => {
      await updateWrapper();
      await resize(300);
      await openMenu();

      await keydown(row('groups'), 'Escape');

      expect([more().attributes('aria-expanded'), document.activeElement]).toEqual(['false', more().element]);
    });

    it('holds the row while focus stays in the control, and lays it out again once focus leaves', async () => {
      const outside = document.body.appendChild(document.createElement('button'));
      await updateWrapper();
      await resize(300);
      await openMenu();
      row('shared').click();
      await flushPromises();
      await resize(300);

      await keydown(item('shared').element, 'ArrowLeft');
      await resize(300);
      const held = [wrapper.props('modelValue'), visibleValues()];
      outside.focus();
      await new Promise(resolve => setTimeout(resolve));
      await nextTick();

      expect([held, visibleValues()]).toEqual([['favorites', ['all', 'favorites', 'shared']], ['all', 'favorites', 'recent']]);
      outside.remove();
    });
  });

  describe('Edge cases', () => {
    const placesOf = () => {
      const inRow = visibleValues();
      const inMenu = rows().map(r => r.dataset.value);
      return ITEMS.map(value => inRow.filter(v => v === value).length + inMenu.filter(v => v === value).length);
    };

    it('puts every item in one place after overflow is turned off and on again', async () => {
      await updateWrapper();
      await resize(300);

      await wrapper.setProps({ overflow: undefined });
      await flushPromises();
      await wrapper.setProps({ overflow: 'menu' });
      await flushPromises();
      await resize(300);
      await openMenu();

      expect(placesOf()).toEqual(ITEMS.map(() => 1));
    });

    it('measures More afresh when overflow comes back on after a size change', async () => {
      await updateWrapper();
      await resize(300, {}, 80);
      await wrapper.setProps({ overflow: undefined });
      await flushPromises();
      await wrapper.setProps({ size: 200 });

      await wrapper.setProps({ overflow: 'menu' });
      await flushPromises();
      // More is half as wide now: the row has room for a third item.
      await resize(300, {}, 40);

      expect(visibleValues()).toEqual(['all', 'favorites', 'recent']);
    });

    it('keeps a tab stop on the first item after overflow is turned off, with a value that matches no item', async () => {
      mockProps = { modelValue: 'missing' };
      await updateWrapper();
      await resize(480);

      await wrapper.setProps({ overflow: undefined });
      await flushPromises();

      expect(item('all').attributes('tabindex')).toBe('0');
    });

    it('gives a dir set on the control to the box that holds the row and More', async () => {
      mockProps = { dir: 'rtl' };
      await updateWrapper();

      expect(wrapper.find('[data-qa="dt-segmented-control-overflow"]').attributes('dir')).toBe('rtl');
    });

    it('takes More along when the control is made inert, hidden or aria-hidden', async () => {
      mockProps = { inert: '', hidden: '', 'aria-hidden': 'true' };
      await updateWrapper();
      const box = wrapper.find('[data-qa="dt-segmented-control-overflow"]');

      expect([box.attributes('inert'), box.attributes('hidden'), box.attributes('aria-hidden')]).toEqual(['', '', 'true']);
    });

    it('keeps every item\'s place in the set after an orientation change, when everything fits', async () => {
      await updateWrapper();
      await resize(300);

      await wrapper.setProps({ orientation: 'vertical' });
      await flushPromises();
      await resize(600);

      expect(wrapper.findAll('[data-qa="dt-segmented-control-item"]').map(el => el.attributes('aria-posinset')))
        .toEqual(['1', '2', '3', '4', '5', '6']);
    });

    it('goes from the row\'s last item to More past an item the consumer hides', async () => {
      mockProps = { activationMode: 'manual' };
      await updateWrapper();
      // "archived" has no size: hidden by the consumer, so it's neither in the row nor in the menu.
      await resize(300, { archived: 0 });
      item('recent').element.focus();

      await keydown(item('recent').element, 'ArrowRight');

      expect(document.activeElement).toBe(more().element);
    });

    it('moves focus from More to an enabled item when More goes away and the selected item is disabled', async () => {
      mockItemProps = { all: { disabled: true } };
      await updateWrapper();
      await resize(300);
      more().element.focus();

      // Every item fits, with the band to spare coming back from overflow.
      await resize(600);

      expect(document.activeElement).toBe(item('favorites').element);
    });

    it('names its radiogroup with an aria-labelledby given to the control', async () => {
      mockProps = { ariaLabel: undefined, 'aria-labelledby': 'filter-heading' };
      await updateWrapper();

      expect([
        wrapper.find('[role="radiogroup"]').attributes('aria-labelledby'),
        wrapper.find('[data-qa="dt-segmented-control-overflow"]').attributes('aria-labelledby'),
      ]).toEqual(['filter-heading', undefined]);
    });

    it('keeps an item valued "constructor" in the row', async () => {
      mockProps = { modelValue: 'constructor' };
      mockSlot = () => ['constructor', ...ITEMS.slice(1)].map(value => h(DtSegmentedControlItem, { key: value, value }, () => value));
      await updateWrapper();

      await resize(300);

      expect(visibleValues()).toContain('constructor');
    });

    it('keeps a selected item valued "" in the row, pinned', async () => {
      mockProps = { modelValue: '' };
      mockSlot = () => [...ITEMS.slice(0, 5), ''].map(value => h(DtSegmentedControlItem, { key: value, value }, () => value || 'Any'));
      await updateWrapper();

      await resize(300);

      expect(visibleValues()).toEqual(['all', 'favorites', '']);
    });

    it('gives an item valued "menu" a row id other than the menu\'s', async () => {
      mockSlot = () => [...ITEMS.slice(0, 5), 'menu'].map(value => h(DtSegmentedControlItem, { key: value, value }, () => value));
      await updateWrapper();
      await resize(300);

      await openMenu();

      expect(row('menu').id).not.toBe(more().attributes('aria-controls'));
    });

    it('closes the menu when the control is made inert while it\'s open', async () => {
      await updateWrapper();
      await resize(300);
      await openMenu();

      wrapper.element.setAttribute('inert', '');
      await flushPromises();

      expect(more().attributes('aria-expanded')).toBe('false');
    });

    it('closes the menu and selects nothing on a pick once the control has been made inert', async () => {
      await updateWrapper();
      await resize(300);
      await openMenu();
      // The menu renders in the body, outside the inert control.
      wrapper.element.setAttribute('inert', '');

      row('groups').click();
      await flushPromises();

      expect([wrapper.emitted('update:modelValue'), more().attributes('aria-expanded')]).toEqual([undefined, 'false']);
    });

    it('consumes Space on a disabled row', async () => {
      mockItemProps = { shared: { disabled: true } };
      await updateWrapper();
      await resize(300);
      await openMenu();
      const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });

      row('shared').dispatchEvent(event);

      expect(event.defaultPrevented).toBe(true);
    });
  });

  // Without overflow: the cap alone turns More on. 1000px is room for every item.
  describe('maxVisible', () => {
    const capped = (maxVisible, props = {}) => { mockProps = { overflow: undefined, maxVisible, ...props }; };

    it('turns More on by itself, and shows at most that many items', async () => {
      capped(4);
      await updateWrapper();

      await resize(1000);

      expect([visibleValues(), moreShows(), more().attributes('aria-label')])
        .toEqual([['all', 'favorites', 'recent', 'groups'], true, 'More, 2 options']);
    });

    it('warns about a cap below 1 and renders the control as if it were unset', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      capped(0);
      await updateWrapper();

      expect([
        wrapper.find('[data-qa="dt-segmented-control-overflow"]').exists(),
        warn.mock.calls.some(([message]) => message.includes('"maxVisible"')),
      ]).toEqual([false, true]);
    });

    it('counts a disabled item toward the cap', async () => {
      capped(3);
      mockItemProps = { favorites: { disabled: true } };
      await updateWrapper();

      await resize(1000);

      expect(visibleValues()).toEqual(['all', 'favorites', 'recent']);
    });

    // "groups" has no size: hidden by the consumer. Four others fill the cap, so only "archived" is left for the menu.
    it('doesn\'t count an item the consumer hides, nor list it in the menu', async () => {
      capped(4);
      await updateWrapper();

      await resize(1000, { groups: 0 });
      await openMenu();

      expect([rows().map(r => r.dataset.value), more().attributes('aria-label')]).toEqual([['archived'], 'More, 1 option']);
    });

    it('lays out again for an item added at runtime', async () => {
      const values = ref(ITEMS);
      capped(3);
      mockSlot = () => values.value.map(value => h(DtSegmentedControlItem, { key: value, value }, () => value));
      await updateWrapper();
      await resize(1000);

      values.value = ['new', ...ITEMS];
      await flushPromises();
      await resize(1000);

      expect(visibleValues()).toEqual(['new', 'all', 'favorites']);
    });

    it('lays out again for a new cap, and renders as before once the cap is unset', async () => {
      capped(4);
      await updateWrapper();
      await resize(1000);

      await wrapper.setProps({ maxVisible: 2 });
      await flushPromises();
      const lowered = visibleValues();
      await wrapper.setProps({ maxVisible: undefined });
      await flushPromises();

      expect([lowered, wrapper.find('[data-qa="dt-segmented-control-more"]').exists()])
        .toEqual([['all', 'favorites'], false]);
    });

    // Every item fits 490px (480px), but not with the band to spare (16px) that coming back from overflow by width needs.
    // The cap, not the width, put the rest in the menu, so raising it shows them at once.
    it('shows every item once the cap is raised to the item count, in a row they only just fit', async () => {
      capped(3);
      await updateWrapper();
      await resize(490);

      await wrapper.setProps({ maxVisible: 6 });
      await flushPromises();

      expect([visibleValues(), moreShows()]).toEqual([ITEMS, false]);
    });

    it('shows the cap\'s items in an evenly spread row', async () => {
      capped(2, { spread: 'evenly' });
      await updateWrapper();

      await resize(1000);

      expect(visibleValues()).toEqual(['all', 'favorites']);
    });

    // A capped column shows the smaller of the cap and what fits its container's set height, or the cap when the
    // container sets no height: at mount, after a cap change, after the container's height changes, and once the cap
    // is unset.
    describe('in a column', () => {
      // The column's height: a set height, or with 'auto' as tall as the items and More it shows (80px and 40px), as
      // a browser lays out a column with no set height. Measured as the observer and the control read it.
      let height = 'auto';
      const columnHeight = () => (height === 'auto' ? visibleValues().length * 80 + (moreShows() ? 40 : 0) : height);
      const resizeColumn = async (newHeight = height) => {
        height = newHeight;
        wrapper.find('[data-qa="dt-segmented-control-overflow"]').element.getBoundingClientRect = () => ({ height: columnHeight() });
        wrapper.find('[data-qa="dt-segmented-control-more"]').element.getBoundingClientRect = () => ({ height: 40 });
        await resize(columnHeight());
      };

      // As the control's CSS has it: the hidden items and a hidden More are out of the flow.
      let style;
      beforeEach(() => {
        style = document.head.appendChild(document.createElement('style'));
        style.textContent = '.d-segmented-control__item--overflow-hidden, .d-segmented-control__more--hidden { position: absolute; }';
      });

      afterEach(() => {
        height = 'auto';
        style.remove();
      });

      // Capped at 3 the column is 280px tall (three items and More). Read as room, 280px would keep it at three.
      it('follows the cap alone in a column with no set height, also once the cap is raised', async () => {
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();

        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent', 'groups', 'shared']);
      });

      it('shows the smaller of the cap and what fits in a column with a set height', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();

        await resizeColumn(300);
        await resizeColumn();

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent']);
      });

      // 280px is three items and More exactly, as tall as a column with no set height that shows three. A set height
      // doesn't change when the items do, so no new measurement comes.
      it('keeps to a set height that the items it shows fill exactly', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();

        await resizeColumn(280);
        await flushPromises();

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent']);
      });

      // A set height equal to the column's height resizes nothing, so no measurement comes before the cap is raised.
      it('keeps to a set height the column gets at its own height, once the cap is raised', async () => {
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        height = columnHeight();

        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent']);
      });

      it('follows a set height the column gets after it\'s laid out', async () => {
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();

        await resizeColumn(200);

        expect(visibleValues()).toEqual(['all', 'favorites']);
      });

      it('follows the cap again once the column loses its set height', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(300);
        await resizeColumn();

        await resizeColumn('auto');

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent', 'groups', 'shared']);
      });

      it('shows every item again once the cap is unset with overflow="menu" in a column with no set height', async () => {
        capped(3, { orientation: 'vertical', overflow: 'menu' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();

        await wrapper.setProps({ maxVisible: undefined });
        await flushPromises();
        await resizeColumn();

        expect([visibleValues(), moreShows()]).toEqual([ITEMS, false]);
      });

      // A height set or removed without changing the column's size fires no observer. `releaseHeight` stands for that:
      // the column's height changes for the page, and nothing is reported. The next layout is the earliest that knows.
      const releaseHeight = () => {
        height = 'auto';
        wrapper.find('[data-qa="dt-segmented-control-overflow"]').element.getBoundingClientRect = () => ({ height: columnHeight() });
      };
      const nextLayout = async () => {
        await wrapper.setProps({ modelValue: 'favorites' });
        await flushPromises();
      };

      // DLT-4082, equal height removed: the set height equals the column's own height (three items and More) and is
      // then removed. No resize reports it, so the next layout (here a new selection) has to find it.
      it('shows the cap once a set height equal to the column\'s own height is removed', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        const atSetHeight = visibleValues();

        releaseHeight();
        await nextLayout();

        expect([atSetHeight, visibleValues()]).toEqual([
          ['all', 'favorites', 'recent'],
          ['all', 'favorites', 'recent', 'groups', 'shared'],
        ]);
      });

      // DLT-4082, menu open at exact fit: the More menu is open at an exact-fit set height and the cap is raised. The
      // menu stays open and focus stays on its row.
      it('keeps the menu open and focus on its row when raising the cap at an exact-fit set height', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        await openMenu();
        row('shared').focus();

        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();

        expect([visibleValues(), rows().length > 0, document.activeElement]).toEqual([
          ['all', 'favorites', 'recent'], true, row('shared'),
        ]);
      });

      // DLT-4082, the count never changes while More's menu is open: a raised cap applies once, when the menu closes.
      it.each([
        ['mounted with every item shown', async () => { await resizeColumn(); await resizeColumn(); }, 3],
        ['whose check grew it', async () => { await resizeColumn(300); await resizeColumn('auto'); }, 4],
      ])('keeps the count while the menu is open in a column with no set height, %s, and applies a raised cap on close', async (name, settle, cap) => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(cap, { orientation: 'vertical' });
        await updateWrapper();
        await settle();
        await openMenu();
        const before = visibleValues();

        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();
        const whileOpen = visibleValues();
        await keydown(row('shared'), 'Escape');

        expect([whileOpen, visibleValues()]).toEqual([before, ['all', 'favorites', 'recent', 'groups', 'shared']]);
      });

      it('keeps the count while the menu is open when a set height is given after mount, and applies it on close', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        await openMenu();

        await resizeColumn(400);
        await wrapper.setProps({ maxVisible: 6 });
        await flushPromises();
        const whileOpen = visibleValues();
        await keydown(row('shared'), 'Escape');

        expect([whileOpen, visibleValues()]).toEqual([
          ['all', 'favorites', 'recent'], ['all', 'favorites', 'recent', 'groups'],
        ]);
      });

      it('keeps the count while the menu is open when the set height shrinks, and applies it on close', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(400);
        await openMenu();

        await resizeColumn(280);
        const whileOpen = visibleValues();
        await keydown(row('shared'), 'Escape');

        expect([whileOpen, visibleValues()]).toEqual([
          ['all', 'favorites', 'recent', 'groups'], ['all', 'favorites', 'recent'],
        ]);
      });

      // A raised cap is a changed input, not growth: at 360px (four items and More exactly) it shows the fourth item at
      // once with the menu closed, and so after the menu closes.
      it('shows an item a raised cap allows at a height that fits it exactly, once the menu closes', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(360);
        await openMenu();

        await wrapper.setProps({ maxVisible: 4 });
        await flushPromises();
        await keydown(row('shared'), 'Escape');

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent', 'groups']);
      });

      // 360px fits four items and More exactly, and a column that grows shows another item only with the band to spare.
      // Opening and closing the menu in between doesn't skip that.
      it('keeps the band after the menu closes, as when the column grew with the menu closed', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        await openMenu();

        await resizeColumn(360);
        await keydown(row('shared'), 'Escape');

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent']);
      });

      // The heights reported while the menu is open still count: 280px was checked, 400px replaced it, and removing
      // the height leaves the column at 280px again, which is not the height that was checked.
      it('checks the column again on close when other heights were reported while the menu was open', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        await openMenu();

        await resizeColumn(400);
        await resizeColumn('auto');
        await keydown(row('shared'), 'Escape');

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent', 'groups', 'shared']);
      });

      it('applies a raised cap once focus leaves the menu and More', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        await openMenu();
        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();

        const outside = document.body.appendChild(document.createElement('button'));
        row('shared').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));
        await flushPromises();

        outside.remove();
        expect(visibleValues()).toEqual(['all', 'favorites', 'recent', 'groups', 'shared']);
      });

      // Focus on a closed More stays there when a new selection repeats the column's height check: the check's
      // temporary layout shows every item and hides More, and focus would follow the selected item to it.
      it('keeps focus on a closed More when the selection changes at an exact-fit set height, with the cap at the item count', async () => {
        capped(6, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        more().element.focus();

        await wrapper.setProps({ modelValue: 'archived' });
        await flushPromises();

        expect([visibleValues(), document.activeElement]).toEqual([['all', 'favorites', 'archived'], more().element]);
      });

      // The check waits while More holds focus. Once focus leaves the control, it runs, and the height that was
      // removed in the meantime shows every item.
      it('shows every item once focus leaves a held More and the set height was removed', async () => {
        const outside = document.body.appendChild(document.createElement('button'));
        capped(6, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        more().element.focus();
        await wrapper.setProps({ modelValue: 'archived' });
        await flushPromises();
        const held = visibleValues();
        releaseHeight();

        // The control lays out again in a timeout after focusout, once the focus move has settled.
        outside.focus();
        await new Promise(resolve => setTimeout(resolve));
        await flushPromises();

        outside.remove();
        expect([held, visibleValues()]).toEqual([['all', 'favorites', 'archived'], ITEMS]);
      });

      // The same, with the height removed while the menu is open: the count is right once it closes.
      it('shows the cap once the menu closes, after the cap is raised and the set height removed with it open', async () => {
        vi.stubGlobal('CSS', { escape: value => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        await openMenu();
        row('shared').focus();
        releaseHeight();
        await wrapper.setProps({ maxVisible: 5 });
        await flushPromises();
        const whileOpen = visibleValues();

        await keydown(row('shared'), 'Escape');

        expect([whileOpen, visibleValues()]).toEqual([
          ['all', 'favorites', 'recent'],
          ['all', 'favorites', 'recent', 'groups', 'shared'],
        ]);
      });

      // An exact-fit height was checked, then another set height replaced it, and then it's removed: the check for
      // the first height doesn't stand for the column's height now.
      it('shows the cap once a different set height replaced an exact-fit one that is then removed', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        await resizeColumn(300);

        await resizeColumn('auto');

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent', 'groups', 'shared']);
      });

      // DLT-4082, second removal at the same height: auto, 300, auto, 300, auto. The column's first return to auto
      // was checked, and the second has to be checked again.
      it('shows the cap after a set height is removed a second time at the same height', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn(300);
        await resizeColumn('auto');
        await resizeColumn(300);
        await resizeColumn('auto');

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent', 'groups', 'shared']);
      });
    });

    it('holds the capped row while focus stays in the control, and lays it out once focus leaves', async () => {
      const outside = document.body.appendChild(document.createElement('button'));
      capped(3);
      await updateWrapper();
      await resize(1000);
      await openMenu();
      row('shared').click();
      await flushPromises();

      await keydown(item('shared').element, 'ArrowLeft');
      const held = [wrapper.props('modelValue'), visibleValues()];
      outside.focus();
      await new Promise(resolve => setTimeout(resolve));
      await nextTick();

      expect([held, visibleValues()]).toEqual([['favorites', ['all', 'favorites', 'shared']], ['all', 'favorites', 'recent']]);
      outside.remove();
    });

    it('keeps each item\'s place in the whole set', async () => {
      capped(2, { modelValue: 'archived' });
      await updateWrapper();

      await resize(1000);

      expect(['all', 'archived'].map(value => [item(value).attributes('aria-posinset'), item(value).attributes('aria-setsize')]))
        .toEqual([['1', '6'], ['6', '6']]);
    });

    it('goes from the last item within the cap to More', async () => {
      capped(3, { activationMode: 'manual' });
      await updateWrapper();
      await resize(1000);
      item('recent').element.focus();

      await keydown(item('recent').element, 'ArrowRight');

      expect(document.activeElement).toBe(more().element);
    });

    it('closes an open menu and focuses the selected item when removals leave nothing beyond the cap', async () => {
      const values = ref(ITEMS);
      capped(4, { modelValue: 'favorites' });
      mockSlot = () => values.value.map(value => h(DtSegmentedControlItem, { key: value, value }, () => value));
      await updateWrapper();
      await resize(1000);
      await openMenu();
      rows()[0].focus();

      values.value = ITEMS.slice(0, 4);
      await flushPromises();
      await resize(1000);

      expect([rows().length, document.activeElement]).toEqual([0, item('favorites').element]);
    });

    // Hidden (no room), the control lays out nothing when the item leaves; shown again much later, it lays out anew.
    it('leaves focus on the page when the focused menu row\'s item leaves while the control is hidden', async () => {
      vi.stubGlobal('CSS', { escape: value => value });
      const values = ref(ITEMS);
      capped(3);
      mockSlot = () => values.value.map(value => h(DtSegmentedControlItem, { key: value, value }, () => value));
      await updateWrapper();
      await resize(1000);
      await openMenu();
      rows()[0].focus();

      await resize(0);
      values.value = ITEMS.filter(value => value !== 'groups');
      await flushPromises();
      await resize(1000);

      expect(document.activeElement).toBe(document.body);
    });

    // The control in another document (an iframe the page renders into): it's that document's focus that drops.
    it('focuses the selected item when removals empty the menu, in another document', async () => {
      const frame = document.body.appendChild(document.createElement('iframe'));
      const frameDoc = frame.contentDocument;
      const values = ref(ITEMS);
      const valueItems = () => values.value.map(value => h(DtSegmentedControlItem, { key: value, value }, () => value));
      wrapper = mount(DtSegmentedControl, {
        attachTo: frameDoc.body.appendChild(frameDoc.createElement('div')),
        props: { ariaLabel: 'Contacts filter', maxVisible: 4, modelValue: 'favorites' },
        slots: { default: valueItems },
        global: { plugins: [DtFocustrapDirective] },
      });
      await flushPromises();
      await resize(1000);
      await openMenu();
      frameDoc.querySelector('[data-qa="dt-segmented-control-overflow-item"]').focus();

      values.value = ITEMS.slice(0, 4);
      await flushPromises();
      await resize(1000);

      expect(frameDoc.activeElement).toBe(item('favorites').element);
      frame.remove();
    });

    // An item added at the same time isn't measured yet, so the layout waits for it; meanwhile focus moves on.
    // The new item isn't measured yet, so its layout waits; meanwhile focus leaves the row, which is still there.
    it('leaves focus where the user moved it after an item is added while a menu row had focus', async () => {
      const values = ref(ITEMS);
      capped(3);
      mockSlot = () => values.value.map(value => h(DtSegmentedControlItem, { key: value, value }, () => value));
      await updateWrapper();
      await resize(1000);
      await openMenu();
      rows()[0].focus();

      values.value = [...ITEMS, 'new'];
      await flushPromises();
      document.activeElement.blur();
      await resize(1000);

      expect(document.activeElement).toBe(document.body);
    });

    // No item in the row can take focus, so More, an enabled button in the tab order, is how the keyboard gets in.
    it('keeps More a Tab stop when every item in the row is disabled', async () => {
      capped(2, { modelValue: 'missing' });
      mockItemProps = { all: { disabled: true }, favorites: { disabled: true } };
      await updateWrapper();

      await resize(1000);

      expect([moreShows(), more().attributes('tabindex'), more().attributes('disabled')]).toEqual([true, undefined, undefined]);
    });
  });

  describe('Default mode', () => {
    it('renders no More, and its radiogroup as before, without overflow', async () => {
      mockProps = { overflow: undefined };
      await updateWrapper();

      expect([
        wrapper.find('[data-qa="dt-segmented-control-more"]').exists(),
        wrapper.find('[data-qa="dt-segmented-control"]').element === wrapper.element,
      ]).toEqual([false, true]);
    });

    it.each([undefined, 'menu'])('handles an arrow key before a keydown listener given to the control (overflow %s)', async overflow => {
      let handled;
      mockProps = { overflow, onKeydown: event => { handled = event.defaultPrevented; } };
      await updateWrapper();
      item('all').element.focus();

      await keydown(item('all').element, 'ArrowRight');

      expect(handled).toBe(true);
    });

    it('gives its items a select that returns a promise, as before, without the indicator transition too', async () => {
      let select;
      const CustomItem = { setup: () => { select = inject(SEGMENTED_CONTROL_SELECT_KEY); return () => null; } };
      mockProps = { overflow: undefined, showIndicatorTransition: false };
      mockSlot = () => [...items(), h(CustomItem, { key: 'custom' })];
      await updateWrapper();

      const result = select('favorites');

      expect(typeof result?.then).toBe('function');
    });
  });
});
