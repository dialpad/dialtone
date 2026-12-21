import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import type { Mock } from 'vitest';
import { ScrollbarAdapterContext } from '../../common/scrollbar/scrollbar_adapter_key';
import { finishTransitions } from '../../tests/helpers/transition';
import { DropdownScrollbarDefaultContext } from '../Dropdown/DropdownConstants';
import { TOOLTIP_DELAY_MS } from '../Tooltip/TooltipConstants';
import { DtSegmentedControl, type DtSegmentedControlProps } from './SegmentedControl';
import { DtSegmentedControlItem, type DtSegmentedControlItemProps } from './SegmentedControlItem';
import { SEGMENTED_CONTROL_SELECT_KEY, type SegmentedControlSelect } from './SegmentedControlConstants';

// jsdom has no layout: this stands in for ResizeObserver, and `resize` feeds the sizes a browser would report.
class ResizeObserverStub {
  static instances: ResizeObserverStub[] = [];

  callback: ResizeObserverCallback;
  targets = new Set<Element>();

  constructor (callback: ResizeObserverCallback) {
    this.callback = callback;
    ResizeObserverStub.instances.push(this);
  }

  observe (el: Element) { this.targets.add(el); }
  unobserve (el: Element) { this.targets.delete(el); }
  disconnect () { this.targets.clear(); }
}

const ITEMS = ['all', 'favorites', 'recent', 'groups', 'shared', 'archived'];
const LABELS: Record<string, string> = {
  all: 'All', favorites: 'Favorites', recent: 'Recent', groups: 'Groups', shared: 'Shared', archived: 'Archived',
};
// In a row, items grow to fill it, so the control reads each one's natural size from its content: its label's width.
let labelWidths: Record<string, number> = {};

// Vue's modelValue is the selection the control starts with: the React control holds it (defaultValue).
const baseProps: Partial<DtSegmentedControlProps> = { ariaLabel: 'Contacts filter', overflow: 'menu' };
let mockProps: Partial<DtSegmentedControlProps> = {};
let mockItemProps: Record<string, Partial<DtSegmentedControlItemProps>> = {};
let mockSlot: (() => ReactNode) | null = null;

const must = <T,>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error('expected a value');
  return value;
};

const settle = () => act(async () => { await new Promise<void>(resolve => setTimeout(resolve, 0)); });

interface TippyLike {
  placement?: string;
  popperOptions?: { modifiers?: { name?: string; options?: { fallbackPlacements?: string[] } }[] };
}

// The items' select, read from the context a custom item gets.
let select: SegmentedControlSelect | null = null;
function CustomItem () {
  const injected = useContext(SEGMENTED_CONTROL_SELECT_KEY);
  useEffect(() => { select = injected; }, [injected]);
  return null;
}

// An item whose value changes without the control or its children re-rendering.
interface ValueController { set: (value: string) => void }
function LastItem ({ controller }: { controller: ValueController }) {
  const [value, setValue] = useState('archived');
  useEffect(() => { controller.set = setValue; }, [controller]);
  return <DtSegmentedControlItem value={value}>Archived</DtSegmentedControlItem>;
}

describe('DtSegmentedControl overflow="menu" Tests', () => {
  let view: RenderResult;
  let valueChange: Mock<(value: string) => void>;
  let change: Mock<(value: string) => void>;

  const items = () => ITEMS.map(value => (
    <DtSegmentedControlItem key={value} value={value} {...mockItemProps[value]}>{LABELS[value]}</DtSegmentedControlItem>
  ));

  const ui = () => (
    <DtSegmentedControl
      defaultValue="all"
      {...baseProps}
      {...mockProps}
      onValueChange={valueChange}
      onChange={change}
    >
      {mockSlot ? mockSlot() : items()}
    </DtSegmentedControl>
  );

  const updateWrapper = async () => {
    view = render(ui(), { container: document.body.appendChild(document.createElement('div')) });
    await settle();
  };

  const setProps = async (patch: Partial<DtSegmentedControlProps>) => {
    mockProps = { ...mockProps, ...patch };
    view.rerender(ui());
    await settle();
  };

  const root = () => must(view.container.firstElementChild as HTMLElement | null);
  const box = () => must(view.container.querySelector<HTMLElement>('[data-qa="dt-segmented-control-overflow"]'));

  // Every item's label is 80px (or its own width), More 40px, the gap 0.
  const resize = async (available: number, widths: Record<string, number> = {}, more = 40) => {
    labelWidths = widths;
    const observer = must(ResizeObserverStub.instances
      .find(o => [...o.targets].some(t => (t as HTMLElement).dataset?.qa === 'dt-segmented-control-overflow')));
    const entries = [...observer.targets].map((target) => {
      const qa = (target as HTMLElement).dataset?.qa;
      if (qa === 'dt-segmented-control-overflow') {
        return { target, contentBoxSize: [{ inlineSize: available, blockSize: available }] };
      }
      const size = qa === 'dt-segmented-control-more' ? more : 80;
      return { target, borderBoxSize: [{ inlineSize: size, blockSize: size }] };
    }) as unknown as ResizeObserverEntry[];
    await act(async () => {
      observer.callback(entries, observer as unknown as ResizeObserver);
      await Promise.resolve();
    });
    await settle();
  };

  const allItems = () => [...root().querySelectorAll<HTMLElement>('[data-qa="dt-segmented-control-item"]')];
  const item = (value: string) => must(allItems().find(el => el.dataset.value === value));
  const visibleValues = () => allItems()
    .filter(el => !el.classList.contains('d-segmented-control__item--overflow-hidden'))
    .map(el => el.dataset.value);
  const more = () => must(root().querySelector<HTMLElement>('[data-qa="dt-segmented-control-more-trigger"]'));
  const moreShows = () => !must(root().querySelector('[data-qa="dt-segmented-control-more"]'))
    .classList.contains('d-segmented-control__more--hidden');
  const rows = () => [...document.querySelectorAll<HTMLElement>('[data-qa="dt-segmented-control-overflow-item"]')];
  const row = (value: string) => must(rows().find(r => r.dataset.value === value));
  const openMenu = async () => {
    fireEvent.click(more());
    await settle();
  };
  const keydown = async (el: Element, key: string) => {
    fireEvent.keyDown(el, { key, code: key === ' ' ? 'Space' : key });
    await settle();
  };
  const focus = (el: HTMLElement) => act(() => { el.focus(); });
  // DtTooltip renders its message and takes its placement options once it shows, after its delay.
  const showMoreTooltip = async () => {
    fireEvent.mouseEnter(more());
    await act(async () => { await new Promise(resolve => setTimeout(resolve, TOOLTIP_DELAY_MS + 50)); });
  };
  const selectedValue = () => allItems().find(el => el.getAttribute('aria-checked') === 'true')?.dataset.value;

  let realStyle: typeof window.getComputedStyle;

  beforeEach(() => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    valueChange = vi.fn();
    change = vi.fn();
    // A label's text width from labelWidths, and numeric paddings and gaps, which jsdom leaves empty.
    // jsdom's Range has no getBoundingClientRect at all. A label is 80px (or its own width), an icon 80px.
    Range.prototype.getBoundingClientRect = function getBoundingClientRect (this: Range) {
      const region = this.startContainer as HTMLElement;
      const value = region.closest?.<HTMLElement>('[data-qa="dt-segmented-control-item"]')?.dataset.value ?? '';
      if (region.classList?.contains('d-btn__label')) return { width: labelWidths[value] ?? 80 } as DOMRect;
      return { width: region.classList?.contains('d-btn__icon') ? 80 : 0 } as DOMRect;
    };
    realStyle = window.getComputedStyle;
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = realStyle(el, pseudo);
      return new Proxy(style, {
        get (target, key) {
          const value = target[key as keyof CSSStyleDeclaration];
          if (typeof value === 'function') return value.bind(target);
          return /^(padding|border|margin|columnGap|rowGap)/.test(String(key)) && !value ? '0px' : value;
        },
      });
    });
  });

  afterEach(() => {
    view?.unmount();
    Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mockProps = {};
    mockItemProps = {};
    mockSlot = null;
    labelWidths = {};
    select = null;
    document.body.innerHTML = '';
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
      mockProps = { defaultValue: 'shared' };
      await updateWrapper();

      await resize(300);

      expect(visibleValues()).toEqual(['all', 'favorites', 'shared']);
    });

    it('keeps the selected item whole beside More, never More alone, when even that doesn\'t fit', async () => {
      mockProps = { defaultValue: 'groups' };
      await updateWrapper();

      await resize(60);

      expect([visibleValues(), moreShows()]).toEqual([['groups'], true]);
    });

    it('keeps the first item beside More, never More alone, when the value matches no item and nothing fits', async () => {
      mockProps = { defaultValue: 'missing' };
      await updateWrapper();

      await resize(60);

      expect([visibleValues(), moreShows()]).toEqual([['all'], true]);
    });

    it('pins an item given the selected value on the same element, without a resize', async () => {
      const controller: ValueController = { set: () => {} };
      mockProps = { defaultValue: 'picked' };
      // A wrapper re-renders on its own, so neither the control nor its children do.
      mockSlot = () => [...items().slice(0, -1), <LastItem key="last" controller={controller} />];
      await updateWrapper();
      await resize(300);

      await act(async () => { controller.set('picked'); });
      await settle();

      expect(visibleValues()).toEqual(['all', 'favorites', 'picked']);
    });
  });

  describe('Accessibility Tests', () => {
    it('names More by how many options it holds', async () => {
      await updateWrapper();

      await resize(300);

      expect(more().getAttribute('aria-label')).toBe('More, 3 options');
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
      mockSlot = () => ITEMS.map(value => (value === 'archived'
        ? (
            <DtSegmentedControlItem
              key={value}
              value={value}
              {...mockItemProps[value]}
              startIcon={<svg data-qa="archive-icon" />}
            />
          )
        : <DtSegmentedControlItem key={value} value={value}>{LABELS[value]}</DtSegmentedControlItem>));
      await updateWrapper();
      await resize(300);

      await openMenu();

      expect([row('archived').textContent?.trim(), Boolean(row('archived').querySelector('[data-qa="archive-icon"]'))])
        .toEqual(['Archived contacts', true]);
    });

    it('warns once about an item with no text name', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockSlot = () => ITEMS.map(value => (value === 'archived'
        ? <DtSegmentedControlItem key={value} value={value} startIcon={<svg />} />
        : <DtSegmentedControlItem key={value} value={value}>{LABELS[value]}</DtSegmentedControlItem>));
      await updateWrapper();
      await resize(300);

      // A narrower row: a new layout, which checks the names again.
      await resize(220);

      expect(warn.mock.calls.filter(([message]) => String(message).includes('"archived"'))).toHaveLength(1);
    });

    // A component's own menu has the Dialtone scrollbar on by default; the app's dropdown switch can turn it off.
    // Vue reads DtDropdown's `scrollbar` prop. In React the popover marks its content with
    // `data-overlayscrollbars-initialize` while the scrollbar is on (the app provides the adapter and the browser has
    // scroll-driven animations).
    it.each([
      [undefined, true],
      [false, false],
      [true, true],
    ])('gives the More menu the Dialtone scrollbar, with the app\'s dropdown switch %s: %s', async (appDefault, expected) => {
      vi.stubGlobal('ScrollTimeline', class {});
      const scrollbarAdapter = { hasStylesheet: () => true, create: () => null };
      view = render(
        <ScrollbarAdapterContext value={scrollbarAdapter}>
          <DropdownScrollbarDefaultContext value={appDefault}>{ui()}</DropdownScrollbarDefaultContext>
        </ScrollbarAdapterContext>,
        { container: document.body.appendChild(document.createElement('div')) },
      );
      await settle();
      await resize(300);
      await openMenu();

      expect(document.querySelector('[data-qa="dt-popover-content"]')?.hasAttribute('data-overlayscrollbars-initialize'))
        .toBe(expected);
    });

    // Vue reads DtTooltip's message prop; React shows the tooltip and reads its text.
    it('gives More the tooltip "More options", or the overflowTooltip text', async () => {
      await updateWrapper();
      await showMoreTooltip();
      const byDefault = document.querySelector('.d-tooltip')?.textContent?.trim();

      await setProps({ overflowTooltip: 'More filters' });

      expect([byDefault, document.querySelector('.d-tooltip')?.textContent?.trim()]).toEqual(['More options', 'More filters']);
    });

    it('shows More as a chevron pointing down in a row, and as "More" with a chevron toward the menu in a column', async () => {
      await updateWrapper();
      const inRow = [more().textContent?.trim(), Boolean(more().querySelector('.d-icon--chevron-down'))];

      await setProps({ orientation: 'vertical' });

      expect([...inRow, more().textContent?.trim(), Boolean(more().querySelector('.d-icon--chevron-right')),
        must(more().getAttribute('aria-label')).startsWith(must(more().textContent?.trim()))])
        .toEqual(['', true, 'More', true, true]);
    });

    // Vue reads DtTooltip's props; React reads the tippy instance DtTooltip keeps on More, once the tooltip has shown
    // and taken its options.
    it('opens More\'s tooltip above it, or below when there\'s no room above, never to a side', async () => {
      await updateWrapper();
      await showMoreTooltip();
      const tippy = must((more() as unknown as { _tippy?: { props: TippyLike } })._tippy).props;
      const flip = tippy.popperOptions?.modifiers?.find(modifier => modifier.name === 'flip');

      expect([tippy.placement, flip?.options?.fallbackPlacements]).toEqual(['top', ['bottom']]);
    });

    describe('Arrow keys and More, in a row', () => {
      it('goes from the row\'s last item to More, selecting nothing', async () => {
        mockProps = { activationMode: 'manual' };
        await updateWrapper();
        await resize(300);
        await focus(item('recent'));

        await keydown(item('recent'), 'ArrowRight');

        expect([document.activeElement, valueChange.mock.calls]).toEqual([more(), []]);
      });

      it('goes from More to the row\'s first item with Right, selecting it with automatic activation', async () => {
        mockProps = { defaultValue: 'favorites' };
        await updateWrapper();
        await resize(300);
        await focus(more());

        await keydown(more(), 'ArrowRight');

        expect([document.activeElement, valueChange.mock.calls[0]]).toEqual([item('all'), ['all']]);
      });

      it('goes from More to the row\'s last item with Left', async () => {
        mockProps = { activationMode: 'manual' };
        await updateWrapper();
        await resize(300);
        await focus(more());

        await keydown(more(), 'ArrowLeft');

        expect(document.activeElement).toBe(item('recent'));
      });

      it('goes to More with End', async () => {
        await updateWrapper();
        await resize(300);
        await focus(item('all'));

        await keydown(item('all'), 'End');

        expect(document.activeElement).toBe(more());
      });

      it('skips a disabled item at the end of the row on its way to More', async () => {
        mockProps = { activationMode: 'manual' };
        mockItemProps = { recent: { disabled: true } };
        await updateWrapper();
        await resize(300);
        await focus(item('favorites'));

        await keydown(item('favorites'), 'ArrowRight');

        expect(document.activeElement).toBe(more());
      });
    });

    describe('Arrow keys and More, in a column', () => {
      it('goes from the column\'s last item to More with Down, and back to it with Up', async () => {
        mockProps = { orientation: 'vertical', activationMode: 'manual' };
        await updateWrapper();
        await resize(300);
        await focus(item('recent'));

        await keydown(item('recent'), 'ArrowDown');
        const fromItem = document.activeElement;
        await keydown(more(), 'ArrowUp');

        expect([fromItem, document.activeElement]).toEqual([more(), item('recent')]);
      });

      it('goes from More to the column\'s first item with Down, without opening the menu', async () => {
        mockProps = { orientation: 'vertical', activationMode: 'manual' };
        await updateWrapper();
        await resize(300);
        await focus(more());

        await keydown(more(), 'ArrowDown');

        expect([document.activeElement, more().getAttribute('aria-expanded')]).toEqual([item('all'), 'false']);
      });

      it('opens the menu from More with Right, toward the chevron', async () => {
        mockProps = { orientation: 'vertical' };
        await updateWrapper();
        await resize(300);
        await focus(more());

        await keydown(more(), 'ArrowRight');

        expect(more().getAttribute('aria-expanded')).toBe('true');
      });

      it('opens the menu from More with Left in right to left, toward the mirrored chevron, and not with Right', async () => {
        mockProps = { orientation: 'vertical', dir: 'rtl' };
        await updateWrapper();
        await resize(300);
        await focus(more());

        await keydown(more(), 'ArrowRight');
        const afterRight = more().getAttribute('aria-expanded');
        await keydown(more(), 'ArrowLeft');

        expect([afterRight, more().getAttribute('aria-expanded')]).toEqual(['false', 'true']);
      });

      // The chevron mirrors with the dir attribute (:dir(rtl)), as Tabs' does; a CSS direction alone doesn't flip it.
      it('opens the menu toward the chevron when only a CSS direction is right to left', async () => {
        mockProps = { orientation: 'vertical', style: { direction: 'rtl' } };
        await updateWrapper();
        await resize(300);
        await focus(more());

        await keydown(more(), 'ArrowRight');

        expect(more().getAttribute('aria-expanded')).toBe('true');
      });
    });
  });

  describe('Interactivity Tests', () => {
    it('selects a picked row\'s item, closes the menu and focuses the item, now in the row', async () => {
      await updateWrapper();
      await resize(300);
      await openMenu();

      fireEvent.click(row('shared'));
      await settle();
      await resize(300);

      expect([
        change.mock.calls[0], more().getAttribute('aria-expanded'), visibleValues(), document.activeElement,
      ]).toEqual([['shared'], 'false', ['all', 'favorites', 'shared'], item('shared')]);
    });

    it('focuses the picked item only once it no longer has the overflow-hidden class', async () => {
      await updateWrapper();
      await resize(300);
      await openMenu();
      const hiddenAtFocus: boolean[] = [];
      const picked = item('shared');
      const realFocus = picked.focus.bind(picked);
      vi.spyOn(picked, 'focus').mockImplementation((options) => {
        hiddenAtFocus.push(picked.classList.contains('d-segmented-control__item--overflow-hidden'));
        realFocus(options);
      });

      fireEvent.click(row('shared'));
      await settle();
      await resize(300);

      expect(hiddenAtFocus).toEqual([false]);
    });

    it('updates an open More row when a hidden item\'s children change', async () => {
      const slot = (count: number) => () => ITEMS.map(value => (
        <DtSegmentedControlItem key={value} value={value}>
          {value === 'archived' ? `Count: ${count}` : LABELS[value]}
        </DtSegmentedControlItem>
      ));
      mockSlot = slot(1);
      await updateWrapper();
      await resize(300);
      await openMenu();
      expect(row('archived').textContent).toContain('Count: 1');

      mockSlot = slot(2);
      await setProps({});

      expect(row('archived').textContent).toContain('Count: 2');
    });

    it('keeps the menu open and the selection when before-change cancels a pick', async () => {
      mockProps = { onBeforeChange: event => event.preventDefault() };
      await updateWrapper();
      await resize(300);
      await openMenu();

      fireEvent.click(row('shared'));
      await settle();

      expect([valueChange.mock.calls, more().getAttribute('aria-expanded')]).toEqual([[], 'true']);
    });

    it('closes the menu with Escape and focuses More', async () => {
      await updateWrapper();
      await resize(300);
      await openMenu();

      await keydown(row('groups'), 'Escape');

      expect([more().getAttribute('aria-expanded'), document.activeElement]).toEqual(['false', more()]);
    });

    it('holds the row while focus stays in the control, and lays it out again once focus leaves', async () => {
      const outside = document.body.appendChild(document.createElement('button'));
      await updateWrapper();
      await resize(300);
      await openMenu();
      fireEvent.click(row('shared'));
      await settle();
      await resize(300);

      await keydown(item('shared'), 'ArrowLeft');
      await resize(300);
      const held = [selectedValue(), visibleValues()];
      await act(async () => {
        outside.focus();
        await new Promise(resolve => setTimeout(resolve));
      });
      await settle();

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

      await setProps({ overflow: undefined });
      await setProps({ overflow: 'menu' });
      await resize(300);
      await openMenu();

      expect(placesOf()).toEqual(ITEMS.map(() => 1));
    });

    it('measures More afresh when overflow comes back on after a size change', async () => {
      await updateWrapper();
      await resize(300, {}, 80);
      await setProps({ overflow: undefined });
      await setProps({ size: 200 });

      await setProps({ overflow: 'menu' });
      // More is half as wide now: the row has room for a third item.
      await resize(300, {}, 40);

      expect(visibleValues()).toEqual(['all', 'favorites', 'recent']);
    });

    it('keeps a tab stop on the first item after overflow is turned off, with a value that matches no item', async () => {
      mockProps = { defaultValue: 'missing' };
      await updateWrapper();
      await resize(480);

      await setProps({ overflow: undefined });

      expect(item('all').getAttribute('tabindex')).toBe('0');
    });

    it('gives a dir set on the control to the box that holds the row and More', async () => {
      mockProps = { dir: 'rtl' };
      await updateWrapper();

      expect(box().getAttribute('dir')).toBe('rtl');
    });

    it('takes More along when the control is made inert, hidden or aria-hidden', async () => {
      mockProps = { inert: true, hidden: true, 'aria-hidden': 'true' };
      await updateWrapper();

      expect([box().getAttribute('inert'), box().getAttribute('hidden'), box().getAttribute('aria-hidden')])
        .toEqual(['', '', 'true']);
    });

    it('keeps every item\'s place in the set after an orientation change, when everything fits', async () => {
      await updateWrapper();
      await resize(300);

      await setProps({ orientation: 'vertical' });
      await resize(600);

      expect(allItems().map(el => el.getAttribute('aria-posinset'))).toEqual(['1', '2', '3', '4', '5', '6']);
    });

    it('goes from the row\'s last item to More past an item the consumer hides', async () => {
      mockProps = { activationMode: 'manual' };
      await updateWrapper();
      // "archived" has no size: hidden by the consumer, so it's neither in the row nor in the menu.
      await resize(300, { archived: 0 });
      await focus(item('recent'));

      await keydown(item('recent'), 'ArrowRight');

      expect(document.activeElement).toBe(more());
    });

    it('moves focus from More to an enabled item when More goes away and the selected item is disabled', async () => {
      mockItemProps = { all: { disabled: true } };
      await updateWrapper();
      await resize(300);
      await focus(more());

      // Every item fits, with the band to spare coming back from overflow.
      await resize(600);

      expect(document.activeElement).toBe(item('favorites'));
    });

    it('names its radiogroup with an aria-labelledby given to the control', async () => {
      mockProps = { ariaLabel: undefined, 'aria-labelledby': 'filter-heading' };
      await updateWrapper();

      expect([
        root().querySelector('[role="radiogroup"]')?.getAttribute('aria-labelledby'),
        box().getAttribute('aria-labelledby'),
      ]).toEqual(['filter-heading', null]);
    });

    it('keeps an item valued "constructor" in the row', async () => {
      mockProps = { defaultValue: 'constructor' };
      mockSlot = () => ['constructor', ...ITEMS.slice(1)]
        .map(value => <DtSegmentedControlItem key={value} value={value}>{value}</DtSegmentedControlItem>);
      await updateWrapper();

      await resize(300);

      expect(visibleValues()).toContain('constructor');
    });

    it('keeps a selected item valued "" in the row, pinned', async () => {
      mockProps = { defaultValue: '' };
      mockSlot = () => [...ITEMS.slice(0, 5), '']
        .map(value => <DtSegmentedControlItem key={value} value={value}>{value || 'Any'}</DtSegmentedControlItem>);
      await updateWrapper();

      await resize(300);

      expect(visibleValues()).toEqual(['all', 'favorites', '']);
    });

    it('gives an item valued "menu" a row id other than the menu\'s', async () => {
      mockSlot = () => [...ITEMS.slice(0, 5), 'menu']
        .map(value => <DtSegmentedControlItem key={value} value={value}>{value}</DtSegmentedControlItem>);
      await updateWrapper();
      await resize(300);

      await openMenu();

      expect(row('menu').id).not.toBe(more().getAttribute('aria-controls'));
    });

    it('closes the menu when the control is made inert while it\'s open', async () => {
      await updateWrapper();
      await resize(300);
      await openMenu();

      await act(async () => { root().setAttribute('inert', ''); });
      await settle();

      expect(more().getAttribute('aria-expanded')).toBe('false');
    });

    it('closes the menu and selects nothing on a pick once the control has been made inert', async () => {
      await updateWrapper();
      await resize(300);
      await openMenu();
      // The menu renders in the body, outside the inert control.
      root().setAttribute('inert', '');

      fireEvent.click(row('groups'));
      await settle();

      expect([valueChange.mock.calls, more().getAttribute('aria-expanded')]).toEqual([[], 'false']);
    });

    it('consumes Space on a disabled row', async () => {
      mockItemProps = { shared: { disabled: true } };
      await updateWrapper();
      await resize(300);
      await openMenu();
      const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });

      act(() => { row('shared').dispatchEvent(event); });

      expect(event.defaultPrevented).toBe(true);
    });
  });

  // Without overflow: the cap alone turns More on. 1000px is room for every item.
  describe('maxVisible', () => {
    // Vue's modelValue is the selection the control starts with: the React control holds it (defaultValue).
    const capped = (maxVisible: number, props: Partial<DtSegmentedControlProps> = {}) => {
      mockProps = { overflow: undefined, maxVisible, ...props };
    };
    // The items as values, re-rendered with setProps({}) once `values` changes (Vue's ref).
    let values: string[] = ITEMS;
    const valueItems = () => values.map(value => (
      <DtSegmentedControlItem key={value} value={value}>{value}</DtSegmentedControlItem>
    ));

    afterEach(() => {
      values = ITEMS;
    });

    it('turns More on by itself, and shows at most that many items', async () => {
      capped(4);
      await updateWrapper();

      await resize(1000);

      expect([visibleValues(), moreShows(), more().getAttribute('aria-label')])
        .toEqual([['all', 'favorites', 'recent', 'groups'], true, 'More, 2 options']);
    });

    it('warns about a cap below 1 and renders the control as if it were unset', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      capped(0);
      await updateWrapper();

      expect([
        view.container.querySelector('[data-qa="dt-segmented-control-overflow"]') !== null,
        warn.mock.calls.some(([message]) => String(message).includes('"maxVisible"')),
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

      expect([rows().map(r => r.dataset.value), more().getAttribute('aria-label')]).toEqual([['archived'], 'More, 1 option']);
    });

    it('lays out again for an item added at runtime', async () => {
      capped(3);
      mockSlot = valueItems;
      await updateWrapper();
      await resize(1000);

      values = ['new', ...ITEMS];
      await setProps({});
      await resize(1000);

      expect(visibleValues()).toEqual(['new', 'all', 'favorites']);
    });

    it('lays out again for a new cap, and renders as before once the cap is unset', async () => {
      capped(4);
      await updateWrapper();
      await resize(1000);

      await setProps({ maxVisible: 2 });
      const lowered = visibleValues();
      await setProps({ maxVisible: undefined });

      expect([lowered, view.container.querySelector('[data-qa="dt-segmented-control-more"]') !== null])
        .toEqual([['all', 'favorites'], false]);
    });

    // Every item fits 490px (480px), but not with the band to spare (16px) that coming back from overflow by width needs.
    // The cap, not the width, put the rest in the menu, so raising it shows them at once.
    it('shows every item once the cap is raised to the item count, in a row they only just fit', async () => {
      capped(3);
      await updateWrapper();
      await resize(490);

      await setProps({ maxVisible: 6 });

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
      let height: number | 'auto' = 'auto';
      const columnHeight = () => (height === 'auto' ? visibleValues().length * 80 + (moreShows() ? 40 : 0) : height);
      const resizeColumn = async (newHeight: number | 'auto' = height) => {
        height = newHeight;
        box().getBoundingClientRect = () => ({ height: columnHeight() }) as DOMRect;
        must(root().querySelector<HTMLElement>('[data-qa="dt-segmented-control-more"]'))
          .getBoundingClientRect = () => ({ height: 40 }) as DOMRect;
        await resize(columnHeight());
      };

      // As the control's CSS has it: the hidden items and a hidden More are out of the flow.
      let style: HTMLStyleElement;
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

        await setProps({ maxVisible: 5 });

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
        await settle();

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent']);
      });

      // A set height equal to the column's height resizes nothing, so no measurement comes before the cap is raised.
      it('keeps to a set height the column gets at its own height, once the cap is raised', async () => {
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        height = columnHeight();

        await setProps({ maxVisible: 5 });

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

        await setProps({ maxVisible: undefined });
        await resizeColumn();

        expect([visibleValues(), moreShows()]).toEqual([ITEMS, false]);
      });

      // A height set or removed without changing the column's size fires no observer. `releaseHeight` stands for that:
      // the column's height changes for the page, and nothing is reported. The next layout is the earliest that knows.
      const releaseHeight = () => {
        height = 'auto';
        box().getBoundingClientRect = () => ({ height: columnHeight() }) as DOMRect;
      };
      const nextLayout = async () => {
        await setProps({ value: 'favorites' });
        await settle();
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
        vi.stubGlobal('CSS', { escape: (value: string) => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        await openMenu();
        await focus(row('shared'));

        await setProps({ maxVisible: 5 });

        expect([visibleValues(), rows().length > 0, document.activeElement]).toEqual([
          ['all', 'favorites', 'recent'], true, row('shared'),
        ]);
      });

      // DLT-4082, the count never changes while More's menu is open: a raised cap applies once, when the menu closes.
      it('keeps the count while the menu is open in a column with no set height, and applies the raised cap on close', async () => {
        vi.stubGlobal('CSS', { escape: (value: string) => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        await openMenu();

        await setProps({ maxVisible: 5 });
        const whileOpen = visibleValues();
        await keydown(row('shared'), 'Escape');

        expect([whileOpen, visibleValues()]).toEqual([
          ['all', 'favorites', 'recent'], ['all', 'favorites', 'recent', 'groups', 'shared'],
        ]);
      });

      it('keeps the count while the menu is open when the set height shrinks, and applies it on close', async () => {
        vi.stubGlobal('CSS', { escape: (value: string) => value });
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
        vi.stubGlobal('CSS', { escape: (value: string) => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(360);
        await openMenu();

        await setProps({ maxVisible: 4 });
        await keydown(row('shared'), 'Escape');

        expect(visibleValues()).toEqual(['all', 'favorites', 'recent', 'groups']);
      });

      // 360px fits four items and More exactly, and a column that grows shows another item only with the band to spare.
      // Opening and closing the menu in between doesn't skip that.
      it('keeps the band after the menu closes, as when the column grew with the menu closed', async () => {
        vi.stubGlobal('CSS', { escape: (value: string) => value });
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
        vi.stubGlobal('CSS', { escape: (value: string) => value });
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
        vi.stubGlobal('CSS', { escape: (value: string) => value });
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        await openMenu();
        await setProps({ maxVisible: 5 });

        const outside = document.body.appendChild(document.createElement('button'));
        await act(async () => {
          row('shared').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));
        });
        await settle();

        outside.remove();
        expect(visibleValues()).toEqual(['all', 'favorites', 'recent', 'groups', 'shared']);
      });

      // Focus on a closed More stays there when a new selection repeats the column's height check: the check's
      // temporary layout shows every item and hides More, and focus would follow the selected item to it.
      it('keeps focus on a closed More when the selection changes at an exact-fit set height, with the cap at the item count', async () => {
        capped(6, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        await focus(more());

        await setProps({ value: 'archived' });
        await settle();

        expect([visibleValues(), document.activeElement]).toEqual([['all', 'favorites', 'archived'], more()]);
      });

      // The check waits while More holds focus. Once focus leaves the control, it runs, and the height that was
      // removed in the meantime shows every item.
      it('shows every item once focus leaves a held More and the set height was removed', async () => {
        const outside = document.body.appendChild(document.createElement('button'));
        capped(6, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(280);
        await focus(more());
        await setProps({ value: 'archived' });
        await settle();
        const held = visibleValues();
        releaseHeight();

        // The control lays out again in a timeout after focusout, once the focus move has settled.
        await act(async () => {
          outside.focus();
          await new Promise(resolve => setTimeout(resolve));
        });
        await settle();

        outside.remove();
        expect([held, visibleValues()]).toEqual([['all', 'favorites', 'archived'], ITEMS]);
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
      fireEvent.click(row('shared'));
      await settle();

      await keydown(item('shared'), 'ArrowLeft');
      const held = [selectedValue(), visibleValues()];
      await act(async () => {
        outside.focus();
        await new Promise(resolve => setTimeout(resolve));
      });
      await settle();

      expect([held, visibleValues()]).toEqual([['favorites', ['all', 'favorites', 'shared']], ['all', 'favorites', 'recent']]);
      outside.remove();
    });

    it('keeps each item\'s place in the whole set', async () => {
      capped(2, { defaultValue: 'archived' });
      await updateWrapper();

      await resize(1000);

      expect(['all', 'archived'].map(value => [item(value).getAttribute('aria-posinset'), item(value).getAttribute('aria-setsize')]))
        .toEqual([['1', '6'], ['6', '6']]);
    });

    it('goes from the last item within the cap to More', async () => {
      capped(3, { activationMode: 'manual' });
      await updateWrapper();
      await resize(1000);
      await focus(item('recent'));

      await keydown(item('recent'), 'ArrowRight');

      expect(document.activeElement).toBe(more());
    });

    it('closes an open menu and focuses the selected item when removals leave nothing beyond the cap', async () => {
      capped(4, { defaultValue: 'favorites' });
      mockSlot = valueItems;
      await updateWrapper();
      await resize(1000);
      await openMenu();
      await focus(rows()[0]);

      values = ITEMS.slice(0, 4);
      await setProps({});
      await resize(1000);

      expect([rows().length, document.activeElement]).toEqual([0, item('favorites')]);
    });

    // Hidden (no room), the control lays out nothing when the item leaves; shown again much later, it lays out anew.
    it('leaves focus on the page when the focused menu row\'s item leaves while the control is hidden', async () => {
      vi.stubGlobal('CSS', { escape: (value: string) => value });
      capped(3);
      mockSlot = valueItems;
      await updateWrapper();
      await resize(1000);
      await openMenu();
      // The menu's enter transition ends before the row takes focus, so nothing later moves focus off it.
      await finishTransitions();
      await focus(rows()[0]);

      await resize(0);
      values = ITEMS.filter(value => value !== 'groups');
      await setProps({});
      await resize(1000);

      expect(document.activeElement).toBe(document.body);
    });

    // The control in another document (an iframe the page renders into): it's that document's focus that drops.
    it('focuses the selected item when removals empty the menu, in another document', async () => {
      const frame = document.body.appendChild(document.createElement('iframe'));
      const frameDoc = must(frame.contentDocument);
      capped(4, { defaultValue: 'favorites' });
      mockSlot = valueItems;
      view = render(ui(), { container: frameDoc.body.appendChild(frameDoc.createElement('div')) });
      await settle();
      await resize(1000);
      await openMenu();
      await focus(must(frameDoc.querySelector<HTMLElement>('[data-qa="dt-segmented-control-overflow-item"]')));

      values = ITEMS.slice(0, 4);
      await setProps({});
      await resize(1000);

      expect(frameDoc.activeElement).toBe(item('favorites'));
      frame.remove();
    });

    // The new item isn't measured yet, so its layout waits; meanwhile focus leaves the row, which is still there.
    it('leaves focus where the user moved it after an item is added while a menu row had focus', async () => {
      capped(3);
      mockSlot = valueItems;
      await updateWrapper();
      await resize(1000);
      await openMenu();
      // The menu's enter transition ends before the row takes focus (the popover moves focus into its content when it
      // does), so nothing later moves focus back in after the user has moved it on. Vue's stubbed transition ends at once.
      await finishTransitions();
      await focus(rows()[0]);

      values = [...ITEMS, 'new'];
      await setProps({});
      act(() => { (document.activeElement as HTMLElement | null)?.blur(); });
      await resize(1000);

      expect(document.activeElement).toBe(document.body);
    });

    // No item in the row can take focus, so More, an enabled button in the tab order, is how the keyboard gets in.
    it('keeps More a Tab stop when every item in the row is disabled', async () => {
      capped(2, { defaultValue: 'missing' });
      mockItemProps = { all: { disabled: true }, favorites: { disabled: true } };
      await updateWrapper();

      await resize(1000);

      expect([moreShows(), more().getAttribute('tabindex'), more().getAttribute('disabled')]).toEqual([true, null, null]);
    });
  });

  describe('Default mode', () => {
    it('renders no More, and its radiogroup as before, without overflow', async () => {
      mockProps = { overflow: undefined };
      await updateWrapper();

      expect([
        root().querySelector('[data-qa="dt-segmented-control-more"]') !== null,
        root().getAttribute('data-qa') === 'dt-segmented-control',
      ]).toEqual([false, true]);
    });

    it.each([undefined, 'menu'] as const)('handles an arrow key before a keydown listener given to the control (overflow %s)', async (overflow) => {
      let handled: boolean | undefined;
      mockProps = { overflow, onKeyDown: (event) => { handled = event.defaultPrevented; } };
      await updateWrapper();
      await focus(item('all'));

      await keydown(item('all'), 'ArrowRight');

      expect(handled).toBe(true);
    });

    it('gives its items a select that returns a promise, as before, without the indicator transition too', async () => {
      mockProps = { overflow: undefined, showIndicatorTransition: false };
      mockSlot = () => [...items(), <CustomItem key="custom" />];
      await updateWrapper();

      let result: Promise<void> | undefined;
      act(() => { result = must(select)('favorites'); });

      expect(typeof result?.then).toBe('function');
    });
  });
});
