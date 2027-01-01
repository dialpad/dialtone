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

  describe('Name pickers', function () {
    let menu;

    function mountPicker (props) {
      menu = mount(DtcControlSelection, {
        attachTo: document.body,
        props: { picker: 'icon', required: true, value: 'check-circle', ...props },
        slots: { default: 'Name' },
        global: { directives: { 'dt-focustrap': {} }, stubs: { transition: false } },
      });
      return menu.get(anchorButtonSelector);
    }

    // The transition and the search field's focus each take a few frames.
    const settle = async () => {
      for (let frame = 0; frame < 5; frame++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        await flushPromises();
      }
    };
    const search = () => document.querySelector('input[type="search"]');
    const rowNames = () => [...document.querySelectorAll('.d-list-item')].map(row => row.textContent.trim());
    const type = async (text) => {
      await menu.findComponent({ name: 'DtInput' }).vm.$emit('update:modelValue', text);
    };

    afterEach(function () {
      menu.unmount();
    });

    it('takes the exact name first, shows an unlisted value and names the trigger', async () => {
      const validValues = ['alarm-check', 'check', 'check-circle', 'a', 'b', 'c'];
      const anchor = mountPicker({ validValues, value: 'nope' });
      const labelledBy = anchor.attributes('aria-labelledby').split(' ');
      expect(labelledBy.map(id => document.getElementById(id).textContent.trim())).toEqual(['Name', 'nope']);

      // Menu button state, before the list has ever opened.
      expect(anchor.attributes('aria-haspopup')).toBe('menu');
      expect(anchor.attributes('aria-expanded')).toBe('false');
      expect(anchor.attributes('aria-controls')).toBeTruthy();

      // A mouse click focuses the trigger first; focus alone mustn't open the list for the click to close.
      anchor.element.focus();
      await anchor.trigger('click');
      await settle();
      expect(anchor.attributes('aria-expanded')).toBe('true');
      expect(document.getElementById(search().getAttribute('aria-describedby')).textContent).toBe('nope');
      await type('CHECK');
      expect(rowNames()).toEqual(['check', 'check-circle', 'alarm-check']);
      search().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

      expect(menu.emitted('update:value')).toEqual([['check']]);
    });

    it('opens on Tab focus, stays shut after Escape and lets Tab out', async () => {
      const anchor = mountPicker({ validValues: manySelections, value: 'gamma' });
      anchor.element.focus();
      await anchor.trigger('keyup', { key: 'Tab' });
      await settle();
      expect(document.activeElement).toBe(search());

      search().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
      expect(anchor.attributes('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(anchor.element);

      await anchor.trigger('keyup', { key: 'Tab', shiftKey: true });
      await settle();
      // Enter on a row closes with focus back on the trigger, so its default would click the trigger open again.
      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      document.querySelector('.d-list-item').dispatchEvent(enter);
      expect(enter.defaultPrevented).toBe(true);
      await settle();
      expect(anchor.attributes('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(anchor.element);
      await anchor.trigger('keyup', { key: 'Tab' });
      await settle();
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      search().dispatchEvent(tab);
      await settle();
      // Focus is back on the trigger and the key is not cancelled, so the browser moves on from there.
      expect(tab.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(anchor.element);
      expect(anchor.attributes('aria-expanded')).toBe('false');
      expect(menu.emitted('update:value')).toEqual([['alpha']]);
    });

    it.each([
      ['[role="menu"]', {}],
      ['[role="menu"]', { shiftKey: true }],
      ['input[type="search"]', { shiftKey: true }],
    ])('lets Tab out from %s: %o', async (selector, modifiers) => {
      const anchor = mountPicker({ validValues: manySelections, value: 'gamma' });
      await anchor.trigger('click');
      await settle();
      // The menu itself is where a click on its padding or "No matches" leaves focus.
      const target = document.querySelector(selector);
      target.focus();
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true, ...modifiers });
      target.dispatchEvent(tab);
      await settle();

      expect(tab.defaultPrevented).toBe(false);
      expect(anchor.attributes('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(anchor.element);
    });

    it.each(['ctrlKey', 'altKey', 'metaKey'])('keeps the list open on Tab with %s', async (modifier) => {
      const anchor = mountPicker({ validValues: manySelections, value: 'gamma' });
      await anchor.trigger('click');
      await settle();
      const list = document.querySelector('[role="menu"]');
      for (const target of [search(), document.querySelector('.d-list-item'), list, anchor.element]) {
        target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, [modifier]: true }));
        await settle();
        expect(anchor.attributes('aria-expanded')).toBe('true');
      }
    });

    it.each([
      // A picker ranks its own matches; an icon slot keeps list order. Both put keyword matches last.
      [{ picker: 'icon' }, ['arrow-up', 'up-arrow', 'chevron-down']],
      [{ picker: undefined, keywordSet: 'icon' }, ['up-arrow', 'arrow-up', 'chevron-down']],
    ])('finds icons by keyword after name matches: %o', async (props, expected) => {
      const anchor = mountPicker({
        ...props,
        value: 'mic',
        validValues: ['chevron-down', 'up-arrow', 'arrow-up', 'mic', 'headset', 'a'],
      });
      await anchor.trigger('click');
      await settle();

      await type('Arrow');
      expect(rowNames()).toEqual(expected);
      // "microphone" is a keyword of mic and headset; only a word's start matches.
      await type('phone');
      expect(rowNames()).not.toContain('mic');
      // The separator between keywords isn't something to search for.
      await type('|');
      expect(rowNames()).toEqual([]);
      await type('-arrow-');
      expect(rowNames()).toContain('chevron-down');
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
