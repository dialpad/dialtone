import { act, fireEvent, render, type RenderResult } from '@testing-library/react';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import type { Mock } from 'vitest';
import { DtLinkProvider, type DtRouterLinkProps } from '../../common/link';
import { ScrollbarAdapterContext } from '../../common/scrollbar/scrollbar_adapter_key';
import { finishTransitions } from '../../tests/helpers/transition';
import { DropdownScrollbarDefaultContext } from '../Dropdown/DropdownConstants';
import { DtTab, type DtTabProps } from './Tab';
import {
  DtTabGroup,
  type DtTabGroupChangeEvent,
  type DtTabGroupChangePayload,
  type DtTabGroupOverflowMenuProps,
  type DtTabGroupOverflowScope,
  type DtTabGroupProps,
} from './TabGroup';
import { DtTabOverflow, type DtTabOverflowSlotScope } from './TabOverflow';
import { useTabGroupContext } from './TabGroupContext';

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

const LABELS = ['Overview', 'Activity', 'Reports', 'Recordings', 'Analytics', 'Billing', 'Settings', 'Integrations',
  'Members', 'Audit log'];

const baseProps: DtTabGroupProps = { ariaLabel: 'Views', overflow: 'menu', selected: 'p1' };

type BeforeChange = (event: DtTabGroupChangeEvent, payload: { selected: string }) => void;
type Change = (payload: DtTabGroupChangePayload) => void;

interface MockSlots {
  tabs?: () => ReactNode;
  overflowTrigger?: DtTabGroupProps['overflowTrigger'];
  overflowItem?: DtTabGroupProps['overflowItem'];
}

let mockProps: Partial<DtTabGroupProps> = {};
let mockSlots: MockSlots = {};
let mockTabProps: Record<number, Partial<DtTabProps>> = {};
let mockHandlers: { onBeforeChange?: BeforeChange; onChange?: Change } = {};

// A router link as the app's router renders it: an anchor that navigates unless a listener prevented the click, and
// that marks itself aria-current="page" when its route is exactly the current one (Vue's RouterLink does).
const push = vi.fn();
let currentRoute = '';
// A route's href is built from its path and its query, which can be a URLSearchParams.
function routeHref (to: unknown) {
  if (typeof to !== 'object' || !to) return String(to);
  const { path, query } = to as { path?: string; query?: URLSearchParams };
  const search = query ? `?${query}` : '';
  return `${path}${search}`;
}
function PushLink({ to, replace: _replace, ref, onClick, ...rest }: DtRouterLinkProps) {
  return (
    <a
      aria-current={routeHref(to) === currentRoute ? 'page' : undefined}
      {...rest}
      ref={ref}
      href={routeHref(to)}
      onClick={event => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        event.preventDefault();
        push(to);
      }}
    />
  );
}

const tab = (i: number, children: ReactNode = LABELS[i - 1], extra: Partial<DtTabProps> = {}) => (
  <DtTab key={i} id={`${i}`} panelId={`p${i}`} {...mockTabProps[i]} {...extra}>{children}</DtTab>
);
const tabs = () => LABELS.map((label, i) => tab(i + 1, label));

// A component inside the tabs slot that changes its tabs without the group re-rendering.
interface TabsController { set: (ids: string[]) => void }
function StatefulTabs ({ controller, initial, children }: {
  controller: TabsController;
  initial: string[];
  children: (ids: string[]) => ReactNode;
}) {
  const [ids, setIds] = useState(initial);
  useEffect(() => { controller.set = setIds; }, [controller]);
  return <>{children(ids)}</>;
}

// A tabs slot that renders a new component type each time its parent renders, so the tabs remount.
function RecreatedTabs () {
  // Renders again with the group's context, so a new component type is made whenever the selection changes (not for
  // a change of focus or layout, which would remount the tab a pick has just focused).
  const { groupContext } = useTabGroupContext();
  return <Fragment key={groupContext.selected}>{tabs()}</Fragment>;
}

const must = <T,>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error('expected a value');
  return value;
};

// Vue Test Utils' attachTo: the component mounts in a new element inside the target.
const attachTo = (target: Element) => target.appendChild(document.createElement('div'));

// The props of the tippy instance DtPopover creates for the More menu, on its anchor element.
const tippyProps = () => {
  const el = [...document.querySelectorAll('*')].find(e => (e as { _tippy?: unknown })._tippy);
  return must((el as unknown as { _tippy?: { props: Record<string, unknown> } } | undefined)?._tippy).props;
};

const settle = () => act(async () => { await new Promise<void>(resolve => setTimeout(resolve, 0)); });
const stubCssEscape = () => vi.stubGlobal('CSS', { escape: (value: string) => value, registerProperty: () => {} });
const warnMessages = (warn: Mock) => warn.mock.calls.map(([message]) => String(message));

describe('DtTabGroup overflow="menu" Tests', () => {
  let view: RenderResult;
  let root: HTMLElement;
  let beforeChange: Mock<BeforeChange>;
  let change: Mock<Change>;
  // Aborted after each test, so a test's document listeners don't record a later test's events.
  let listeners = new AbortController();

  const groupUi = () => (
    <DtLinkProvider component={PushLink}>
      <DtTabGroup
        {...baseProps}
        {...mockProps}
        tabs={mockSlots.tabs ? mockSlots.tabs() : tabs()}
        overflowTrigger={mockSlots.overflowTrigger}
        overflowItem={mockSlots.overflowItem}
        onBeforeChange={(event, payload) => {
          beforeChange(event, payload);
          mockHandlers.onBeforeChange?.(event, payload);
        }}
        onChange={payload => {
          change(payload);
          mockHandlers.onChange?.(payload);
        }}
      />
    </DtLinkProvider>
  );

  const updateWrapper = async (container?: HTMLElement) => {
    view = render(groupUi(), container ? { container } : undefined);
    root = must(view.container.querySelector<HTMLElement>('[data-qa="dt-tab-group"]'));
    await settle();
  };

  const setProps = async (patch: Partial<DtTabGroupProps>) => {
    mockProps = { ...mockProps, ...patch };
    view.rerender(groupUi());
    await settle();
  };

  // Re-renders the group, as a parent does when the state its tabs slot reads changes.
  const rerenderGroup = async () => {
    view.rerender(groupUi());
    await settle();
  };

  // The group inside a shadow root, as a web component would hold it, with a button after it there.
  const mountInShadowRoot = async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const mountPoint = document.createElement('div');
    shadow.appendChild(mountPoint);
    const after = document.createElement('button');
    shadow.appendChild(after);
    await updateWrapper(mountPoint);
    return { host, shadow, after };
  };

  const observerOf = () => must(ResizeObserverStub.instances
    .find(o => [...o.targets].some(t => (t as HTMLElement).dataset?.qa === 'dt-tab-group-menu')));

  const report = async (observer: ResizeObserverStub, sizeOf: (target: HTMLElement) => ResizeObserverEntry) => {
    const entries = [...observer.targets].map(target => sizeOf(target as HTMLElement));
    await act(async () => {
      observer.callback(entries, observer as unknown as ResizeObserver);
      await Promise.resolve();
    });
    await settle();
  };

  // Every tab is 80px (or its own size), More 70px (or its own size), the gap 0.
  const resize = async (available: number, sizes: Record<string, number> = {}, more = 70) => {
    await report(observerOf(), target => {
      const qa = target.dataset?.qa;
      if (qa === 'dt-tab-group-menu') {
        return { target, contentBoxSize: [{ inlineSize: available, blockSize: 40 }] } as unknown as ResizeObserverEntry;
      }
      const inlineSize = qa === 'dt-tab-group-more' ? more : (sizes[target.id.replace('dt-tab-', '')] ?? 80);
      return { target, borderBoxSize: [{ inlineSize, blockSize: 36 }] } as unknown as ResizeObserverEntry;
    });
  };

  const tabEl = (id: string) => must(document.getElementById(`dt-tab-${id}`));
  const allTabs = () => [...root.querySelectorAll<HTMLElement>('[data-qa="dt-tab"]')];
  const tablist = () => must(root.querySelector<HTMLElement>('[role="tablist"]'));
  const tabStops = () => allTabs().filter(el => el.getAttribute('tabindex') === '0').map(el => el.id);
  const visibleIds = () => allTabs()
    .filter(el => !el.classList.contains('d-tablist__item--overflow-hidden'))
    .map(el => el.id.replace('dt-tab-', ''));
  const trigger = () => must(root.querySelector<HTMLElement>('[data-qa="dt-tab-overflow"]'));
  const triggerName = () => must(root.querySelector('[data-qa="dt-tab-overflow-name"]')).textContent?.trim();
  const triggerText = () => trigger().querySelector('[aria-hidden="true"]')?.textContent?.trim();
  const headEl = () => must(root.querySelector<HTMLElement>('[data-qa="dt-tab-group-menu"]'));
  const moreWrapper = () => must(root.querySelector<HTMLElement>('[data-qa="dt-tab-group-more"]'));
  const rows = () => [...document.querySelectorAll<HTMLElement>('[data-qa="dt-tab-overflow-item"]')];
  const row = (id: string) => must(rows().find(r => r.dataset.tabId === id));
  const hasRow = (id: string) => rows().some(r => r.dataset.tabId === id);
  const click = async (el: Element) => {
    fireEvent.click(el);
    await settle();
  };
  const openMenu = () => click(trigger());
  const keydown = async (el: Element, key: string, extra: KeyboardEventInit = {}) => {
    fireEvent.keyDown(el, { key, code: key === ' ' ? 'Space' : key, ...extra });
    await settle();
  };
  const arrow = (key: string) => keydown(tablist(), key);
  const dispatch = async (el: EventTarget, event: Event) => {
    await act(async () => {
      el.dispatchEvent(event);
      await Promise.resolve();
    });
    await settle();
  };
  const activeId = () => document.activeElement?.id;

  beforeEach(() => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    beforeChange = vi.fn();
    change = vi.fn();
    push.mockClear();
    currentRoute = '';
  });

  afterEach(() => {
    listeners.abort();
    listeners = new AbortController();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mockProps = {};
    mockSlots = {};
    mockTabProps = {};
    mockHandlers = {};
  });

  describe('Presentation Tests', () => {
    it('keeps the tabs that fit beside More, in written order', async () => {
      await updateWrapper();

      await resize(390);

      expect(visibleIds()).toEqual(['1', '2', '3', '4']);
    });

    it('pins the selected tab last in the row when it doesn\'t fit in order', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();

      await resize(390);

      expect(visibleIds()).toEqual(['1', '2', '3', '9']);
    });

    it('lays out a group whose tab renders another DtTab as its root', async () => {
      // A tab component that renders a DtTab as its root registers once, with the DtTab it renders.
      const WrappedTab = () => <DtTab id="inner" panelId="p-inner">Inner</DtTab>;
      mockSlots = { tabs: () => [<WrappedTab key="wrapped" />, ...tabs()] };
      await updateWrapper();

      await resize(390);

      expect(headEl().classList).not.toContain('d-tablist__head--pending');
    });

    it('leaves a tab the consumer hides out of the layout, and keeps one tab stop', async () => {
      await updateWrapper();

      await resize(390, { 3: 0 });

      expect([
        visibleIds(),
        triggerName(),
        tabStops().length,
      ]).toEqual([['1', '2', '3', '4', '5'], 'More, 5 hidden tabs', 1]);
    });

    it('shows no More beside a lone tab too long for the row', async () => {
      mockSlots = { tabs: () => [<DtTab key={1} id="1" panelId="p1">A very long only tab</DtTab>] };
      await updateWrapper();

      await resize(180, { 1: 300 });

      expect([
        moreWrapper().classList.contains('d-tablist__head-more--hidden'),
        tabEl('1').classList.contains('d-tablist__item--overflow-truncated'),
      ]).toEqual([true, true]);
    });

    it('measures More afresh when the group\'s size changes', async () => {
      await updateWrapper();
      await resize(400, {}, 120);

      await setProps({ size: 100 });
      await resize(400, {}, 50);

      expect(visibleIds()).toEqual(['1', '2', '3', '4']);
    });

    // Invariant: after a size or orientation change, no layout uses the old More reserve. While only More shows, its
    // size says nothing about the reserve, so the group measures More again as on mount.
    it('measures More afresh when the group\'s size changes while only More shows', async () => {
      await updateWrapper();
      // 80px tabs and a 125px More in 160px: the selected tab doesn't fit beside More, so More shows alone.
      await resize(160, {}, 125);
      const collapsedBefore = headEl().classList.contains('d-tablist__head--collapsed');

      await setProps({ size: 100 });
      await resize(160, {}, 50);

      // A 50px More leaves room for the selected tab beside it.
      expect([collapsedBefore, headEl().classList.contains('d-tablist__head--collapsed'),
        visibleIds()]).toEqual([true, false, ['1']]);
    });

    // Same invariant: More is measured for the new reserve as More, not still showing the selected tab's label from
    // when it showed alone, which would size the reserve to that label.
    it('shows More, not the selected tab\'s label, when it\'s measured again after a size change', async () => {
      await updateWrapper();
      await resize(160, {}, 125);
      const textBefore = triggerText();

      await setProps({ size: 100 });

      expect([textBefore, triggerText()]).toEqual(['Overview', 'More']);
    });

    it('names More with the hidden count, in one run', async () => {
      await updateWrapper();

      await resize(390);

      expect(triggerName()).toBe('More, 6 hidden tabs');
    });

    it('gives each visible tab its place in the whole set', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();

      await resize(390);

      expect(['1', '9'].map(id => [tabEl(id).getAttribute('aria-posinset'), tabEl(id).getAttribute('aria-setsize')]))
        .toEqual([['1', '10'], ['9', '10']]);
    });

    it('shows More alone, named for the selected tab, when even it doesn\'t fit', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();

      await resize(100);

      expect([visibleIds(), tablist().classList.contains('d-tablist--overflow-collapsed'), triggerName()])
        .toEqual([[], true, 'Members, Views, 10 tabs']);
    });

    it('shows the selected tab\'s text on More alone', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();

      await resize(100);

      expect(triggerText()).toBe('Members');
    });

    it('names More alone without an empty field when the group has no label', async () => {
      mockProps = { selected: 'p9', ariaLabel: '' };
      await updateWrapper();

      await resize(100);

      expect(triggerName()).toBe('Members, 10 tabs');
    });

    it('gives #overflow the hidden count, the open state and the hidden tabs', async () => {
      const overflow = vi.fn((_scope: DtTabGroupOverflowScope) => <DtTabOverflow ariaLabel="More tabs" />);
      mockSlots = { overflowTrigger: overflow };
      await updateWrapper();

      await resize(390);

      const { count, open, hiddenTabs } = (overflow.mock.lastCall as [DtTabGroupOverflowScope])[0];
      expect([count, open, hiddenTabs[0]]).toEqual([6, false, { id: '5', panelId: 'p5', label: '', disabled: false }]);
    });

    it('gives each DtTabOverflow slot the icon size, the hidden count and the open state', async () => {
      const names = ['default', 'startIcon', 'endIcon', 'blockStartIcon', 'blockEndIcon', 'leading', 'trailing'] as const;
      const slots = Object.fromEntries(names.map(name => [name, vi.fn((_scope: DtTabOverflowSlotScope) => 'x')])) as
        Record<(typeof names)[number], Mock<(scope: DtTabOverflowSlotScope) => string>>;
      mockSlots = {
        overflowTrigger: (
          <DtTabOverflow
            startIcon={slots.startIcon}
            endIcon={slots.endIcon}
            blockStartIcon={slots.blockStartIcon}
            blockEndIcon={slots.blockEndIcon}
            leading={slots.leading}
            trailing={slots.trailing}
          >
            {slots.default}
          </DtTabOverflow>
        ),
      };
      await updateWrapper();

      await resize(390);

      expect(names.map(name => slots[name].mock.lastCall?.[0]))
        .toEqual(names.map(() => ({ iconSize: '300', count: 6, open: false })));
    });

    it('renames More alone when the selected tab\'s text changes', async () => {
      let members = 'Members';
      mockProps = { selected: 'p9' };
      mockSlots = { tabs: () => LABELS.map((label, i) => tab(i + 1, i === 8 ? members : label)) };
      await updateWrapper();
      await resize(100);

      members = 'Members (4)';
      await rerenderGroup();

      expect(triggerName()).toBe('Members (4), Views, 10 tabs');
    });

    describe('A named More', () => {
      it('takes aria-label as its whole name, in place of the hidden count', async () => {
        mockSlots = { overflowTrigger: () => <DtTabOverflow ariaLabel="More tabs, 6 hidden" /> };
        await updateWrapper();
        await resize(390);

        expect([trigger().getAttribute('aria-label'), root.querySelector('[data-qa="dt-tab-overflow-name"]') !== null])
          .toEqual(['More tabs, 6 hidden', false]);
      });

      // One test: the deprecation warns once per page, so a second test passing the old name wouldn't see it.
      it.skip('still takes the deprecated label with a development warning, and aria-label wins over it', () => {});
    });

    it('shows a labeled More\'s text when its default slot depends on the count', async () => {
      mockSlots = {
        overflowTrigger: (
          <DtTabOverflow ariaLabel="More tabs">
            {({ count }) => (count ? <span>{count} more</span> : null)}
          </DtTabOverflow>
        ),
      };
      await updateWrapper();

      await resize(390);

      expect(trigger().textContent).toContain('6 more');
    });

    it('gives More\'s slots the icon size of the legacy default size, as for 300', async () => {
      const endIcon = vi.fn((_scope: DtTabOverflowSlotScope) => 'x');
      mockProps = { size: 'default' };
      mockSlots = { overflowTrigger: <DtTabOverflow endIcon={endIcon} /> };
      await updateWrapper();

      await resize(390);

      expect((endIcon.mock.lastCall as [DtTabOverflowSlotScope])[0].iconSize).toBe('300');
    });

    it('shows the selected tab\'s start icon on More alone, with the same name', async () => {
      mockProps = { selected: 'p9' };
      mockSlots = {
        tabs: () => LABELS.map((label, i) => tab(i + 1, label, { startIcon: <svg data-qa={`tab-icon-${i + 1}`} /> })),
      };
      await updateWrapper();

      await resize(100);

      expect([trigger().querySelector('[data-qa="tab-icon-9"]') !== null, triggerName()])
        .toEqual([true, 'Members, Views, 10 tabs']);
    });

    it('names More alone for the selected tab\'s label, without its badge', async () => {
      mockProps = { selected: 'p9' };
      mockSlots = {
        tabs: () => LABELS.map((label, i) => tab(i + 1, label, { trailing: <span>12</span> })),
      };
      await updateWrapper();

      await resize(100);

      expect(triggerName()).toBe('Members, Views, 10 tabs');
    });

    // As its row is: an aria-label passed through to the tab wins over its label and text.
    it('names More alone for an aria-label passed through to the selected tab', async () => {
      mockProps = { selected: 'p9' };
      mockTabProps = { 9: { 'aria-label': 'Team members' } };
      await updateWrapper();

      await resize(100);

      expect(triggerName()).toBe('Team members, Views, 10 tabs');
    });
  });

  // Without overflow: the cap alone turns More on. 2000px is room for every tab.
  describe('maxVisible', () => {
    const capped = (maxVisible: number | undefined, props: Partial<DtTabGroupProps> = {}) => {
      mockProps = { overflow: undefined, maxVisible, ...props };
    };

    it('turns More on by itself, and shows at most that many tabs', async () => {
      capped(3);
      await updateWrapper();

      await resize(2000);

      expect([visibleIds(), triggerName()]).toEqual([['1', '2', '3'], 'More, 7 hidden tabs']);
    });

    // A cleared overflow control, or a consumer's null, is no overflow.
    it('turns More on by itself with overflow null', async () => {
      capped(3, { overflow: null });
      await updateWrapper();

      await resize(2000);

      expect(visibleIds()).toEqual(['1', '2', '3']);
    });

    it.each(['wrap', 'scroll'] as const)('ignores the cap with overflow="%s", with a warning', async overflow => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      capped(3, { overflow });
      await updateWrapper();

      expect([
        root.querySelector('[data-qa="dt-tab-group-menu"]') !== null,
        warnMessages(warn).filter(message => message.includes('maxVisible')).length,
      ]).toEqual([false, 1]);
    });

    it('counts a selected tab beyond the cap inside it, in the last place, at its place in the whole set', async () => {
      capped(3, { selected: 'p9' });
      await updateWrapper();

      await resize(2000);

      expect([visibleIds(), tabEl('9').getAttribute('aria-posinset'), tabEl('9').getAttribute('aria-setsize')])
        .toEqual([['1', '2', '9'], '9', '10']);
    });

    it('renders the tablist as before for a cap below 1, with a warning', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      capped(0);
      await updateWrapper();

      expect([
        root.firstElementChild?.getAttribute('role'),
        warnMessages(warn).some(message => message.includes('"maxVisible"')),
      ]).toEqual(['tablist', true]);
    });

    it('lays out again for a new cap, and renders the tablist as before once the cap is unset', async () => {
      capped(4);
      await updateWrapper();
      await resize(2000);

      await setProps({ maxVisible: 2 });
      const lowered = visibleIds();
      await setProps({ maxVisible: undefined });

      expect([lowered, root.firstElementChild?.getAttribute('role')]).toEqual([['1', '2'], 'tablist']);
    });

    it('moves focus to the next row when a wrapper removes the focused row\'s tab', async () => {
      stubCssEscape();
      const controller: TabsController = { set: () => {} };
      const ids = LABELS.map((_, i) => `${i + 1}`);
      capped(3);
      // A wrapper re-renders on its own, so the group doesn't.
      mockSlots = {
        tabs: () => (
          <StatefulTabs controller={controller} initial={ids}>
            {current => current.map(id => tab(Number(id)))}
          </StatefulTabs>
        ),
      };
      await updateWrapper();
      await resize(2000);
      await openMenu();
      await finishTransitions();
      act(() => row('4').focus());

      await act(async () => controller.set(ids.filter(id => id !== '4')));
      await settle();

      expect(document.activeElement).toBe(row('5'));
    });

    // A capped column shows the smaller of the cap and what fits its container's set height, or the cap when the
    // container sets no height: at mount, after a cap change, after the container's height changes, and once the cap
    // is unset.
    describe('in a column', () => {
      // Every tab and More are 36px tall. The column's height is a set height, or with 'auto' as tall as the tabs and
      // More it shows; before its first layout, More takes its place in the column too, hidden. With a set height the
      // tablist shrinks to what's left of it, as the column's CSS has it.
      let height: number | 'auto' = 'auto';
      const moreTakesPlace = () => headEl().classList.contains('d-tablist__head--pending') ||
        !moreWrapper().classList.contains('d-tablist__head-more--hidden');
      const tabsHeight = () => visibleIds().length * 36;
      const columnHeight = () => (height === 'auto' ? tabsHeight() + (moreTakesPlace() ? 36 : 0) : height);
      const resizeColumn = async (newHeight: number | 'auto' = height) => {
        height = newHeight;
        headEl().getBoundingClientRect = () => ({ height: columnHeight() }) as DOMRect;
        tablist().getBoundingClientRect = () => ({
          height: Math.min(tabsHeight(), columnHeight() - (moreTakesPlace() ? 36 : 0)),
        }) as DOMRect;
        moreWrapper().getBoundingClientRect = () => ({ height: 36 }) as DOMRect;
        await report(observerOf(), target => (target.dataset?.qa === 'dt-tab-group-menu'
          ? { target, contentBoxSize: [{ inlineSize: 120, blockSize: columnHeight() }] }
          : { target, borderBoxSize: [{ inlineSize: 120, blockSize: 36 }] }
        ) as unknown as ResizeObserverEntry);
      };

      // As the group's CSS has it: the hidden tabs and a hidden More are out of the flow.
      let style: HTMLStyleElement;
      beforeEach(() => {
        style = document.head.appendChild(document.createElement('style'));
        style.textContent = '.d-tablist__item--overflow-hidden, .d-tablist__head-more--hidden { position: absolute; }';
      });

      afterEach(() => {
        height = 'auto';
        style.remove();
      });

      // Capped at 3 the column is 144px tall (three tabs and More). Read as room, 144px would keep it at three.
      it('follows the cap alone in a column with no set height, also once the cap is raised', async () => {
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();

        await setProps({ maxVisible: 5 });

        expect(visibleIds()).toEqual(['1', '2', '3', '4', '5']);
      });

      // A size change measures the column again with every tab in it: with a set height, the tablist shrinks to it.
      it('shows the smaller of the cap and what fits in a column with a set height, also after a size change', async () => {
        capped(6, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(200);
        await resizeColumn();
        const atMount = visibleIds();

        await setProps({ size: 200 });
        await resizeColumn();
        await resizeColumn();

        expect([atMount, visibleIds()]).toEqual([['1', '2', '3', '4'], ['1', '2', '3', '4']]);
      });

      // 144px is three tabs and More exactly, as tall as a column with no set height that shows three. A set height
      // doesn't change when the tabs do, so no new measurement comes.
      // 200px fits four tabs beside More.
      it('shows the smaller of the cap and what fits a set height as the cap is raised and lowered', async () => {
        capped(2, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(200);
        await resizeColumn();
        const atTwo = visibleIds();

        await setProps({ maxVisible: 6 });
        const atSix = visibleIds();
        await setProps({ maxVisible: 3 });

        expect([atTwo, atSix, visibleIds()]).toEqual([['1', '2'], ['1', '2', '3', '4'], ['1', '2', '3']]);
      });

      it('keeps to a set height that the tabs it shows fill exactly', async () => {
        capped(6, { orientation: 'vertical' });
        await updateWrapper();

        await resizeColumn(144);
        await settle();

        expect(visibleIds()).toEqual(['1', '2', '3']);
      });

      it('shows every tab again once the cap is unset with overflow="menu" in a column with no set height', async () => {
        capped(3, { orientation: 'vertical', overflow: 'menu' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();

        await setProps({ maxVisible: undefined });
        await resizeColumn();

        expect(visibleIds()).toEqual(LABELS.map((_, i) => `${i + 1}`));
      });

      // A height set or removed without changing the column's size fires no observer. `releaseHeight` stands for that:
      // the column's height changes for the page, and nothing is reported. The next layout is the earliest that knows.
      const releaseHeight = () => {
        height = 'auto';
        headEl().getBoundingClientRect = () => ({ height: columnHeight() }) as DOMRect;
      };

      // DLT-4082, equal height removed: the set height equals the column's own height (three tabs and More) and is
      // then removed. No resize reports it, so the next layout (here a new selection) has to find it.
      it('shows the cap once a set height equal to the column\'s own height is removed', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        const atSetHeight = visibleIds();

        releaseHeight();
        await setProps({ selected: 'p2' });

        expect([atSetHeight, visibleIds()]).toEqual([['1', '2', '3'], ['1', '2', '3', '4', '5']]);
      });

      // A maximum height of 60px clamps the column once the check shows more tabs: it reads taller than the height
      // checked, and the group re-renders (and refreshes) before the check runs. It must settle on More alone.
      const clampedResize = async () => {
        const clamped = () => Math.min(columnHeight(), 60);
        headEl().getBoundingClientRect = () => ({ height: clamped() }) as DOMRect;
        tablist().getBoundingClientRect = () => ({ height: tabsHeight() }) as DOMRect;
        moreWrapper().getBoundingClientRect = () => ({ height: 36 }) as DOMRect;
        await report(observerOf(), target => (target.dataset?.qa === 'dt-tab-group-menu'
          ? { target, contentBoxSize: [{ inlineSize: 120, blockSize: clamped() }] }
          : { target, borderBoxSize: [{ inlineSize: 120, blockSize: 36 }] }
        ) as unknown as ResizeObserverEntry);
      };

      it('settles on More alone in a column whose maximum height clamps the check\'s layout', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();

        await clampedResize();
        await clampedResize();
        await clampedResize();
        await settle();

        expect(visibleIds()).toEqual([]);
      });

      // DLT-4082, More alone: only More fits the set height (36px), and the height is then removed.
      it('shows the cap once the set height is removed from a column that showed More alone', async () => {
        // As the group's CSS has it with More alone: the tablist leaves the flow, so neither a gap before More nor the
        // tablist's own edges count.
        style.textContent += '.d-tablist--overflow-collapsed { position: absolute; padding-block-start: 2px; } ' +
          '.d-tablist__head--collapsed { row-gap: 4px; }';
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(36);
        const alone = visibleIds();

        releaseHeight();
        await setProps({ selected: 'p2' });

        expect([alone, visibleIds()]).toEqual([[], ['1', '2', '3', '4', '5']]);
      });

      // DLT-4082, menu open at exact fit: the More menu is open at an exact-fit set height (144px) and the cap is
      // raised. The menu stays open and focus stays on its row.
      it('keeps the menu open and focus on its row when raising the cap at an exact-fit set height', async () => {
        // The row is found by its id; jsdom has no CSS.escape, and the ids need no escaping.
        stubCssEscape();
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        await openMenu();
        act(() => row('5').focus());

        await setProps({ maxVisible: 5 });

        expect([visibleIds(), rows().length > 0, document.activeElement]).toEqual([['1', '2', '3'], true, row('5')]);
      });

      // DLT-4082, the count never changes while More's menu is open: a raised cap applies once, when the menu closes.
      it('keeps the count while the menu is open in a column with no set height, and applies the raised cap on close', async () => {
        stubCssEscape();
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        await openMenu();

        await setProps({ maxVisible: 5 });
        const whileOpen = visibleIds();
        await keydown(row('5'), 'Escape');

        expect([whileOpen, visibleIds()]).toEqual([['1', '2', '3'], ['1', '2', '3', '4', '5']]);
      });

      it('keeps the count while the menu is open when the set height shrinks, and applies it on close', async () => {
        stubCssEscape();
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(200);
        await openMenu();

        await resizeColumn(144);
        const whileOpen = visibleIds();
        await keydown(row('5'), 'Escape');

        expect([whileOpen, visibleIds()]).toEqual([['1', '2', '3', '4'], ['1', '2', '3']]);
      });

      // A raised cap is a changed input, not growth: at 180px (four tabs and More exactly) it shows the fourth tab at
      // once with the menu closed, and so after the menu closes.
      it('shows a tab a raised cap allows at a height that fits it exactly, once the menu closes', async () => {
        stubCssEscape();
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(180);
        await openMenu();

        await setProps({ maxVisible: 4 });
        await keydown(row('5'), 'Escape');

        expect(visibleIds()).toEqual(['1', '2', '3', '4']);
      });

      // With the menu in More's wrapper, focus on a row is focus on More. The height just matched the content (a set
      // height equal to it, or none), which is only presumed absent until a layout shows more: that must not let a
      // smaller reported height shrink the held count.
      it('keeps the count with focus on a row in More\'s wrapper when the height only now equals the content', async () => {
        stubCssEscape();
        capped(10, { orientation: 'vertical', overflowMenuProps: { appendTo: 'parent' } });
        await updateWrapper();
        await resizeColumn(200);
        await openMenu();
        act(() => row('5').focus());

        // Four tabs and More now equal the column's height, while the observer reports a smaller one.
        headEl().getBoundingClientRect = () => ({ height: 180 }) as DOMRect;
        await report(observerOf(), target => (target.dataset?.qa === 'dt-tab-group-menu'
          ? { target, contentBoxSize: [{ inlineSize: 120, blockSize: 108 }] }
          : { target, borderBoxSize: [{ inlineSize: 120, blockSize: 36 }] }
        ) as unknown as ResizeObserverEntry);

        expect(visibleIds()).toEqual(['1', '2', '3', '4']);
      });

      it('keeps More alone while the menu is open when the set height grows, and applies it on close', async () => {
        stubCssEscape();
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(36);
        await openMenu();

        await resizeColumn(200);
        const whileOpen = visibleIds();
        await keydown(row('5'), 'Escape');

        expect([whileOpen, visibleIds()]).toEqual([[], ['1', '2', '3', '4']]);
      });

      // The heights reported while the menu is open still count: 144px was checked, 200px replaced it, and removing
      // the height leaves the column at 144px again, which is not the height that was checked.
      it('checks the column again on close when other heights were reported while the menu was open', async () => {
        stubCssEscape();
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        await openMenu();

        await resizeColumn(200);
        await resizeColumn('auto');
        await keydown(row('5'), 'Escape');

        expect(visibleIds()).toEqual(['1', '2', '3', '4', '5']);
      });

      it('applies a raised cap once the menu closes by a click outside it', async () => {
        stubCssEscape();
        capped(3, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn();
        await openMenu();
        await setProps({ maxVisible: 5 });

        const outside = document.body.appendChild(document.createElement('button'));
        await dispatch(row('4'), new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));

        outside.remove();
        expect(visibleIds()).toEqual(['1', '2', '3', '4', '5']);
      });

      // Focus on a closed More stays there when a new selection repeats the column's height check: the check's
      // temporary layout shows every tab and hides More, and focus would follow the selected tab to it.
      it('keeps focus on a closed More when the selection changes at an exact-fit set height, with the cap at the tab count', async () => {
        capped(10, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        act(() => trigger().focus());

        await setProps({ selected: 'p9' });

        expect([visibleIds(), document.activeElement]).toEqual([['1', '2', '9'], trigger()]);
      });

      // The check waits while More holds focus. Once focus leaves the group, it runs, and the height that was removed
      // in the meantime shows every tab.
      it('shows every tab once focus leaves a held More and the set height was removed', async () => {
        const outside = document.body.appendChild(document.createElement('button'));
        capped(10, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn(144);
        act(() => trigger().focus());
        await setProps({ selected: 'p9' });
        const held = visibleIds();
        releaseHeight();

        // The group lays out again in a timeout after focusout, once the focus move has settled.
        act(() => outside.focus());
        await settle();

        outside.remove();
        expect([held, visibleIds()]).toEqual([['1', '2', '9'], LABELS.map((_, i) => `${i + 1}`)]);
      });

      // DLT-4082, second removal at the same height: auto, 200, auto, 200, auto. The column's first return to auto
      // was checked, and the second has to be checked again.
      it('shows the cap after a set height is removed a second time at the same height', async () => {
        capped(5, { orientation: 'vertical' });
        await updateWrapper();
        await resizeColumn();
        await resizeColumn(200);
        await resizeColumn('auto');
        await resizeColumn(200);
        await resizeColumn('auto');

        expect(visibleIds()).toEqual(['1', '2', '3', '4', '5']);
      });
    });
  });

  describe('Vertical', () => {
    // A column: the layout runs on block sizes. Every tab (unless given its own height) and More are 36px tall.
    const resizeColumn = (available: number, heights: Record<string, number> = {}) =>
      report(observerOf(), target => (target.dataset?.qa === 'dt-tab-group-menu'
        ? { target, contentBoxSize: [{ inlineSize: 120, blockSize: available }] }
        : { target, borderBoxSize: [{ inlineSize: 120, blockSize: heights[target.id?.replace('dt-tab-', '')] ?? 36 }] }
      ) as unknown as ResizeObserverEntry);

    it('keeps the tabs that fit in the column, in written order, with the selected tab pinned last', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();

      await resizeColumn(200);

      expect([visibleIds(), triggerName()]).toEqual([['1', '2', '3', '9'], 'More, 6 hidden tabs']);
    });

    // Hiding a tab would otherwise narrow the column, which resizes the hidden tabs measured at its width: the observer
    // loops. The column keeps the width it has with every tab in it (120px in the stand-in measurements).
    it('keeps the column at its full width while tabs are in the menu, and fixes it with More alone', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      const head = () => headEl().getAttribute('style');

      await resizeColumn(200);
      const beside = head();
      await resizeColumn(60);

      expect([beside, head()]).toEqual(['min-inline-size: 120px;', 'min-inline-size: 120px; inline-size: 120px;']);
    });

    it('shows every tab again when the group turns into a column, until the column is measured', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();
      await resize(390);
      const inRow = visibleIds().length;

      await setProps({ orientation: 'vertical' });

      expect([inRow, visibleIds().length]).toEqual([4, 10]);
    });

    // The column's sizes are heights: a row laid out from them before it's measured would hide the wrong tabs.
    it('shows every tab again when a column turns into a row, until the row is measured', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      const inColumn = visibleIds().length;

      await setProps({ orientation: 'horizontal' });

      expect([inColumn < 10, visibleIds().length]).toEqual([true, 10]);
    });

    // A row would shorten the selected tab to fit; a column doesn't, even with room to spare beside More.
    it('shows More alone as soon as the selected tab doesn\'t fit beside it', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();

      await resizeColumn(150, { 9: 200 });

      expect([visibleIds(), triggerName()]).toEqual([[], 'Members, Views, 10 tabs']);
    });

    // Vue reads DtPopover's `offset` prop; the port reads the tippy instance DtPopover creates on its anchor.
    it('opens the column\'s menu beside More, clear of the divider', async () => {
      mockProps = { orientation: 'vertical' };
      await updateWrapper();
      await resizeColumn(200);
      await openMenu();

      expect(tippyProps().offset).toEqual([0, 13]);
    });

    // A new size remeasures the column with every tab in it, so the menu's rows go: the menu closes, and focus goes to
    // More, which is back once the column is measured.
    it('closes the menu and returns focus to More when the column\'s size changes while a row has focus', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      await openMenu();
      act(() => row('6').focus());

      await setProps({ size: 100 });
      await settle();
      // A browser drops focus from More while it's hidden for the remeasure; jsdom doesn't hide it.
      act(() => trigger().blur());
      await resizeColumn(200);

      expect([trigger().getAttribute('aria-expanded'), document.activeElement === trigger()]).toEqual(['false', true]);
    });

    it('leaves focus where the user moved it before the column is measured again', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      await openMenu();
      act(() => row('6').focus());
      const elsewhere = document.body.appendChild(document.createElement('input'));

      await setProps({ size: 100 });
      await settle();
      act(() => elsewhere.focus());
      await resizeColumn(200);

      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });

    it('roves Up and Down over the tabs in the column only', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      act(() => tabEl('3').focus());

      await arrow('ArrowDown');

      expect(activeId()).toBe('dt-tab-9');
    });

    it('moves Down from the last tab in the column to More, and Up on More back to it with the menu closed', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      act(() => tabEl('9').focus());

      await arrow('ArrowDown');
      const onMore = document.activeElement === trigger();
      await keydown(trigger(), 'ArrowUp');

      expect([onMore, activeId(), trigger().getAttribute('aria-expanded')]).toEqual([true, 'dt-tab-9', 'false']);
    });

    it('moves Up from the first tab in the column to More', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      act(() => tabEl('1').focus());

      await arrow('ArrowUp');

      expect(document.activeElement).toBe(trigger());
    });

    it('still opens the column\'s menu with Down on More', async () => {
      mockProps = { orientation: 'vertical', selected: 'p9' };
      await updateWrapper();
      await resizeColumn(200);
      act(() => trigger().focus());

      await keydown(trigger(), 'ArrowDown');

      expect(trigger().getAttribute('aria-expanded')).toBe('true');
    });
  });

  describe('Menu rows', () => {
    it('renders #overflowItem as a row\'s content, without mounting the tab\'s own slot again', async () => {
      mockSlots = {
        tabs: () => [...tabs().slice(0, 5), tab(6, <b data-qa="tab-6-label">Billing</b>)],
        overflowItem: ({ tab: info }) => `Row ${info.id}`,
      };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect([row('6').textContent?.trim(), document.querySelectorAll('[data-qa="tab-6-label"]').length])
        .toEqual(['Row 6', 1]);
    });

    // DtButton's order: leading, then the start icon; the end icon, then trailing.
    it('puts a tab\'s slots in a row in DtButton\'s order', async () => {
      mockSlots = {
        tabs: () => [...tabs().slice(0, 5), tab(6, 'Billing', {
          rel: 'noopener',
          href: '#billing',
          leading: <i data-qa="fixture-leading" />,
          startIcon: <i data-qa="fixture-icon" />,
          endIcon: <i data-qa="fixture-end" />,
          trailing: <i data-qa="fixture-trailing" />,
        })],
      };
      await updateWrapper();
      await resize(390);

      await openMenu();

      const slots = [...row('6').querySelectorAll<HTMLElement>('[data-qa^="fixture-"]')].map(el => el.dataset.qa);
      expect([slots, row('6').getAttribute('rel')])
        .toEqual([['fixture-leading', 'fixture-icon', 'fixture-end', 'fixture-trailing'], 'noopener']);
    });

    it('updates an open menu row when a hidden tab\'s content, icon or trailing badge changes', async () => {
      let n = 1;
      mockSlots = {
        tabs: () => [...tabs().slice(0, 5), tab(6, <b data-qa="tab-6-label">{`Billing ${n}`}</b>, {
          startIcon: <i data-qa="fixture-icon">{`icon ${n}`}</i>,
          trailing: <i data-qa="fixture-trailing">{`badge ${n}`}</i>,
        })],
      };
      await updateWrapper();
      await resize(390);
      await openMenu();

      n = 2;
      await rerenderGroup();
      await settle();

      expect(['tab-6-label', 'fixture-icon', 'fixture-trailing']
        .map(qa => row('6').querySelector(`[data-qa="${qa}"]`)?.textContent))
        .toEqual(['Billing 2', 'icon 2', 'badge 2']);
    });

    it('merges a consumer\'s className and runs its onClick on the DtTabOverflow trigger', async () => {
      const onClick = vi.fn();
      mockSlots = { overflowTrigger: <DtTabOverflow className="mine" onClick={onClick} /> };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect([trigger().classList.contains('d-tablist__more'), trigger().classList.contains('mine'),
        onClick.mock.calls.length, row('6') !== null]).toEqual([true, true, 1, true]);
    });

    it('updates a tab\'s place in the set when a reorder keeps the same row and menu', async () => {
      let order = ['1', '2', '3', '4'];
      mockProps = { selected: 'p4' };
      mockSlots = {
        tabs: () => order.map(id => <DtTab key={id} id={id} panelId={`p${id}`}>{`Tab ${id}`}</DtTab>),
      };
      await updateWrapper();
      await resize(240);

      order = ['1', '2', '4', '3'];
      await rerenderGroup();

      expect([visibleIds(), tabEl('4').getAttribute('aria-posinset')]).toEqual([['1', '4'], '3']);
    });

    it('gives #overflow the total count and every tab before the first measurement, so More is sized at its widest', async () => {
      const overflow = vi.fn((_scope: DtTabGroupOverflowScope) => <DtTabOverflow />);
      mockSlots = { overflowTrigger: overflow };
      await updateWrapper();

      const { count, hiddenTabs } = (overflow.mock.lastCall as [DtTabGroupOverflowScope])[0];
      expect([count, hiddenTabs.length]).toEqual([10, 10]);
    });

    it('updates the places in the set when a component inside the tabs slot reorders its tabs', async () => {
      const controller: TabsController = { set: () => {} };
      mockProps = { selected: 'p4' };
      mockSlots = {
        tabs: () => (
          <StatefulTabs controller={controller} initial={['1', '2', '3', '4']}>
            {ids => ids.map(id => <DtTab key={id} id={id} panelId={`p${id}`}>{`Tab ${id}`}</DtTab>)}
          </StatefulTabs>
        ),
      };
      await updateWrapper();
      await resize(800);

      await act(async () => controller.set(['4', '1', '2', '3']));
      await settle();

      expect(tabEl('4').getAttribute('aria-posinset')).toBe('1');
    });

    // Same invariant, renamed by a component inside the tabs slot, which updates without the group.
    it('moves a hidden tab renamed by a component inside the tabs slot into the menu under its new id', async () => {
      const controller: TabsController = { set: () => {} };
      const initial = LABELS.map((_, i) => `${i + 1}`);
      mockSlots = {
        // Keyed by place: a rename changes the id of the mounted tab.
        tabs: () => (
          <StatefulTabs controller={controller} initial={initial}>
            {ids => ids.map((id, i) => <DtTab key={i} id={id} panelId={`p${i + 1}`}>{LABELS[i]}</DtTab>)}
          </StatefulTabs>
        ),
      };
      await updateWrapper();
      await resize(390);

      await act(async () => controller.set(initial.map(id => (id === '6' ? '66' : id))));
      await settle();
      const inRow = visibleIds().includes('66');
      await openMenu();

      expect([inRow, hasRow('66'), !hasRow('6')]).toEqual([false, true, true]);
    });

    // Invariant: a tab keeps its measured size when its id changes under the same element, and two mounted tabs that
    // swap ids each keep their own. Nothing resizes, so no new measurement comes.
    it('keeps each tab\'s measured size when two mounted tabs swap ids', async () => {
      let ids = ['a', 'b', 'c', 'd'];
      mockProps = { selected: 'pc' };
      // Keyed by place: a swap renames the two mounted tabs instead of moving them.
      mockSlots = {
        tabs: () => ids.map((id, i) => <DtTab key={i} id={id} panelId={`p${id}`}>{`Tab ${id}`}</DtTab>),
      };
      await updateWrapper();
      // a 80, b 200, c 80, d 80: 440px of tabs in 350px, so More shows.
      await resize(350, { b: 200 });

      ids = ['b', 'a', 'c', 'd'];
      await rerenderGroup();

      // b (now the first element) is 80px and a is 200px: still 440px, so More still shows, and a is in the menu.
      expect([visibleIds(), moreWrapper().classList.contains('d-tablist__head-more--hidden')])
        .toEqual([['b', 'c'], false]);
    });

    it('acts for the tab mounted now when tabs are re-created under the same ids', async () => {
      let version = 1;
      const clicks: string[] = [];
      mockSlots = {
        tabs: () => LABELS.map((label, i) => (
          <DtTab
            key={`${version}-${i + 1}`}
            id={`${i + 1}`}
            panelId={`p${i + 1}`}
            onClick={() => clicks.push(`v${version}-${i + 1}`)}
          >
            {label}
          </DtTab>
        )),
      };
      await updateWrapper();
      await resize(390);
      version = 2;
      await rerenderGroup();
      await resize(390);
      await openMenu();

      await click(row('6'));

      expect([clicks, document.activeElement]).toEqual([['v2-6'], document.getElementById('dt-tab-6')]);
    });

    it('settles, and acts for the tab mounted now, when the parent re-creates the tabs on each render', async () => {
      const errors: string[] = [];
      vi.spyOn(console, 'error').mockImplementation(error => errors.push(String(error)));
      vi.spyOn(console, 'warn').mockImplementation(warning => errors.push(String(warning)));
      // A new component type on each render, as a renderer that compiles its template per render does: the tabs
      // remount whenever the group renders.
      mockSlots = { tabs: () => <RecreatedTabs /> };
      await updateWrapper();
      await resize(390);
      await openMenu();
      const shown = rows().map(r => r.dataset.tabId);

      await click(row('6'));

      expect([errors, shown, document.activeElement])
        .toEqual([[], ['5', '6', '7', '8', '9', '10'], document.getElementById('dt-tab-6')]);
    });
  });

  // DLT-4064: with every tab in More, the menu opens on the selected row.
  describe('Opening on the selected row', () => {
    let scrolled: (string | undefined)[];
    let blocks: (string | undefined)[];

    beforeEach(() => {
      scrolled = [];
      blocks = [];
      // jsdom has no CSS.escape, which finds a row by its id (the ids here have nothing to escape).
      stubCssEscape();
      // jsdom has no scrollIntoView: it records which row the menu asked to bring into view, and how.
      HTMLElement.prototype.scrollIntoView = function (this: HTMLElement, options?: boolean | ScrollIntoViewOptions) {
        scrolled.push(this.dataset.tabId);
        blocks.push(typeof options === 'object' ? options.block : undefined);
      };
    });

    afterEach(() => {
      delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
    });

    // jsdom never runs DtPopover's show transition: this is the end of it, so DtPopover focuses its initial element
    // and reports `opened` through DtDropdown, as in a browser.
    const settleOpen = async () => {
      await finishTransitions();
      await settle();
    };

    const openCollapsed = async (props: Partial<DtTabGroupProps> = { selected: 'p9' }) => {
      mockProps = props;
      await updateWrapper();
      await resize(100);
    };

    it('focuses and scrolls to the selected row when a click opens the menu', async () => {
      await openCollapsed();

      await openMenu();
      await settleOpen();

      expect([document.activeElement, scrolled.at(-1)]).toEqual([row('9'), '9']);
    });

    it('scrolls to the selected row as the menu shows, before DtPopover reports it opened', async () => {
      await openCollapsed();

      await openMenu();
      await settle();

      // No `opened` yet: the row is already in view when the first frame paints, not a fifth of a second later.
      expect(scrolled).toEqual(['9']);
    });

    it('aligns the selected row to the nearest edge', async () => {
      await openCollapsed();

      await openMenu();
      await settleOpen();

      // jsdom doesn't scroll, so this pins the alignment asked for. Centering can scroll ancestor containers, including
      // the page; the Storybook play checks the page's real scroll offset.
      expect(new Set(blocks)).toEqual(new Set(['nearest']));
    });

    // DLT-4191 race 1. The first row is also where a key opens DtDropdown, so a pointer on it can't be told apart
    // from the key's own highlight by comparing rows; any row the pointer reaches during the enter transition wins.
    it.each([
      ['a click', 0],
      ['a click', 4],
      ['Down', 0],
      ['Down', 4],
    ])('leaves the row the pointer reached while %s opens the menu (row index %i) alone', async (opening, index) => {
      await openCollapsed();
      if (opening === 'Down') {
        act(() => trigger().focus());
        await keydown(trigger(), 'ArrowDown');
      } else {
        await openMenu();
      }
      await dispatch(rows()[index], new MouseEvent('mousemove', { bubbles: true }));
      // The transition lasts long enough for the menu to render the person's move.
      await settle();
      await settleOpen();

      expect(document.activeElement).toBe(rows()[index]);
    });

    // DLT-4191 race 2: closing and opening again before the leave transition ends must not keep the last open's
    // highlight, which looked like the person's own choice.
    it('opens on the selected row again after a row was chosen, the menu closed and More clicked during the close', async () => {
      await openCollapsed();
      await openMenu();
      await settleOpen();
      await keydown(row('9'), 'ArrowUp');
      // The person's own choice, which the next open must not mistake for a start.
      expect(document.activeElement).toBe(row('8'));
      await keydown(row('8'), 'Escape');

      await openMenu();
      await settleOpen();

      expect(document.activeElement).toBe(row('9'));
    });

    it('focuses and scrolls to the selected row when Down opens the menu', async () => {
      await openCollapsed();
      act(() => trigger().focus());

      await keydown(trigger(), 'ArrowDown');
      await settleOpen();

      expect([document.activeElement, scrolled.at(-1)]).toEqual([row('9'), '9']);
    });

    it('still opens on the last row with Up', async () => {
      await openCollapsed();
      act(() => trigger().focus());

      await keydown(trigger(), 'ArrowUp');
      await settleOpen();

      expect(document.activeElement).toBe(row('10'));
    });

    it('opens on the selected link row in a navigation group', async () => {
      // In navigation mode, selected names a tab by its id and every tab links to its own route.
      mockTabProps = Object.fromEntries(LABELS.map((_, i) => [i + 1, { to: `/view-${i + 1}` }]));
      await openCollapsed({ selected: '9', navigation: true });
      await openMenu();
      await settleOpen();

      expect(document.activeElement).toBe(row('9'));
    });

    it('scrolls to no row when the selected tab shows outside More', async () => {
      mockProps = { selected: 'p1' };
      await updateWrapper();
      await resize(390);
      act(() => trigger().focus());

      await keydown(trigger(), 'ArrowDown');
      await settleOpen();

      // The selected tab isn't a row, so nothing is brought into view.
      expect(scrolled).toEqual([]);
    });
  });

  describe('Interactivity Tests', () => {
    it('emits before-change with the keydown, then change, for Enter on a row', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Enter');

      const [event, payload] = beforeChange.mock.calls[0];
      expect([event.type, payload, change.mock.calls[0][0].selected]).toEqual(['keydown', { selected: 'p6' }, 'p6']);
    });

    it('keeps focus and the highlight on a menu row when a relayout moves tabs into the menu above it', async () => {
      // The row is found by its id; jsdom has no CSS.escape, and the ids need no escaping.
      stubCssEscape();
      await updateWrapper();
      await resize(700);
      await openMenu();
      // The popover focuses its dialog when its enter transition ends, two animation frames after it opens, which
      // under load can be after the row below is focused. Vue's tests see that end at once (the transition is stubbed).
      await finishTransitions();
      act(() => row('9').focus());

      // Tabs 4 to 7 move into the menu above row 9.
      await resize(350);

      // DtDropdown's highlight moves with focus, so the arrow keys go on from this row.
      expect([document.activeElement === row('9'), row('9').classList.contains('d-list-item--highlighted')])
        .toEqual([true, true]);
    });

    it('brings a hidden tab back only once the row has the band to spare', async () => {
      await updateWrapper();
      await resize(799);

      // The band (16px) isn't spare at 810: 800px of tabs needs 816.
      await resize(810);
      const short = visibleIds().length;
      await resize(817);

      expect([short, visibleIds().length]).toEqual([9, 10]);
    });

    it('closes the menu and focuses the picked tab, now pinned in the row', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), ' ');
      await resize(390);

      expect([trigger().getAttribute('aria-expanded'), activeId(), visibleIds()])
        .toEqual(['false', 'dt-tab-6', ['1', '2', '3', '6']]);
    });

    it('keeps the menu open and the selection when before-change cancels a pick', async () => {
      mockHandlers = { onBeforeChange: event => event.preventDefault() };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Enter');

      expect([trigger().getAttribute('aria-expanded'), change.mock.calls.length]).toEqual(['true', 0]);
    });

    it('keeps the menu open and the selection when before-change cancels a click on a row', async () => {
      mockHandlers = { onBeforeChange: event => event.preventDefault() };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await click(row('6'));

      expect([trigger().getAttribute('aria-expanded'), change.mock.calls.length]).toEqual(['true', 0]);
    });

    // A pick from More is a click on that tab: the tab's click (once), then before-change (even when the click was
    // prevented, as in the row), then the change unless either was prevented. A prevented pick leaves the menu open.
    it('runs a pick from More as a click on the tab in the row does, a prevented click included', async () => {
      const calls: string[] = [];
      const preventing = (id: number): Partial<DtTabProps> => ({
        onClick: event => {
          calls.push(`click ${id}`);
          event.preventDefault();
        },
      });
      mockTabProps = { 2: preventing(2), 6: { onClick: () => calls.push('click 6') }, 7: preventing(7) };
      mockHandlers = {
        onBeforeChange: (_event, { selected }) => calls.push(`before-change ${selected}`),
        onChange: ({ selected }) => calls.push(`change ${selected}`),
      };
      await updateWrapper();
      await resize(390);

      await click(tabEl('2'));
      await openMenu();
      await click(row('7'));
      const openAfterPrevented = trigger().getAttribute('aria-expanded');
      await click(row('6'));

      expect([calls, openAfterPrevented]).toEqual([[
        'click 2', 'before-change p2',
        'click 7', 'before-change p7',
        'click 6', 'before-change p6', 'change p6',
      ], 'true']);
    });

    it('picks the panel a tab\'s passed-through aria-controls names, as the row does', async () => {
      mockTabProps = { 6: { 'aria-controls': 'dt-panel-x6' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await click(row('6'));

      expect(change.mock.calls[0][0].selected).toBe('x6');
    });

    // On the tab, a passed-through aria-label wins over the label prop: the row is named as the tab is.
    it('names a row for an aria-label passed through to its tab', async () => {
      mockTabProps = { 6: { 'aria-label': 'Invoices' } };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect([tabEl('6').getAttribute('aria-label'), row('6').getAttribute('aria-label')])
        .toEqual(['Invoices', 'Invoices']);
    });

    // An empty aria-label clears the tab's name, which then comes from its text: the row's too.
    it('names a row by its text when an empty aria-label is passed through to its tab', async () => {
      mockTabProps = { 6: { ariaLabel: 'Invoices', 'aria-label': '' } };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect([row('6').getAttribute('aria-label'), row('6').textContent?.trim()]).toEqual([null, 'Billing']);
    });

    it('keeps a row inert when its tab passes aria-disabled', async () => {
      mockTabProps = { 6: { 'aria-disabled': 'true' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await click(row('6'));

      expect([beforeChange.mock.calls.length, change.mock.calls.length]).toEqual([0, 0]);
    });

    it('ignores Enter, Space and clicks on a disabled row', async () => {
      mockTabProps = { 6: { disabled: true } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Enter');
      await keydown(row('6'), ' ');
      await click(row('6'));

      expect(beforeChange).not.toHaveBeenCalled();
    });

    // In the body the menu's own listener does this ('Where the menu renders'); in More's wrapper, the wrapper's.
    it('ignores a held key\'s repeats on a row in More\'s wrapper', async () => {
      mockProps = { overflowMenuProps: { appendTo: 'parent' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Enter', { repeat: true });

      expect(beforeChange).not.toHaveBeenCalled();
    });

    it('gives a link row the tab\'s destination, target, rel and referrer policy', async () => {
      mockTabProps = { 6: { href: '#billing', target: '_blank', rel: 'noopener', referrerPolicy: 'no-referrer' } };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect(['href', 'target', 'rel', 'referrerpolicy'].map(name => row('6').getAttribute(name)))
        .toEqual(['#billing', '_blank', 'noopener', 'no-referrer']);
    });

    // A router link row renders an anchor too: a browser-owned opening (a middle click) uses its referrer policy.
    it('gives a router link row the tab\'s referrer policy', async () => {
      mockTabProps = { 6: { to: '/billing', referrerPolicy: 'no-referrer' } };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect([row('6').getAttribute('href'), row('6').getAttribute('referrerpolicy')])
        .toEqual(['/billing', 'no-referrer']);
    });

    it('updates an open link row when a hidden tab\'s object route changes', async () => {
      // A plain route object, no custom toString: the stub link reads its path.
      const route = (path: string) => ({ path }) as never;
      mockTabProps = { 6: { to: route('/billing') } };
      await updateWrapper();
      await resize(390);
      await openMenu();
      const before = row('6').getAttribute('href');

      mockTabProps = { 6: { to: route('/invoices') } };
      await rerenderGroup();

      expect([before, row('6').getAttribute('href')]).toEqual(['/billing', '/invoices']);
    });

    it('updates an open link row when only a hidden tab\'s referrer policy changes', async () => {
      mockTabProps = { 6: { to: '/billing', referrerPolicy: 'no-referrer' } };
      await updateWrapper();
      await resize(390);
      await openMenu();
      const before = row('6').getAttribute('referrerpolicy');

      mockTabProps = { 6: { to: '/billing', referrerPolicy: 'origin' } };
      await rerenderGroup();

      expect([before, row('6').getAttribute('referrerpolicy')]).toEqual(['no-referrer', 'origin']);
    });

    it('renders a tab whose route holds a bigint without throwing', async () => {
      mockTabProps = { 6: { to: { path: '/billing', id: 1n } as never } };

      await updateWrapper();
      await resize(390);

      expect(trigger()).toBeTruthy();
    });

    it('renders a tab whose route holds a bigint without throwing with overflow="wrap"', async () => {
      mockProps = { overflow: 'wrap' };
      mockTabProps = { 6: { to: { path: '/billing', id: 1n } as never } };

      await updateWrapper();

      expect(tabEl('6')).toBeTruthy();
    });

    it('updates an open link row when only a route\'s query changes, without the group re-rendering', async () => {
      const controller: TabsController = { set: () => {} };
      // The path stays the same: only the URLSearchParams object in `query` changes.
      const query = (sort: string) => ({ path: '/billing', query: new URLSearchParams({ sort }) }) as never;
      const routes: Record<string, unknown> = { a: query('asc'), b: query('desc') };
      // The route changes from state inside the slot, so nothing above it renders again.
      const Slot = () => {
        const [key, setKey] = useState('a');
        useEffect(() => { controller.set = ids => setKey(ids[0]); }, []);
        return <>{LABELS.map((label, i) => tab(i + 1, label, i === 5 ? { to: routes[key] as never } : {}))}</>;
      };
      mockSlots = { tabs: () => <Slot /> };
      await updateWrapper();
      await resize(390);
      await openMenu();
      const before = row('6').getAttribute('href');

      await act(async () => { controller.set(['b']); });

      expect([before, row('6').getAttribute('href')]).toEqual(['/billing?sort=asc', '/billing?sort=desc']);
    });

    it('updates an open link row when attribute values only differ in where a "|" falls', async () => {
      mockTabProps = { 6: { href: '/a|b', target: 'c' } };
      await updateWrapper();
      await resize(390);
      await openMenu();
      const before = [row('6').getAttribute('href'), row('6').getAttribute('target')];

      mockTabProps = { 6: { href: '/a', target: 'b|c' } };
      await rerenderGroup();

      expect([before, [row('6').getAttribute('href'), row('6').getAttribute('target')]])
        .toEqual([['/a|b', 'c'], ['/a', 'b|c']]);
    });

    // Space follows no link in a Dialtone menu (DLT-3997); Enter and a click do.
    it('does nothing for Space on a link row', async () => {
      mockTabProps = { 6: { href: '#billing' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), ' ');

      expect([beforeChange.mock.calls.length, trigger().getAttribute('aria-expanded')]).toEqual([0, 'true']);
    });

    it('stops a link row\'s navigation when before-change cancels its click', async () => {
      mockTabProps = { 6: { href: '#billing' } };
      mockHandlers = { onBeforeChange: event => event.preventDefault() };
      await updateWrapper();
      await resize(390);
      await openMenu();
      let clickEvent: Event | undefined;
      document.addEventListener('click', event => { clickEvent = event; }, { once: true });

      await click(row('6'));

      expect([clickEvent?.defaultPrevented, change.mock.calls.length]).toEqual([true, 0]);
    });

    // As DtListItem's link rows: the browser opens the link elsewhere, and the group emits nothing, the tab's own
    // onClick included.
    it('leaves a modified or middle click on a link row to the browser: nothing emitted, and the menu closes', async () => {
      const clicks: string[] = [];
      mockTabProps = { 6: { href: '#billing', onClick: () => clicks.push('click 6') } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      const modified = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
      await dispatch(row('6'), modified);
      const afterModified = trigger().getAttribute('aria-expanded');
      await openMenu();
      const middle = new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 });
      await dispatch(row('6'), middle);

      expect([clicks, beforeChange.mock.calls.length, change.mock.calls.length, afterModified,
        trigger().getAttribute('aria-expanded'), modified.defaultPrevented, middle.defaultPrevented])
        .toEqual([[], 0, 0, 'false', 'false', false, false]);
    });

    it('navigates a router link row once for a click', async () => {
      mockTabProps = { 6: { to: '/billing' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await click(row('6'));

      expect([push.mock.calls.length, change.mock.calls[0][0].selected]).toEqual([1, 'p6']);
    });

    // Vue reads DtDropdown's `placement` prop; the port reads the tippy instance DtPopover creates on its anchor.
    it('opens the menu at overflowMenuProps.placement', async () => {
      mockProps = { overflowMenuProps: { placement: 'bottom-start' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      expect(tippyProps().placement).toBe('bottom-start');
    });

    // Vue reads DtDropdown's `scrollbar` prop. In React the popover marks its content with
    // `data-overlayscrollbars-initialize` while the scrollbar is on (the app provides the adapter and the browser has
    // scroll-driven animations).
    const scrollbarAdapter = { hasStylesheet: () => true, create: () => null };
    const menuScrollbarOn = () => document.querySelector('[data-qa="dt-popover-content"]')
      ?.hasAttribute('data-overlayscrollbars-initialize');
    const mountWithScrollbar = async (appDefault: unknown) => {
      vi.stubGlobal('ScrollTimeline', class {});
      view = render(
        <ScrollbarAdapterContext value={scrollbarAdapter}>
          <DropdownScrollbarDefaultContext value={appDefault}>{groupUi()}</DropdownScrollbarDefaultContext>
        </ScrollbarAdapterContext>,
        { container: attachTo(document.body) },
      );
      root = must(view.container.querySelector<HTMLElement>('[data-qa="dt-tab-group"]'));
      await settle();
      // The popover's content is built once More has tabs to hold and the menu opens.
      await resize(390);
      await openMenu();
    };

    // The More menu shows the Dialtone scrollbar unless the group opts out; the app's dropdown default doesn't change it.
    it.each([
      [undefined, true],
      [{ scrollbar: false }, false],
      [{ scrollbar: true }, true],
    ])('gives the menu the Dialtone scrollbar by default, overflowMenuProps %o: %s', async (overflowMenuProps, expected) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockProps = { overflowMenuProps };
      await mountWithScrollbar(undefined);

      expect([menuScrollbarOn(), warnMessages(warn).filter(m => m.includes('overflowMenuProps.scrollbar')).length])
        .toEqual([expected, 0]);
    });

    // The app's dropdown switch, provided as false, turns the More menu's default off; the group's own setting wins.
    it.each([
      [false, undefined, false],
      [true, undefined, true],
      [false, { scrollbar: true }, true],
    ])('follows the app\'s dropdown scrollbar switch %s when overflowMenuProps is %o', async (appDefault, overflowMenuProps, expected) => {
      mockProps = { overflowMenuProps };
      await mountWithScrollbar(appDefault);

      expect(menuScrollbarOn()).toBe(expected);
    });

    it('picks once for a second click on a closing menu\'s row', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();
      const sixth = row('6');

      fireEvent.click(sixth);
      fireEvent.click(sixth);
      await settle();

      expect(beforeChange.mock.calls.length).toBe(1);
    });

    it('asks nothing before re-picking the selected tab', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();
      await resize(100);
      await openMenu();

      await click(row('9'));

      expect([beforeChange.mock.calls.length, change.mock.calls.length]).toEqual([0, 0]);
    });

    it('swallows a held Enter\'s repeats after Enter on a link row picks it', async () => {
      mockTabProps = { 6: { href: '#billing' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      // The browser turns Enter on a link into a click; jsdom doesn't, so the click follows by hand.
      await act(async () => {
        row('6').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        row('6').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
      });
      await settle();
      const repeat = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
      await dispatch(document.body, repeat);

      expect([change.mock.calls[0][0].selected, repeat.defaultPrevented]).toEqual(['p6', true]);
    });

    it('lets a later held Enter through after a link row is clicked without a pointer', async () => {
      mockTabProps = { 6: { href: '#billing' } };
      await updateWrapper();
      await resize(390);
      await openMenu();

      await click(row('6'));
      const repeat = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
      await dispatch(document.body, repeat);

      expect(repeat.defaultPrevented).toBe(false);
    });

    it('warns about an unsupported overflowMenuProps key once, however often the props are given again', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockProps = { overflowMenuProps: { modal: true } };
      await updateWrapper();

      await setProps({ overflowMenuProps: { modal: true } });
      await setProps({ overflowMenuProps: { modal: true, maxHeight: '200px' } });

      expect(warnMessages(warn).filter(message => message.includes('overflowMenuProps.modal')).length).toBe(1);
    });

    // A parent may pass null while its options load.
    it('opens the menu with overflowMenuProps null', async () => {
      mockProps = { overflowMenuProps: null as unknown as DtTabGroupOverflowMenuProps };
      await updateWrapper();
      await resize(390);

      await openMenu();

      expect(rows().map(r => r.dataset.tabId)).toEqual(['5', '6', '7', '8', '9', '10']);
    });

    // By default the menu renders in the body, so a container that clips (overflow hidden or auto, a card, a dialog)
    // doesn't cut it off. appendTo 'parent' keeps it in More's wrapper, next to More in the reading order.
    describe('Where the menu renders', () => {
      const menuEl = () => document.getElementById(must(trigger().getAttribute('aria-controls'))) as HTMLElement;
      const focusout = async (el: Element, relatedTarget: Element) => {
        fireEvent.focusOut(el, { relatedTarget });
        await settle();
      };

      it('renders the menu outside the group by default', async () => {
        await updateWrapper();
        await resize(390);

        await openMenu();

        expect([root.contains(menuEl()), document.body.contains(menuEl())]).toEqual([false, true]);
      });

      it('keeps the menu in More\'s wrapper with appendTo parent, without a warning', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockProps = { overflowMenuProps: { appendTo: 'parent' } };
        await updateWrapper();
        await resize(390);

        await openMenu();

        expect([moreWrapper().contains(menuEl()), warn.mock.calls.length]).toEqual([true, 0]);
      });

      it('picks a row with Enter, and ignores a held key\'s repeats as in the wrapper', async () => {
        await updateWrapper();
        await resize(390);
        await openMenu();

        await keydown(row('5'), 'Enter', { repeat: true });
        await keydown(row('6'), 'Enter');

        expect(change.mock.calls.map(([payload]) => payload.selected)).toEqual(['p6']);
      });

      it('stays open when focus moves from More into the menu', async () => {
        await updateWrapper();
        await resize(390);
        await openMenu();

        await focusout(trigger(), row('6'));

        expect(trigger().getAttribute('aria-expanded')).toBe('true');
      });

      it('closes when focus leaves the menu and More', async () => {
        await updateWrapper();
        await resize(390);
        await openMenu();
        const outside = document.body.appendChild(document.createElement('button'));

        await focusout(row('6'), outside);

        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        outside.remove();
      });

      it('moves Tab from the menu to what follows More, and Shift+Tab to More', async () => {
        await updateWrapper();
        await resize(390);
        const after = root.appendChild(document.createElement('button'));
        await openMenu();
        act(() => row('6').focus());

        await keydown(row('6'), 'Tab');
        const onTab = document.activeElement;
        await openMenu();
        act(() => row('6').focus());
        await keydown(row('6'), 'Tab', { shiftKey: true });

        expect([onTab === after, document.activeElement === trigger()]).toEqual([true, true]);
      });

      // In More's wrapper, a menu that scrolls is itself a keyboard stop in Chromium: left to the browser, Shift+Tab
      // from a row lands on the closing menu and focus falls to the page. It goes to More, as in the body.
      it('moves Shift+Tab from the menu to More with appendTo parent', async () => {
        mockProps = { overflowMenuProps: { appendTo: 'parent' } };
        await updateWrapper();
        await resize(390);
        await openMenu();
        act(() => row('6').focus());
        const shiftTab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });

        await dispatch(row('6'), shiftTab);

        expect([shiftTab.defaultPrevented, document.activeElement === trigger(), trigger().getAttribute('aria-expanded')])
          .toEqual([true, true, 'false']);
      });

      // DtPopover places the menu as it opens; a change to appendTo while it's open waits for the next open.
      it('keeps Tab from a row going on from More when appendTo changes to parent while the menu is open', async () => {
        // The update keeps focus on the row, by its id; jsdom has no CSS.escape, and the ids need no escaping.
        stubCssEscape();
        await updateWrapper();
        await resize(390);
        const after = root.appendChild(document.createElement('button'));
        await openMenu();
        act(() => row('6').focus());

        await setProps({ overflowMenuProps: { appendTo: 'parent' } });
        await settle();
        await keydown(row('6'), 'Tab');

        expect(document.activeElement).toBe(after);
      });

      it('keeps closing on focus out when appendTo changes to parent while open, and opens next in More\'s wrapper', async () => {
        await updateWrapper();
        await resize(390);
        await openMenu();
        const outside = document.body.appendChild(document.createElement('button'));

        await setProps({ overflowMenuProps: { appendTo: 'parent' } });
        await settle();
        await focusout(row('6'), outside);
        const afterFocusout = trigger().getAttribute('aria-expanded');
        await openMenu();

        expect([afterFocusout, moreWrapper().contains(menuEl())]).toEqual(['false', true]);
        outside.remove();
      });

      it('leaves Tab from a row to the browser when appendTo changes to body while the menu is open', async () => {
        // As above: the update keeps focus on the row, by its id.
        stubCssEscape();
        mockProps = { overflowMenuProps: { appendTo: 'parent' } };
        await updateWrapper();
        await resize(390);
        await openMenu();
        act(() => row('6').focus());
        const tabKey = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });

        await setProps({ overflowMenuProps: { appendTo: 'body' } });
        await settle();
        await dispatch(row('6'), tabKey);

        expect(tabKey.defaultPrevented).toBe(false);
      });

      // In the body the menu is outside the group's tree: it takes the group's direction and color mode as it opens.
      // jsdom doesn't inherit direction, so the group's resolved direction is given; the browser probe checks layout.
      it('lays the menu in the body out in the group\'s direction, in a right-to-left section', async () => {
        const section = document.body.appendChild(document.createElement('div'));
        section.setAttribute('dir', 'rtl');
        const computed = window.getComputedStyle;
        vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
          const style = computed(el, pseudo);
          if (section.contains(el)) Object.defineProperty(style, 'direction', { value: 'rtl' });
          return style;
        });
        await updateWrapper(section.appendChild(document.createElement('div')));
        await resize(390);

        await openMenu();

        expect([document.body.contains(menuEl()), root.contains(menuEl()), menuEl().getAttribute('dir')])
          .toEqual([true, false, 'rtl']);
        view.unmount();
        section.remove();
      });

      it('gives the menu in the body the color mode of the section around the group', async () => {
        const section = document.body.appendChild(document.createElement('div'));
        section.setAttribute('data-dt-mode', 'dark');
        await updateWrapper(section.appendChild(document.createElement('div')));
        await resize(390);

        await openMenu();

        expect([root.contains(menuEl()), menuEl().getAttribute('data-dt-mode')]).toEqual([false, 'dark']);
        view.unmount();
        section.remove();
      });

      // The menu renders in the group's own document, under its root's mode: only a section inside it is passed on.
      it('gives the menu no color mode of its own in an iframe document whose root sets the mode', async () => {
        const frame = document.body.appendChild(document.createElement('iframe'));
        const frameDocument = must(frame.contentDocument);
        frameDocument.documentElement.setAttribute('data-dt-mode', 'dark');
        await updateWrapper(frameDocument.body.appendChild(frameDocument.createElement('div')));
        await resize(390);

        await openMenu();

        const menu = frameDocument.getElementById(must(trigger().getAttribute('aria-controls')));
        expect([Boolean(menu), menu?.getAttribute('data-dt-mode') ?? null]).toEqual([true, null]);
        view.unmount();
        frame.remove();
      });

      // Invariant: Tab from the open menu in the body goes to the first control after More in the composed tree's
      // order, a control inside another shadow root (a web component after the group) included.
      it('moves Tab from the menu to a control in a shadow root that follows More', async () => {
        await updateWrapper();
        await resize(390);
        const host = root.appendChild(document.createElement('div'));
        const shadowRoot = host.attachShadow({ mode: 'open' });
        const inShadow = shadowRoot.appendChild(document.createElement('button'));
        root.appendChild(document.createElement('button'));
        await openMenu();
        act(() => row('6').focus());

        await keydown(row('6'), 'Tab');

        expect([document.activeElement === host, shadowRoot.activeElement === inShadow]).toEqual([true, true]);
      });

      // Same invariant, in the browser's order: a slot stands where the light-DOM controls assigned to it render.
      it('moves Tab from the menu to a slotted control before a shadow root\'s own control after the slot', async () => {
        await updateWrapper();
        await resize(390);
        const host = root.appendChild(document.createElement('div'));
        const shadowRoot = host.attachShadow({ mode: 'open' });
        shadowRoot.append(document.createElement('slot'), document.createElement('button'));
        const slotted = host.appendChild(document.createElement('button'));
        await openMenu();
        act(() => row('6').focus());

        await keydown(row('6'), 'Tab');

        expect(document.activeElement).toBe(slotted);
      });

      it('moves Tab from the menu to a summary that follows More', async () => {
        await updateWrapper();
        await resize(390);
        const details = root.appendChild(document.createElement('details'));
        const summary = details.appendChild(document.createElement('summary'));
        summary.textContent = 'More options';
        await openMenu();
        act(() => row('6').focus());

        await keydown(row('6'), 'Tab');

        expect(document.activeElement).toBe(summary);
      });

      // Editable text, and in WebKit media with controls, take focus but report tabIndex -1 without a tabindex
      // attribute (jsdom focuses neither: a summary reporting -1 stands in). An explicit tabindex="-1" is no Tab stop.
      it('moves Tab from the menu past an explicit tabindex -1 to an element that reports -1 but takes focus', async () => {
        await updateWrapper();
        await resize(390);
        const skipped = root.appendChild(document.createElement('button'));
        skipped.setAttribute('tabindex', '-1');
        const details = root.appendChild(document.createElement('details'));
        const editable = details.appendChild(document.createElement('summary'));
        Object.defineProperty(editable, 'tabIndex', { value: -1 });
        await openMenu();
        act(() => row('6').focus());

        await keydown(row('6'), 'Tab');

        expect(document.activeElement).toBe(editable);
      });

      it('warns about another appendTo and renders the menu in the body', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        // @ts-expect-error appendTo takes only 'body' or 'parent'; any other value is ignored with a warning
        mockProps = { overflowMenuProps: { appendTo: 'root' } };
        await updateWrapper();
        await resize(390);

        await openMenu();

        expect([warnMessages(warn).some(message => message.includes('overflowMenuProps.appendTo')),
          root.contains(menuEl()), document.body.contains(menuEl())]).toEqual([true, false, true]);
      });
    });
  });

  describe('Accessibility Tests', () => {
    it('marks More as a menu button whose expanded state and controlled menu follow the menu', async () => {
      await updateWrapper();
      await resize(390);
      const closed = [trigger().getAttribute('aria-haspopup'), trigger().getAttribute('aria-expanded'),
        trigger().getAttribute('aria-controls')];

      await openMenu();

      expect([closed, trigger().getAttribute('aria-expanded'),
        document.getElementById(must(trigger().getAttribute('aria-controls')))?.getAttribute('role')])
        .toEqual([['menu', 'false', null], 'true', 'menu']);
    });

    it('disables More when the group is disabled', async () => {
      mockProps = { disabled: true };
      await updateWrapper();

      await resize(390);

      expect(trigger()).toBeDisabled();
    });

    it('closes the menu and disables More when the group is disabled while the menu is open', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await setProps({ disabled: true });
      await settle();

      expect([trigger().getAttribute('aria-expanded'), trigger().hasAttribute('disabled')]).toEqual(['false', true]);
    });

    it('opens the menu on Down without scrolling the page', async () => {
      await updateWrapper();
      await resize(390);
      const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });

      await dispatch(trigger(), down);

      expect([down.defaultPrevented, trigger().getAttribute('aria-expanded')]).toEqual([true, 'true']);
    });

    it('sends focus to More, not back to a row, after a pick while only More shows', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();
      await resize(100);
      await openMenu();
      act(() => row('3').focus());
      const focused: (string | undefined)[] = [];
      document.addEventListener('focusin', event => focused.push((event.target as HTMLElement).dataset.qa),
        { signal: listeners.signal });

      await keydown(row('3'), 'Enter');

      expect(focused).toEqual(['dt-tab-overflow']);
    });

    it('sends focus to More when a keyboard pick\'s change handler removes the picked tab', async () => {
      const controller: TabsController = { set: () => {} };
      const initial = LABELS.map((_, i) => `${i + 1}`);
      mockSlots = {
        tabs: () => (
          <StatefulTabs controller={controller} initial={initial}>
            {ids => ids.map(id => <DtTab key={id} id={id} panelId={`p${id}`}>{LABELS[Number(id) - 1]}</DtTab>)}
          </StatefulTabs>
        ),
      };
      // The handler updates the parent's state, which renders in the same batch as the pick.
      mockHandlers = { onChange: () => controller.set(initial.filter(id => id !== '6')) };
      await updateWrapper();
      await resize(390);
      await openMenu();
      act(() => row('6').focus());

      await keydown(row('6'), 'Enter');
      await settle();

      expect(document.activeElement).toBe(trigger());
    });

    it('focuses the selected tab when the focused row\'s tab is removed and the rest fit', async () => {
      let order = ['1', '2', '3', '4', '5'];
      mockSlots = {
        tabs: () => order.map(id => <DtTab key={id} id={id} panelId={`p${id}`}>{`Tab ${id}`}</DtTab>),
      };
      await updateWrapper();
      await resize(390);
      await openMenu();
      act(() => row('5').focus());
      // More is hidden now: a browser won't focus it, so focus must not go there on the way.
      const focused: string[] = [];
      document.addEventListener('focusin', event => focused.push((event.target as HTMLElement).id),
        { signal: listeners.signal });

      order = ['1', '2', '3', '4'];
      await rerenderGroup();

      expect(focused).toEqual(['dt-tab-1']);
    });

    it('doesn\'t announce a menu for DtTabOverflow outside a menu group', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const alone = render(<DtTabOverflow />);

      expect(alone.getByTestId('dt-tab-overflow')).not.toHaveAttribute('aria-haspopup');
    });

    it('closes the menu and focuses More on Escape', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await keydown(row('6'), 'Escape');

      expect([trigger().getAttribute('aria-expanded'), document.activeElement]).toEqual(['false', trigger()]);
    });

    it('lists the rows as single choices, the selected one checked, when only More shows', async () => {
      mockProps = { selected: 'p9' };
      await updateWrapper();
      await resize(100);
      await openMenu();

      expect([new Set(rows().map(r => r.getAttribute('role'))), row('9').getAttribute('aria-checked')])
        .toEqual([new Set(['menuitemradio']), 'true']);
    });

    it('hands focus to More when a resize hides the focused tab', async () => {
      await updateWrapper();
      await resize(800);
      act(() => tabEl('7').focus());

      await resize(390);

      expect(document.activeElement).toBe(trigger());
    });

    it('hands focus to More when a resize hides the focused tab, inside a shadow root', async () => {
      const { host, shadow } = await mountInShadowRoot();
      await resize(800);
      act(() => must(shadow.getElementById('dt-tab-7')).focus());

      await resize(390);

      expect(shadow.activeElement).toBe(shadow.querySelector('[data-qa="dt-tab-overflow"]'));
      host.remove();
    });

    // In a shadow root, DtPopover's 'body' is the document's body, outside the group's tree: the menu stays in More's
    // wrapper by default, so Tab follows the shadow tree's own order (the group leaves it to the browser).
    it('keeps the menu in More\'s wrapper inside a shadow root, and leaves Tab from a row to the browser', async () => {
      const { host, shadow } = await mountInShadowRoot();
      await resize(390);
      const more = must(shadow.querySelector<HTMLElement>('[data-qa="dt-tab-overflow"]'));
      await click(more);
      const menu = shadow.getElementById(must(more.getAttribute('aria-controls')));
      const row6 = menu?.querySelector<HTMLElement>('[data-tab-id="6"]');
      act(() => row6?.focus());
      const tabKey = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true, composed: true });

      await dispatch(must(row6), tabKey);

      expect([Boolean(menu), tabKey.defaultPrevented, more.getAttribute('aria-expanded')])
        .toEqual([true, false, 'false']);
      host.remove();
    });

    it('closes the menu on a click on More after focus moves to it from a row, inside a shadow root', async () => {
      const { host, shadow } = await mountInShadowRoot();
      await resize(390);
      const more = must(shadow.querySelector<HTMLElement>('[data-qa="dt-tab-overflow"]'));
      await click(more);
      const menuId = must(more.getAttribute('aria-controls'));
      const row6 = must(shadow.getElementById(menuId)?.querySelector<HTMLElement>('[data-tab-id="6"]'));
      act(() => row6.focus());

      // A pointer down on More moves focus there from the row, then the click lands.
      await dispatch(row6, new FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: more }));
      act(() => more.focus());
      await click(more);

      expect(more.getAttribute('aria-expanded')).toBe('false');
      host.remove();
    });

    it('keeps the menu in More\'s wrapper inside a shadow root when appendTo is body, with one warning', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockProps = { overflowMenuProps: { appendTo: 'body' } };
      const { host, shadow } = await mountInShadowRoot();
      await resize(390);
      const more = must(shadow.querySelector<HTMLElement>('[data-qa="dt-tab-overflow"]'));

      await click(more);
      const inShadow = Boolean(shadow.getElementById(must(more.getAttribute('aria-controls'))));
      await click(more);
      await click(more);

      expect([inShadow, warnMessages(warn).filter(message => message.includes('shadow root')).length])
        .toEqual([true, 1]);
      host.remove();
    });

    // Where the menu renders is decided as it opens, so a group moved after mount follows its new tree.
    it('keeps the menu in More\'s wrapper when the group moves into a shadow root after mount', async () => {
      await updateWrapper();
      await resize(390);
      const host = document.body.appendChild(document.createElement('div'));
      const shadow = host.attachShadow({ mode: 'open' });
      shadow.appendChild(must(root.parentElement));

      await openMenu();

      expect(Boolean(shadow.getElementById(must(trigger().getAttribute('aria-controls'))))).toBe(true);
      host.remove();
    });

    it('renders the menu in the body when the group moves out of a shadow root after mount', async () => {
      const { host } = await mountInShadowRoot();
      await resize(390);
      document.body.appendChild(must(root.parentElement));

      await openMenu();

      const menu = document.getElementById(must(trigger().getAttribute('aria-controls')));
      expect([Boolean(menu), menu !== null && root.contains(menu)]).toEqual([true, false]);
      host.remove();
    });

    it('closes the menu and focuses the tab when a resize brings the focused row\'s tab back', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();
      act(() => row('5').focus());

      // 400px for five tabs, plus the 16px band a hidden tab needs to come back.
      await resize(486);

      expect([trigger().getAttribute('aria-expanded'), activeId()]).toEqual(['false', 'dt-tab-5']);
    });

    it('focuses the selected tab when More goes away with focus on it', async () => {
      mockProps = { selected: 'p2' };
      await updateWrapper();
      await resize(390);
      act(() => trigger().focus());

      await resize(1000);

      expect(activeId()).toBe('dt-tab-2');
    });

    it('keeps one tab stop in the row when a resize hides the tab focus last left', async () => {
      await updateWrapper();
      await resize(800);
      act(() => tabEl('7').focus());
      act(() => tabEl('7').blur());

      await resize(390);

      expect(tabStops()).toEqual(['dt-tab-1']);
    });

    it('has one tab stop, the selected tab, before the first measurement', async () => {
      mockProps = { selected: 'p3' };
      await updateWrapper();

      expect(tabStops()).toEqual(['dt-tab-3']);
    });

    it('has one tab stop, the selected tab, when the mode switches back to menu before any measurement', async () => {
      await updateWrapper();
      await resize(390);

      await setProps({ overflow: 'wrap' });
      await setProps({ overflow: 'menu' });
      await settle();

      expect(tabStops()).toEqual(['dt-tab-1']);
    });

    it('makes the first enabled tab in the row the tab stop when no tab is selected', async () => {
      mockProps = { selected: '' };
      mockTabProps = { 1: { disabled: true } };
      await updateWrapper();

      await resize(390);

      expect(tabStops()).toEqual(['dt-tab-2']);
    });

    it('keeps one tab stop when a tab is given a tabIndex', async () => {
      mockTabProps = { 3: { tabIndex: 0 } };
      await updateWrapper();

      await resize(800);

      expect(tabStops()).toEqual(['dt-tab-1']);
    });

    describe('Arrow keys and More', () => {
      it('moves Right from the last tab in the row to More, and Right on More to the first tab', async () => {
        await updateWrapper();
        await resize(390);
        act(() => tabEl('4').focus());

        await arrow('ArrowRight');
        const onMore = document.activeElement === trigger();
        await keydown(trigger(), 'ArrowRight');

        expect([onMore, activeId()]).toEqual([true, 'dt-tab-1']);
      });

      // A disabled group's More is a disabled button, which can't take focus: the row's arrows and End stay in the row.
      it('wraps Right from the last tab, and moves End to the last tab, in a disabled group', async () => {
        mockProps = { disabled: true };
        await updateWrapper();
        await resize(390);
        act(() => tabEl('4').focus());

        await arrow('ArrowRight');
        const right = activeId();
        await arrow('End');

        expect([right, activeId()]).toEqual(['dt-tab-1', 'dt-tab-4']);
      });

      it('reaches More, and comes back, when the consumer gives DtTabOverflow its own data-qa', async () => {
        mockSlots = { overflowTrigger: <DtTabOverflow data-qa="views-more" /> };
        await updateWrapper();
        await resize(390);
        const more = must(root.querySelector<HTMLElement>('[data-qa="views-more"]'));
        act(() => tabEl('4').focus());

        await arrow('ArrowRight');
        const onMore = document.activeElement === more;
        await keydown(more, 'ArrowRight');

        expect([onMore, activeId()]).toEqual([true, 'dt-tab-1']);
      });

      it('moves Left from the first tab in the row to More, and Left on More to the last tab', async () => {
        await updateWrapper();
        await resize(390);
        act(() => tabEl('1').focus());

        await arrow('ArrowLeft');
        const onMore = document.activeElement === trigger();
        await keydown(trigger(), 'ArrowLeft');

        expect([onMore, activeId()]).toEqual([true, 'dt-tab-4']);
      });

      it('selects nothing when an arrow lands on More, with automatic activation', async () => {
        mockProps = { activationMode: 'auto' };
        await updateWrapper();
        await resize(390);
        act(() => tabEl('4').focus());

        await arrow('ArrowRight');

        expect([document.activeElement === trigger(), change.mock.calls.length]).toEqual([true, 0]);
      });

      it('moves End to More, selecting nothing, with automatic activation', async () => {
        mockProps = { activationMode: 'auto' };
        await updateWrapper();
        await resize(390);
        act(() => tabEl('2').focus());

        await arrow('End');

        expect([document.activeElement === trigger(), change.mock.calls.length]).toEqual([true, 0]);
      });

      it('moves Home on More to the first tab, selecting it as Home on a tab does with automatic activation', async () => {
        mockProps = { activationMode: 'auto', selected: 'p9' };
        await updateWrapper();
        await resize(390);
        act(() => trigger().focus());

        await keydown(trigger(), 'Home');

        expect([activeId(), change.mock.calls.at(-1)?.[0].selected]).toEqual(['dt-tab-1', 'p1']);
      });

      it('moves Right and Left on More to a tab, selecting it as an arrow on a tab does with automatic activation', async () => {
        mockProps = { activationMode: 'auto', selected: 'p9' };
        await updateWrapper();
        await resize(390);
        act(() => trigger().focus());

        await keydown(trigger(), 'ArrowRight');
        const right = [activeId(), change.mock.calls.at(-1)?.[0].selected];
        act(() => trigger().focus());
        await keydown(trigger(), 'ArrowLeft');
        const left = [activeId(), change.mock.calls.at(-1)?.[0].selected];

        // Selecting tab 1 unpins tab 9, so the row then ends at tab 4.
        expect([right, left]).toEqual([['dt-tab-1', 'p1'], ['dt-tab-4', 'p4']]);
      });

      it('keeps focus on More for End, without scrolling the page', async () => {
        await updateWrapper();
        await resize(390);
        act(() => trigger().focus());
        const end = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true });

        await dispatch(trigger(), end);

        expect([document.activeElement === trigger(), end.defaultPrevented]).toEqual([true, true]);
      });

      it('moves End to the last tab when every tab fits and More is hidden', async () => {
        await updateWrapper();
        await resize(900);
        act(() => tabEl('2').focus());

        await arrow('End');

        expect(activeId()).toBe('dt-tab-10');
      });

      it('keeps one tab stop in the row while focus is on More', async () => {
        await updateWrapper();
        await resize(390);
        act(() => tabEl('4').focus());

        await arrow('ArrowRight');

        expect([document.activeElement === trigger(), tabStops().length]).toEqual([true, 1]);
      });

      it('wraps within the row when every tab fits and More is hidden', async () => {
        await updateWrapper();
        await resize(900);
        act(() => tabEl('10').focus());

        await arrow('ArrowRight');

        expect(activeId()).toBe('dt-tab-1');
      });

      it('keeps focus on More alone for Left and Right', async () => {
        mockProps = { selected: 'p9' };
        await updateWrapper();
        await resize(100);
        act(() => trigger().focus());

        await keydown(trigger(), 'ArrowRight');
        await keydown(trigger(), 'ArrowLeft');

        expect([visibleIds(), document.activeElement === trigger()]).toEqual([[], true]);
      });
    });

    // The group rendered on the server, then hydrated in a container in the document.
    const hydrate = async () => {
      // A server has no document (DtPopover reads it to build its content element, which can't be a portal there), so
      // the render runs without jsdom's.
      const serverDocument = document;
      vi.stubGlobal('document', undefined);
      let html: string;
      try {
        html = renderToString(groupUi());
      } finally {
        vi.stubGlobal('document', serverDocument);
      }
      const container = document.createElement('div');
      container.innerHTML = html;
      document.body.appendChild(container);
      // Cleanup is registered right away, so an error anywhere below still removes the container and the root.
      let hydrated: ReturnType<typeof hydrateRoot> | undefined;
      const unmount = () => { act(() => hydrated?.unmount()); hydrated = undefined; container.remove(); };
      hydrations.push(unmount);
      const recoverable: unknown[] = [];
      await act(async () => {
        hydrated = hydrateRoot(container, groupUi(), { onRecoverableError: e => recoverable.push(e) });
      });
      await settle();
      root = must(container.querySelector<HTMLElement>('[data-qa="dt-tab-group"]'));
      return { html, container, recoverable, unmount };
    };
    // A failed assertion must not leave a root or its container behind.
    const hydrations: Array<() => void> = [];
    afterEach(() => { hydrations.splice(0).forEach(unmount => unmount()); });

    it('server-renders and hydrates without a mismatch, pending until the first measurement', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { html, container, recoverable, unmount } = await hydrate();

      const mismatches = error.mock.calls.filter(([message]) => /hydrat/i.test(String(message)));
      expect([html.includes('d-tablist__head--pending'), recoverable, mismatches, container.isConnected])
        .toEqual([true, [], [], true]);
      unmount();
    });

    // Generated ids count differently on the server and in the browser, and hydration keeps the server's id on the
    // menu: More must still name and find its menu.
    it('names its menu with aria-controls after hydration', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const { unmount } = await hydrate();
      await resize(390);

      await openMenu();
      const menu = document.getElementById(must(trigger().getAttribute('aria-controls')));

      expect(menu?.querySelectorAll('[data-qa="dt-tab-overflow-item"]').length).toBe(6);
      unmount();
    });
  });

  // In navigation mode, selected names a tab by its id, and every tab links to its own route.
  describe('Navigation mode', () => {
    beforeEach(() => {
      mockProps = { navigation: true, selected: '9' };
      mockTabProps = Object.fromEntries(LABELS.map((_, i) => [i + 1, { to: `/view-${i + 1}` }]));
    });

    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    });

    it('pins the current tab in the row, with no set positions on the links', async () => {
      await updateWrapper();

      await resize(390);

      expect([visibleIds(), tabEl('9').getAttribute('aria-posinset'), tabEl('9').getAttribute('aria-setsize')])
        .toEqual([['1', '2', '3', '9'], null, null]);
    });

    it('lists the rows as links when only More shows, the current one marked as the page', async () => {
      await updateWrapper();
      await resize(100);
      await openMenu();

      expect([new Set(rows().map(r => r.getAttribute('role'))), row('9').getAttribute('aria-checked'),
        row('9').getAttribute('aria-current'), rows().filter(r => r.hasAttribute('aria-current')).length])
        .toEqual([new Set(['menuitem']), null, 'page', 1]);
    });

    // A row whose link is the current route isn't the current page unless selected names its tab. The test's link
    // marks its exact route aria-current="page", as Vue's RouterLink does, so this checks the group's own marking
    // replaces it.
    it('marks no other row as the page, though its link matches the route', async () => {
      currentRoute = '/view-6';
      await updateWrapper();
      await resize(100);
      await openMenu();

      expect([row('6').getAttribute('aria-current'), row('9').getAttribute('aria-current')]).toEqual([null, 'page']);
    });

    // As default tabs' More alone, the current row shows the check; it stays a menuitem, so nothing is checked for ARIA.
    it('shows the check on the current row when only More shows', async () => {
      await updateWrapper();
      await resize(100);
      await openMenu();

      const checked = rows().filter(r => r.querySelector('[data-qa="dt-item-layout-selected-wrapper"]'));
      expect([checked.map(r => r.dataset.tabId), row('9').getAttribute('aria-checked')]).toEqual([['9'], null]);
    });

    // As in the row, a tab's own aria-current wins.
    it('keeps a tab\'s own aria-current on its row', async () => {
      mockTabProps[9] = { ...mockTabProps[9], 'aria-current': 'location' };
      await updateWrapper();
      await resize(100);
      await openMenu();

      expect(row('9').getAttribute('aria-current')).toBe('location');
    });

    // Vue's rows follow the tab's $attrs reactively.
    it('updates an open row when only a hidden tab\'s aria-current changes', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();
      const before = row('6').getAttribute('aria-current');

      mockTabProps = { ...mockTabProps, 6: { ...mockTabProps[6], 'aria-current': 'location' } };
      await rerenderGroup();

      expect([before, row('6').getAttribute('aria-current')]).toEqual([null, 'location']);
    });

    it('follows a row\'s link without changing the selection or emitting, and focuses More', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await click(row('6'));

      expect([push.mock.calls, visibleIds(), change.mock.calls.length, beforeChange.mock.calls.length,
        document.activeElement]).toEqual([[['/view-6']], ['1', '2', '3', '9'], 0, 0, trigger()]);
    });

    // As a pick in default tabs: focus goes to the picked tab, here once the route has selected it and it's in the row.
    it('focuses the picked tab when the route selects it', async () => {
      await updateWrapper();
      await resize(390);
      await openMenu();

      await click(row('6'));
      await setProps({ selected: '6' });
      await resize(390);

      expect([visibleIds(), document.activeElement]).toEqual([['1', '2', '3', '6'], tabEl('6')]);
    });

    // The menu reopened while the route was on its way: focus in it stays put. In the group (appendTo: 'parent') the
    // menu is inside the group, beside the row.
    it('leaves focus in a reopened menu when the route selects the picked tab', async () => {
      // The row is found by its id; jsdom has no CSS.escape, and the ids need no escaping.
      stubCssEscape();
      mockProps = { ...mockProps, overflowMenuProps: { appendTo: 'parent' } };
      const onFocus = vi.fn();
      mockTabProps[6] = { ...mockTabProps[6], onFocus };
      await updateWrapper();
      await resize(390);
      await openMenu();
      await click(row('6'));
      await finishTransitions();
      await openMenu();
      await finishTransitions();
      act(() => row('7').focus());

      await setProps({ selected: '6' });
      await resize(390);

      // The tab's focus event: focus never went there, even for a moment.
      expect([onFocus.mock.calls.length, document.activeElement]).toEqual([0, row('7')]);
    });

    // The route changed to a tab in the menu: it joins the row, and the indicator slides there from the old one.
    it('slides the indicator to a current tab that was in the menu', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        const n = Number(this.id.replace('dt-tab-', '')) || 0;
        return { left: n * 100, right: n * 100 + 90, top: 0, bottom: 30, width: 90, height: 30 } as DOMRect;
      });
      const animate = vi.fn((_frames: Keyframe[]) => ({ cancel: vi.fn() }));
      Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, writable: true, value: animate });
      await updateWrapper();
      await resize(390);

      await setProps({ selected: '6' });
      await resize(390);

      expect([visibleIds(), animate.mock.calls.some(([frames]) => frames[0].translate)])
        .toEqual([['1', '2', '3', '6'], true]);
    });
  });
});
