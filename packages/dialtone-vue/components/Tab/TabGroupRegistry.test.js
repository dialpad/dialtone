import { mount } from '@vue/test-utils';
import { h, nextTick, ref } from 'vue';
import DtTabGroup from './TabGroup.vue';
import DtTab from './Tab.vue';

const baseProps = { label: 'Views', selected: 'p2' };

let mockProps = {};
let mockSlots = {};

const tabs = ids => ids.map(id => h(DtTab, { key: id, id, panelId: `p${id}` }, () => `Tab ${id}`));

// Renders its tabs from its own state, so changing that state re-renders this component but never the group.
const createOwnOrderTabs = initialIds => {
  const ids = ref(initialIds);
  const component = { render: () => h('div', tabs(ids.value)) };
  return { ids, component };
};

describe('DtTabGroup tab registry Tests', () => {
  let wrapper;
  let tabList;

  const updateWrapper = () => {
    wrapper = mount(DtTabGroup, {
      attachTo: document.body,
      props: { ...baseProps, ...mockProps },
      slots: { tabs: () => tabs(['1', '2', '3']), ...mockSlots },
    });
    tabList = wrapper.find('[role="tablist"]');
  };

  const focusTab = id => document.getElementById(`dt-tab-${id}`).focus();
  const focusedTabId = () => document.activeElement.id;

  afterEach(() => {
    wrapper.unmount();
    mockProps = {};
    mockSlots = {};
  });

  describe('Interactivity Tests', () => {
    it('emits change with today\'s payload on a click', async () => {
      updateWrapper();

      await wrapper.find('#dt-tab-3').trigger('click');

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

    it('emits change, and no before-change, on an auto-activation arrow', async () => {
      mockProps = { activationMode: 'auto' };
      updateWrapper();
      focusTab('2');

      await tabList.trigger('keydown.right');

      expect(wrapper.emitted('before-change')).toBeUndefined();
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

    it.each(['enter', 'space'])('emits before-change with the %s keydown and the target panel', async key => {
      updateWrapper();
      focusTab('2');
      await tabList.trigger('keydown.right');
      let keydownEvent;
      tabList.element.addEventListener('keydown', event => { keydownEvent = event; });

      await tabList.trigger(`keydown.${key}`);

      expect(wrapper.emitted('before-change')).toEqual([[keydownEvent, { selected: 'p3' }]]);
    });
  });

  describe('Accessibility Tests', () => {
    // DLT-4015's contract: the group knows its tabs without asking the DOM for them.
    it('never queries the tablist for tabs, through mount, keys, a click and a prop change', async () => {
      // With animation supported, the indicator's snapshot path runs on a click.
      const animate = vi.fn(() => ({ cancel: vi.fn() }));
      HTMLElement.prototype.animate = animate;
      const querySelector = vi.spyOn(Element.prototype, 'querySelector');
      const querySelectorAll = vi.spyOn(Element.prototype, 'querySelectorAll');

      updateWrapper();
      focusTab('2');
      await tabList.trigger('keydown.right');
      await tabList.trigger('keydown.left');
      await tabList.trigger('keydown.home');
      await tabList.trigger('keydown.end');
      await wrapper.find('#dt-tab-1').trigger('click');
      await wrapper.setProps({ selected: 'p3' });

      const tablistEl = tabList.element;
      const calls = [...querySelector.mock.contexts, ...querySelectorAll.mock.contexts]
        .filter(context => context === tablistEl);
      querySelector.mockRestore();
      querySelectorAll.mockRestore();
      delete HTMLElement.prototype.animate;
      expect(calls).toEqual([]);
    });

    it('roves in DOM order after a reorder that doesn\'t re-render the group', async () => {
      const { ids, component } = createOwnOrderTabs(['1', '2', '3']);
      mockSlots = { tabs: component };
      updateWrapper();

      ids.value = ['1', '3', '2'];
      await nextTick();
      focusTab('3');
      await tabList.trigger('keydown.right');

      expect(focusedTabId()).toBe('dt-tab-2');
    });

    it('reaches a tab added without re-rendering the group on the next arrow', async () => {
      const { ids, component } = createOwnOrderTabs(['1', '2']);
      mockSlots = { tabs: component };
      updateWrapper();

      ids.value = ['1', '2', '4'];
      await nextTick();
      focusTab('2');
      await tabList.trigger('keydown.right');

      expect(focusedTabId()).toBe('dt-tab-4');
    });

    it('doesn\'t rove to a DtTab rendered outside the tablist', async () => {
      mockSlots = { default: () => tabs(['9']) };
      updateWrapper();
      focusTab('3');

      await tabList.trigger('keydown.right');

      expect(focusedTabId()).toBe('dt-tab-1');
    });
  });
});
