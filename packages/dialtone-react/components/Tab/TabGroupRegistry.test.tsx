import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { DtLinkProvider } from '../../common/link';
import { DtTransition } from '../../common/transition';
import { finishTransitions } from '../../tests/helpers/transition';
import { DtTab, type DtTabProps } from './Tab';
import { DtTabGroup, type DtTabGroupProps } from './TabGroup';

const baseProps: DtTabGroupProps = { ariaLabel: 'Views', selected: 'p2' };

const tab = (id: string, props: Partial<DtTabProps> = {}) => (
  <DtTab key={id} id={id} panelId={`p${id}`} {...props}>{`Tab ${id}`}</DtTab>
);
const tabs = (ids: string[]) => ids.map(id => tab(id));

// Renders its tabs from its own state, so changing that state re-renders this component but never the group.
const createOwnTabs = <S,>(initial: S, renderTabs: (state: S) => ReactNode) => {
  const handle = { set: (_state: S) => {} };
  const Component = () => {
    const [state, setState] = useState(initial);
    useLayoutEffect(() => { handle.set = setState; }, []);
    return <div>{renderTabs(state)}</div>;
  };
  return { component: <Component />, update: (state: S) => act(() => handle.set(state)) };
};

// jsdom has no layout: give tab N a box at left N × 100, so the indicator has a distance to travel.
const stubTabRects = () => vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
  const n = Number(this.id.replace('dt-tab-', '')) || 0;
  return { left: n * 100, right: n * 100 + 90, top: 0, bottom: 30, width: 90, height: 30 } as DOMRect;
});

// jsdom has no animate: the indicator tests stub it.
const stubAnimate = () => {
  const animate = vi.fn(() => ({ cancel: vi.fn() }));
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, writable: true, value: animate });
  return animate;
};

// A link component whose root renders no element.
const NoElementLink = () => null;

const tabEl = (id: string) => {
  const found = screen.getAllByTestId('dt-tab').find(t => t.getAttribute('id') === `dt-tab-${id}`);
  if (!found) throw new Error(`No tab with id ${id}`);
  return found;
};
const focusedTabId = () => document.activeElement?.id;
const focus = (el: HTMLElement) => act(() => { el.focus(); });

describe('DtTabGroup tab registry Tests', () => {
  // The group, with a test-only data-qa on its tablist merged with any tablist props the test passes.
  const group = (props: DtTabGroupProps = {}) => (
    <DtTabGroup
      {...baseProps}
      tabs={tabs(['1', '2', '3'])}
      {...props}
      tabListChildProps={{ ...props.tabListChildProps, 'data-qa': 'registry-tablist' }}
    />
  );
  const tabList = () => screen.getByTestId('registry-tablist');

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  });

  describe('Interactivity Tests', () => {
    it('emits change with today\'s payload on a click', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(group({ onChange }));

      await user.click(tabEl('3'));

      expect(onChange.mock.calls).toEqual([[{
        selected: 'p3',
        disabled: false,
        size: 300,
        kind: 'default',
        outlined: false,
        orientation: 'horizontal',
        spread: 'none',
        focusedTabId: '3',
      }]]);
    });

    it.each([['right', '{ArrowRight}'], ['home', '{Home}'], ['end', '{End}']])('emits change, and no before-change, on an auto-activation %s key', async (key, keys) => {
      const user = userEvent.setup();
      const onBeforeChange = vi.fn();
      const onChange = vi.fn();
      render(group({ activationMode: 'auto', onBeforeChange, onChange }));
      focus(tabEl('2'));

      await user.keyboard(keys);

      const selected = { right: 'p3', home: 'p1', end: 'p3' }[key];
      expect([onBeforeChange.mock.calls.length, onChange.mock.calls[0][0].selected]).toEqual([0, selected]);
    });

    it.each([['enter', '{Enter}'], ['space', ' ']])('emits before-change with the %s keydown itself and the target panel', async (_, keys) => {
      const user = userEvent.setup();
      const onBeforeChange = vi.fn();
      render(group({ onBeforeChange }));
      focus(tabEl('2'));
      await user.keyboard('{ArrowRight}');
      let keydownEvent: Event | undefined;
      tabList().addEventListener('keydown', event => { keydownEvent = event; });

      await user.keyboard(keys);

      const [[event, payload]] = onBeforeChange.mock.calls;
      expect(event.nativeEvent).toBe(keydownEvent);
      expect(payload).toEqual({ selected: 'p3' });
    });

    it.each([['enter', '{Enter}'], ['space', ' ']])('doesn\'t change the tab when before-change cancels the %s key', async (_, keys) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(group({ onBeforeChange: event => event.preventDefault(), onChange }));
      focus(tabEl('2'));
      await user.keyboard('{ArrowRight}');

      await user.keyboard(keys);

      expect([onChange.mock.calls.length, tabEl('3').getAttribute('aria-selected')]).toEqual([0, 'false']);
    });

    it('selects a tab built on DtTab with extends when it\'s clicked', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      // The React analogue of a component that `extends` DtTab: one that renders it.
      const ExtendedTab = (props: DtTabProps) => <DtTab {...props}>Tab 3</DtTab>;
      render(group({ tabs: [tab('1'), tab('2'), <ExtendedTab key="3" id="3" panelId="p3" />], onChange }));

      await user.click(tabEl('3'));

      expect(onChange.mock.calls[0]?.[0].selected).toBe('p3');
    });

    it('selects the panel a tab\'s passed-through aria-controls names', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(group({ tabs: [tab('1'), tab('2'), tab('3', { 'aria-controls': 'dt-panel-custom' })], onChange }));

      await user.click(tabEl('3'));

      expect(onChange.mock.calls[0][0].selected).toBe('custom');
    });
  });

  describe('Accessibility Tests', () => {
    // DLT-4015's contract: the group knows its tabs without asking the DOM for them.
    it('never queries the tablist for tabs, through mount, keys, a click and a prop change', async () => {
      const user = userEvent.setup();
      stubTabRects();
      const animate = stubAnimate();
      const querySelector = vi.spyOn(Element.prototype, 'querySelector');
      const querySelectorAll = vi.spyOn(Element.prototype, 'querySelectorAll');
      const { rerender } = render(group());
      focus(tabEl('2'));
      await user.keyboard('{ArrowRight}');
      await user.keyboard('{ArrowLeft}');
      await user.keyboard('{Home}');
      await user.keyboard('{End}');
      await user.click(tabEl('1'));
      rerender(group({ selected: 'p3' }));

      const tablistQueries = [...querySelector.mock.contexts, ...querySelectorAll.mock.contexts]
        .filter(context => context === tabList());
      // The click ran the indicator, which used to find the old tab with a tablist query.
      expect([tablistQueries, animate.mock.calls.length > 0]).toEqual([[], true]);
    });

    it('starts the indicator from a selected tab that is still leaving', async () => {
      const user = userEvent.setup();
      stubTabRects();
      const animate = stubAnimate();
      const { component, update } = createOwnTabs(true, show => [
        tab('1'),
        <DtTransition key="2" show={show} name="leave" unmountOnLeave>{tab('2')}</DtTransition>,
        tab('3'),
      ]);
      render(group({ tabs: component }));

      update(false);
      await user.click(tabEl('3'));

      const calls = animate.mock.calls as unknown as Array<[Array<{ translate?: string }>]>;
      const indicator = calls.find(([frames]) => frames[0].translate);
      expect(indicator?.[0][0].translate).toBe('-100px 0');
    });

    // Only a navigation group slides on a selected change from outside (TabGroupNavigation.test.tsx).
    it('doesn\'t slide the indicator when selected changes from outside', () => {
      stubTabRects();
      const animate = stubAnimate();
      const { rerender } = render(group());

      rerender(group({ selected: 'p3' }));

      expect(animate).not.toHaveBeenCalled();
    });

    // A navigation group with no current tab: the first tab is the Tab stop, and when it leaves, the next takes over.
    // Vue moves it as the leave starts; a React DtTab can't tell it's leaving, so here it moves once the leave ends.
    it('moves a navigation group\'s Tab stop off a tab that is leaving', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { component, update } = createOwnTabs(true, show => [
        <DtTransition key="1" show={show} name="leave" unmountOnLeave>{tab('1')}</DtTransition>,
        tab('2'),
        tab('3'),
      ]);
      render(group({ tabs: component, navigation: true, selected: 'elsewhere' }));
      const stops = () => screen.getAllByTestId('dt-tab')
        .filter(t => t.getAttribute('tabindex') === '0').map(t => t.getAttribute('id'));
      const before = stops();

      update(false);
      await finishTransitions();

      expect([before, stops()]).toEqual([['dt-tab-1'], ['dt-tab-2']]);
    });

    it('removes a navigation tab whose root renders no element', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { component, update } = createOwnTabs(true, show => [show ? tab('1', { to: '/one' }) : null, tab('2')]);
      render(
        <DtLinkProvider component={NoElementLink}>
          {group({ tabs: component, navigation: true, selected: 'elsewhere' })}
        </DtLinkProvider>,
      );

      update(false);

      expect(tabEl('2').getAttribute('tabindex')).toBe('0');
    });

    // Only a navigation tab drops its own Tab stop as it leaves; a default tab is left as it was.
    it('leaves the tabindex of a default tab that is leaving', () => {
      const { component, update } = createOwnTabs(true, show => [
        <DtTransition key="1" show={show} name="leave" unmountOnLeave>{tab('1')}</DtTransition>,
        tab('2'),
      ]);
      render(group({ tabs: component, selected: 'p1' }));

      update(false);

      expect(tabEl('1').getAttribute('tabindex')).toBe('0');
    });

    it('roves in DOM order after a reorder that doesn\'t re-render the group', async () => {
      const user = userEvent.setup();
      const { component, update } = createOwnTabs(['1', '2', '3'], tabs);
      render(group({ tabs: component }));

      update(['1', '3', '2']);
      focus(tabEl('3'));
      await user.keyboard('{ArrowRight}');

      expect(focusedTabId()).toBe('dt-tab-2');
    });

    it('reaches a tab added without re-rendering the group on the next arrow', async () => {
      const user = userEvent.setup();
      const { component, update } = createOwnTabs(['1', '2'], tabs);
      render(group({ tabs: component }));

      update(['1', '2', '4']);
      focus(tabEl('2'));
      await user.keyboard('{ArrowRight}');

      expect(focusedTabId()).toBe('dt-tab-4');
    });

    it('roves on from a focused tab whose id changed', async () => {
      const user = userEvent.setup();
      const { component, update } = createOwnTabs('3', thirdId => [
        tab('1'),
        tab('2'),
        <DtTab key="third" id={thirdId} panelId="p3">Third</DtTab>,
        tab('4'),
      ]);
      render(group({ tabs: component }));
      focus(tabEl('3'));

      update('3b');
      await user.keyboard('{ArrowRight}');

      expect(focusedTabId()).toBe('dt-tab-4');
    });

    it('ignores keys and clicks once its last tab is gone', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const { component, update } = createOwnTabs(['1'], tabs);
      render(group({ tabs: component, tabListChildProps: { tabIndex: 0 }, onChange }));

      update([]);
      focus(tabList());
      await user.keyboard('{ArrowRight}');
      await user.keyboard('{Enter}');
      await user.click(tabList());

      expect(onChange).not.toHaveBeenCalled();
    });

    it('skips a tab whose root renders no element', async () => {
      const user = userEvent.setup();
      render(
        <DtLinkProvider component={NoElementLink}>
          {group({ tabs: [tab('1', { to: '/one' }), tab('2'), tab('3')] })}
        </DtLinkProvider>,
      );
      focus(tabEl('2'));

      await user.keyboard('{ArrowRight}');

      expect(focusedTabId()).toBe('dt-tab-3');
    });

    // In menu mode the group looks tabs up by id among the hidden ones.
    it('selects a tab whose id is also a built-in object property name', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(group({ tabs: tabs(['1', 'constructor']), selected: 'p1', overflow: 'menu', onChange }));

      await user.click(tabEl('constructor'));

      expect(onChange.mock.calls[0][0].selected).toBe('pconstructor');
    });

    it('doesn\'t rove to a DtTab rendered outside the tablist', async () => {
      const user = userEvent.setup();
      render(group({ children: tabs(['9']) }));
      focus(tabEl('3'));

      await user.keyboard('{ArrowRight}');

      expect(focusedTabId()).toBe('dt-tab-1');
    });
  });
});
