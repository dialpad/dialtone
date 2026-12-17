import { mount } from '@vue/test-utils';
import { h, nextTick, ref, Transition } from 'vue';
import DtTabGroup from './TabGroup.vue';
import DtTab from './Tab.vue';

const baseProps = { ariaLabel: 'Views', selected: 'p2' };

let mockProps = {};
let mockSlots = {};
let mockGlobal = {};
let mockAttrs = {};

const tab = (id, props = {}) => h(DtTab, { key: id, id, panelId: `p${id}`, ...props }, () => `Tab ${id}`);
const tabs = ids => ids.map(id => tab(id));

// Renders its tabs from its own state, so changing that state re-renders this component but never the group.
const createOwnTabs = (initial, render = tabs) => {
  const state = ref(initial);
  const component = { render: () => h('div', render(state.value)) };
  return { state, component };
};

// jsdom has no layout: give tab N a box at left N × 100, so the indicator has a distance to travel.
const stubTabRects = () => vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
  const n = Number(this.id.replace('dt-tab-', '')) || 0;
  return { left: n * 100, right: n * 100 + 90, top: 0, bottom: 30, width: 90, height: 30 };
});

describe('DtTabGroup tab registry Tests', () => {
  let wrapper;
  let tabList;

  const updateWrapper = () => {
    // A test-only data-qa on the tablist, merged with any tablist props the test passes.
    const tabListChildProps = { ...mockProps.tabListChildProps, 'data-qa': 'registry-tablist' };
    wrapper = mount(DtTabGroup, {
      attachTo: document.body,
      props: { ...baseProps, ...mockProps, tabListChildProps },
      attrs: { ...mockAttrs },
      slots: { tabs: () => tabs(['1', '2', '3']), ...mockSlots },
      global: mockGlobal,
    });
    tabList = wrapper.find('[data-qa="registry-tablist"]');
  };

  const tabEl = id => wrapper.findAll('[data-qa="dt-tab"]').find(t => t.attributes('id') === `dt-tab-${id}`);
  const focusedTabId = () => document.activeElement.id;

  afterEach(() => {
    wrapper.unmount();
    mockProps = {};
    mockSlots = {};
    mockGlobal = {};
    mockAttrs = {};
    vi.restoreAllMocks();
    // jsdom has no animate: the indicator tests stub it.
    delete HTMLElement.prototype.animate;
  });

  describe('Interactivity Tests', () => {
    it('emits change with today\'s payload on a click', async () => {
      updateWrapper();

      await tabEl('3').trigger('click');

      expect(wrapper.emitted('change')).toEqual([[{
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

    it.each(['right', 'home', 'end'])('emits change, and no before-change, on an auto-activation %s key', async key => {
      mockProps = { activationMode: 'auto' };
      updateWrapper();
      tabEl('2').element.focus();

      await tabList.trigger(`keydown.${key}`);

      const selected = { right: 'p3', home: 'p1', end: 'p3' }[key];
      expect([wrapper.emitted('before-change'), wrapper.emitted('change')[0][0].selected]).toEqual([undefined, selected]);
    });

    it.each(['enter', 'space'])('emits before-change with the %s keydown itself and the target panel', async key => {
      updateWrapper();
      tabEl('2').element.focus();
      await tabList.trigger('keydown.right');
      let keydownEvent;
      tabList.element.addEventListener('keydown', event => { keydownEvent = event; });

      await tabList.trigger(`keydown.${key}`);

      const [[event, payload]] = wrapper.emitted('before-change');
      expect(event).toBe(keydownEvent);
      expect(payload).toEqual({ selected: 'p3' });
    });

    it.each(['enter', 'space'])('doesn\'t change the tab when before-change cancels the %s key', async key => {
      mockAttrs = { onBeforeChange: event => event.preventDefault() };
      updateWrapper();
      tabEl('2').element.focus();
      await tabList.trigger('keydown.right');

      await tabList.trigger(`keydown.${key}`);

      expect([wrapper.emitted('change'), tabEl('3').attributes('aria-selected')]).toEqual([undefined, 'false']);
    });

    it('selects a tab built on DtTab with extends when it\'s clicked', async () => {
      const ExtendedTab = { extends: DtTab };
      mockSlots = {
        tabs: () => [tab('1'), tab('2'), h(ExtendedTab, { key: '3', id: '3', panelId: 'p3' }, () => 'Tab 3')],
      };
      updateWrapper();

      await tabEl('3').trigger('click');

      expect(wrapper.emitted('change')?.[0][0].selected).toBe('p3');
    });

    it('selects the panel a tab\'s passed-through aria-controls names', async () => {
      mockSlots = { tabs: () => [tab('1'), tab('2'), tab('3', { 'aria-controls': 'dt-panel-custom' })] };
      updateWrapper();

      await tabEl('3').trigger('click');

      expect(wrapper.emitted('change')[0][0].selected).toBe('custom');
    });
  });

  describe('Accessibility Tests', () => {
    // DLT-4015's contract: the group knows its tabs without asking the DOM for them.
    it('never queries the tablist for tabs, through mount, keys, a click and a prop change', async () => {
      stubTabRects();
      const animate = vi.fn(() => ({ cancel: vi.fn() }));
      HTMLElement.prototype.animate = animate;
      const querySelector = vi.spyOn(Element.prototype, 'querySelector');
      const querySelectorAll = vi.spyOn(Element.prototype, 'querySelectorAll');
      updateWrapper();
      tabEl('2').element.focus();
      await tabList.trigger('keydown.right');
      await tabList.trigger('keydown.left');
      await tabList.trigger('keydown.home');
      await tabList.trigger('keydown.end');
      await tabEl('1').trigger('click');
      await wrapper.setProps({ selected: 'p3' });

      const tablistQueries = [...querySelector.mock.contexts, ...querySelectorAll.mock.contexts]
        .filter(context => context === tabList.element);
      // The click ran the indicator, which used to find the old tab with a tablist query.
      expect([tablistQueries, animate.mock.calls.length > 0]).toEqual([[], true]);
    });

    // Only a navigation group slides on a selected change from outside (TabGroupNavigation.test.js).
    it('doesn\'t slide the indicator when selected changes from outside', async () => {
      stubTabRects();
      const animate = vi.fn(() => ({ cancel: vi.fn() }));
      HTMLElement.prototype.animate = animate;
      updateWrapper();

      await wrapper.setProps({ selected: 'p3' });
      await nextTick();

      expect(animate).not.toHaveBeenCalled();
    });

    it('starts the indicator from a selected tab that is still leaving', async () => {
      stubTabRects();
      const animate = vi.fn(() => ({ cancel: vi.fn() }));
      HTMLElement.prototype.animate = animate;
      const { state, component } = createOwnTabs(true, show => [
        tab('1'),
        h(Transition, { name: 'leave' }, () => (show ? tab('2') : null)),
        tab('3'),
      ]);
      mockSlots = { tabs: component };
      mockGlobal = { stubs: { transition: false } };
      updateWrapper();

      state.value = false;
      await nextTick();
      await tabEl('3').trigger('click');

      const indicator = animate.mock.calls.find(([frames]) => frames[0].translate);
      expect(indicator[0][0].translate).toBe('-100px 0');
    });

    // A navigation group with no current tab: the first tab is the Tab stop, and when it leaves, the next takes over at
    // once, not when the leave ends.
    it('moves a navigation group\'s Tab stop off a tab that is leaving', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { state, component } = createOwnTabs(true, show => [
        h(Transition, { name: 'leave' }, () => (show ? tab('1') : null)),
        tab('2'),
        tab('3'),
      ]);
      mockProps = { navigation: true, selected: 'elsewhere' };
      mockSlots = { tabs: component };
      mockGlobal = { stubs: { transition: false } };
      updateWrapper();
      const stops = () => wrapper.findAll('[data-qa="dt-tab"]')
        .filter(t => t.attributes('tabindex') === '0').map(t => t.attributes('id'));
      await nextTick();
      const before = stops();

      state.value = false;
      await nextTick();

      expect([before, stops()]).toEqual([['dt-tab-1'], ['dt-tab-2']]);
    });

    it('removes a navigation tab whose root renders no element', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { state, component } = createOwnTabs(true, show => [show ? tab('1', { to: '/one' }) : null, tab('2')]);
      mockProps = { navigation: true, selected: 'elsewhere' };
      mockSlots = { tabs: component };
      mockGlobal = { components: { RouterLink: { render: () => null } } };
      updateWrapper();
      await nextTick();

      state.value = false;
      await nextTick();

      expect(tabEl('2').attributes('tabindex')).toBe('0');
    });

    // Only a navigation tab drops its own Tab stop as it leaves; a default tab is left as it was.
    it('leaves the tabindex of a default tab that is leaving', async () => {
      const { state, component } = createOwnTabs(true, show => [
        h(Transition, { name: 'leave' }, () => (show ? tab('1') : null)),
        tab('2'),
      ]);
      mockProps = { selected: 'p1' };
      mockSlots = { tabs: component };
      mockGlobal = { stubs: { transition: false } };
      updateWrapper();
      await nextTick();

      state.value = false;
      await nextTick();

      expect(tabEl('1').attributes('tabindex')).toBe('0');
    });

    it('roves in DOM order after a reorder that doesn\'t re-render the group', async () => {
      const { state, component } = createOwnTabs(['1', '2', '3']);
      mockSlots = { tabs: component };
      updateWrapper();

      state.value = ['1', '3', '2'];
      await nextTick();
      tabEl('3').element.focus();
      await tabList.trigger('keydown.right');

      expect(focusedTabId()).toBe('dt-tab-2');
    });

    it('reaches a tab added without re-rendering the group on the next arrow', async () => {
      const { state, component } = createOwnTabs(['1', '2']);
      mockSlots = { tabs: component };
      updateWrapper();

      state.value = ['1', '2', '4'];
      await nextTick();
      tabEl('2').element.focus();
      await tabList.trigger('keydown.right');

      expect(focusedTabId()).toBe('dt-tab-4');
    });

    it('roves on from a focused tab whose id changed', async () => {
      const { state, component } = createOwnTabs('3', thirdId => [tab('1'), tab('2'), h(DtTab, { key: 'third', id: thirdId, panelId: 'p3' }, () => 'Third'), tab('4')]);
      mockSlots = { tabs: component };
      updateWrapper();
      tabEl('3').element.focus();

      state.value = '3b';
      await nextTick();
      await tabList.trigger('keydown.right');

      expect(focusedTabId()).toBe('dt-tab-4');
    });

    it('ignores keys and clicks once its last tab is gone', async () => {
      const { state, component } = createOwnTabs(['1']);
      mockSlots = { tabs: component };
      mockProps = { tabListChildProps: { tabindex: 0 } };
      updateWrapper();

      state.value = [];
      await nextTick();
      tabList.element.focus();
      await tabList.trigger('keydown.right');
      await tabList.trigger('keydown.enter');
      await tabList.trigger('click');

      expect(wrapper.emitted('change')).toBeUndefined();
    });

    it('skips a tab whose root renders no element', async () => {
      mockGlobal = { components: { RouterLink: { render: () => null } } };
      mockSlots = { tabs: () => [tab('1', { to: '/one' }), tab('2'), tab('3')] };
      updateWrapper();
      tabEl('2').element.focus();

      await tabList.trigger('keydown.right');

      expect(focusedTabId()).toBe('dt-tab-3');
    });

    // In menu mode the group looks tabs up by id among the hidden ones.
    it('selects a tab whose id is also a built-in object property name', async () => {
      mockSlots = { tabs: () => [tab('1'), tab('constructor')] };
      mockProps = { selected: 'p1', overflow: 'menu' };
      updateWrapper();

      await tabEl('constructor').trigger('click');

      expect(wrapper.emitted('change')[0][0].selected).toBe('pconstructor');
    });

    it('doesn\'t rove to a DtTab rendered outside the tablist', async () => {
      mockSlots = { default: () => tabs(['9']) };
      updateWrapper();
      tabEl('3').element.focus();

      await tabList.trigger('keydown.right');

      expect(focusedTabId()).toBe('dt-tab-1');
    });
  });
});
