import DtcControlSelection from './control_selection.vue';

import { expect } from 'vitest';
import { flushPromises, mount, shallowMount } from '@vue/test-utils';
import { nextTick } from 'vue';
import {
  mountClearableControl,
  ADD_BUTTON_SELECTOR as addButtonSelector,
  REMOVE_BUTTON_SELECTOR as clearButtonSelector,
} from '@/src/lib/test/utils_test';

const selections = ['selection1', 'selection2', 'selection3'];
const anchorButtonSelector = '.d-w100p';

const manySelections = [
  'alpha',
  'beta',
  'gamma',
  'delta',
  'epsilon',
  'zeta',
  'eta',
];

const inputValue = selections[1];

describe('control_selection.vue test', function () {
  let wrapper;

  const _mountWrapper = (props = {}) => {
    wrapper = shallowMount(DtcControlSelection, {
      props: {
        value: inputValue,
        validValues: selections,
        ...props,
      },
    });
  };

  beforeAll(function () {
    _mountWrapper();
  });

  describe('When the selection is empty', function () {
    it('Should display a non-breaking space to hold the label height', function () {
      _mountWrapper({ value: null });

      expect(wrapper.vm.selectedLabel).toBe('\u00A0');
    });
  });

  describe('selectFirst', function () {
    beforeEach(function () {
      _mountWrapper({
        value: null,
        validValues: manySelections,
        defaultValue: manySelections[0],
        disabledValues: new Set(['alpha']),
      });
    });

    it('Should skip disabled options and select the first enabled one', function () {
      wrapper.vm.query = '';
      const closeSpy = vi.fn();
      wrapper.vm.selectFirst(closeSpy);
      // 'alpha' is disabled — next enabled is 'beta'
      const emitted = wrapper.emitted('update:value');
      expect(emitted).toBeTruthy();
      expect(emitted[0][0]).toBe('beta');
    });
  });

  describe('Opening on the current value', function () {
    let menu;

    async function openMenu (props) {
      menu = mount(DtcControlSelection, {
        attachTo: document.body,
        props,
        // A real transition: its end is when the popover focuses the search field.
        global: { directives: { 'dt-focustrap': {} }, stubs: { transition: false } },
      });
      await open();
    }

    async function open () {
      // A pointer click (detail 1): a keyboard one would start on the first row by itself.
      menu.find(anchorButtonSelector).element
        .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      // The transition and the search field's focus each take a few frames.
      for (let frame = 0; frame < 5; frame++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        await flushPromises();
      }
    }

    const searchInput = () => document.querySelector('input[type="search"]');
    const highlighted = () => document.querySelector('.d-list-item--highlighted')?.textContent.trim();

    async function press (key) {
      document.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', { key, code: key, bubbles: true }),
      );
      await flushPromises();
    }

    async function type (text) {
      searchInput().value = text;
      searchInput().dispatchEvent(new Event('input', { bubbles: true }));
      await flushPromises();
    }

    afterEach(function () {
      menu.unmount();
    });

    it('focuses the current row in a menu without a search field', async function () {
      await openMenu({ value: inputValue, validValues: selections });

      expect(document.activeElement.textContent.trim()).toBe(inputValue);
    });

    it('keeps focus in the search field, and arrows move from the current row', async function () {
      const rowFocused = vi.fn();
      const onFocusIn = e => e.target.getAttribute('role') === 'menuitem' && rowFocused();
      document.addEventListener('focusin', onFocusIn);

      await openMenu({ value: 'epsilon', validValues: manySelections });
      document.removeEventListener('focusin', onFocusIn);

      expect(document.activeElement).toBe(searchInput());
      expect(rowFocused).not.toHaveBeenCalled();
      expect(highlighted()).toBe('epsilon');

      await press('ArrowDown');

      expect(document.activeElement.textContent.trim()).toBe('zeta');
    });

    it('keeps the current value on Enter with an empty query', async function () {
      await openMenu({ value: 'epsilon', validValues: manySelections });

      await press('Enter');

      expect(menu.emitted('update:value')).toBeUndefined();
      expect(menu.find(anchorButtonSelector).attributes('aria-expanded')).toBe('false');
    });

    it('keeps a value that is not in the list on Enter with an empty query', async function () {
      await openMenu({ value: 'omega', validValues: manySelections });

      await press('Enter');

      expect(menu.emitted('update:value')).toBeUndefined();
    });

    it('highlights the row under the pointer, and the current row again once it leaves', async function () {
      await openMenu({ value: 'epsilon', validValues: manySelections });

      document.querySelector('[role="menuitem"] span')
        .dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      await flushPromises();

      expect(highlighted()).toBe('alpha');
      expect(document.activeElement).toBe(searchInput());

      document.querySelector('.d-of-y-auto').dispatchEvent(new MouseEvent('mouseleave'));
      await flushPromises();

      expect(highlighted()).toBe('epsilon');
    });

    it('moves row focus with the pointer, so Enter picks the highlighted row', async function () {
      await openMenu({ value: inputValue, validValues: selections });
      const [first] = document.querySelectorAll('[role="menuitem"]');

      first.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      await flushPromises();
      document.querySelector('.d-of-y-auto').dispatchEvent(new MouseEvent('mouseleave'));
      await flushPromises();

      expect(document.activeElement).toBe(first);
      expect(highlighted()).toBe(first.textContent.trim());
    });

    it('leaves the highlight clear after a cleared query, once the pointer leaves', async function () {
      await openMenu({ value: 'epsilon', validValues: manySelections });

      await type('eta');
      await type('');
      document.querySelector('.d-of-y-auto').dispatchEvent(new MouseEvent('mouseleave'));
      await flushPromises();

      expect(highlighted()).toBeUndefined();
    });

    it('returns the highlight to the current row when ArrowUp goes back to the search field', async function () {
      await openMenu({ value: 'beta', validValues: manySelections });

      await press('ArrowUp');
      await press('ArrowUp');

      expect(document.activeElement).toBe(searchInput());
      expect(highlighted()).toBe('beta');
    });

    it('drops the highlight once a query is typed, and restores it on reopening', async function () {
      // 'beta' stays in the filtered list, so a highlight left on it would send ArrowDown past it.
      await openMenu({ value: 'beta', validValues: manySelections });

      await type('eta');

      expect(highlighted()).toBeUndefined();

      await press('ArrowDown');

      expect(document.activeElement.textContent.trim()).toBe('beta');

      await press('Escape');
      await open();

      expect(searchInput().value).toBe('');
      expect(highlighted()).toBe('beta');
    });
  });

  describe('Clearable collapsed state', function () {
    let behaviorWrapper;

    const mountBehaviorWrapper = (props = {}) => {
      behaviorWrapper?.unmount();
      behaviorWrapper = mountClearableControl(DtcControlSelection, {
        value: null,
        validValues: selections,
        ...props,
      });
    };

    afterEach(function () {
      behaviorWrapper?.unmount();
    });

    it('Should render the label and add button without the dropdown when empty', function () {
      mountBehaviorWrapper();

      expect(behaviorWrapper.text()).toContain('Label');
      expect(behaviorWrapper.find(addButtonSelector).exists()).toBe(true);
      expect(behaviorWrapper.find(anchorButtonSelector).exists()).toBe(false);
      expect(behaviorWrapper.find(clearButtonSelector).exists()).toBe(false);
    });

    it('Should collapse on dropdown close when the selection is still empty', async function () {
      mountBehaviorWrapper();

      await behaviorWrapper.find(addButtonSelector).trigger('click');
      await nextTick();
      behaviorWrapper.findComponent({ name: 'DtDropdown' }).vm.$emit('opened', false);
      await nextTick();

      expect(behaviorWrapper.find(anchorButtonSelector).exists()).toBe(false);
      expect(behaviorWrapper.find(addButtonSelector).exists()).toBe(true);
    });

    it('Should open the dropdown when the add button is clicked', async function () {
      mountBehaviorWrapper();

      await behaviorWrapper.find(addButtonSelector).trigger('click');
      await nextTick();

      expect(behaviorWrapper.findComponent({ name: 'DtDropdown' }).props('open')).toBe(true);
    });

    it('Should collapse when an external reset clears the selection', async function () {
      mountBehaviorWrapper();

      await behaviorWrapper.find(addButtonSelector).trigger('click');
      await behaviorWrapper.setProps({ value: selections[0] });
      expect(behaviorWrapper.find(anchorButtonSelector).exists()).toBe(true);

      await behaviorWrapper.setProps({ value: null });

      expect(behaviorWrapper.find(anchorButtonSelector).exists()).toBe(false);
      expect(behaviorWrapper.find(addButtonSelector).exists()).toBe(true);
    });
  });
});
