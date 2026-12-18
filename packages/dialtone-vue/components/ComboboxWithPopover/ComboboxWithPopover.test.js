import { h } from 'vue';
import { DtListItemGroup } from '@/components/ListItemGroup';
import { DtListItem } from '@/components/ListItem';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import { mount, flushPromises } from '@vue/test-utils';
import DtComboboxWithPopover from './ComboboxWithPopover.vue';
import DtInput from '@/components/Input/Input.vue';
import DtPopover from '@/components/Popover/Popover.vue';

// Constants
const baseProps = {
  label: 'Label Text',
  showLabel: true,
  size: 'md',
  description: '',
  listId: 'list',
  loading: false,
  showList: null,
};

describe('DtComboboxWithPopover Tests', () => {
  // Wrappers
  let wrapper;
  let inputWrapper;
  let listWrapper;

  // Environment
  let props = baseProps;
  let slots;
  let attrs;
  let selectStub;
  let escapeStub;
  let highlightStub;
  let openedStub;

  // Helpers
  const _setChildWrappers = () => {
    inputWrapper = wrapper.find('[data-qa="dt-combobox-input-wrapper"]');
    listWrapper = wrapper.find('[data-qa="dt-combobox-list-wrapper"]');
  };

  const _openComboboxPopover = async () => {
    await wrapper.setProps({ showList: true });
    wrapper.vm.$refs.combobox.onOpen(true, wrapper.vm.$refs.listWrapper);
    await wrapper.vm.$nextTick();
  };

  const _mountWrapper = () => {
    wrapper = mount(DtComboboxWithPopover, {
      props,
      slots,
      attrs,
      global: {
        stubs: {
          transition: false,
        },
        components: {
          DtInput,
        },
      },
      attachTo: document.body,
    });
  };

  // Setup
  beforeAll(() => {
    // RequestAnimationFrame and cancelAnimationFrame are undefined in the scope
    // Need to mock them to avoid error
    global.requestAnimationFrame = vi.fn();
    global.cancelAnimationFrame = vi.fn();
  });

  beforeEach(() => {
    selectStub = vi.fn();
    escapeStub = vi.fn();
    highlightStub = vi.fn();
    openedStub = vi.fn();
    attrs = { onSelect: selectStub, onEscape: escapeStub, onHighlight: highlightStub, onOpened: openedStub };
    _mountWrapper();
  });

  // Teardown
  afterEach(async () => {
    props = baseProps;
    slots = {};
    wrapper.unmount();
  });

  afterAll(() => {
    // Restore RequestAnimationFrame and cancelAnimationFrame
    global.requestAnimationFrame = undefined;
    global.cancelAnimationFrame = undefined;
  });

  it('clears a teleported option when hovering a group heading before Enter', async () => {
    wrapper.unmount();
    wrapper = mount(DtComboboxWithPopover, {
      props: { label: 'Teams', showList: true, listId: 'teams' },
      slots: {
        input: ({ inputProps }) => h(DtInput, inputProps),
        list: ({ listProps }) => h('ul', listProps, [
          h('li', { role: 'presentation' }, h(DtListItemGroup, { id: 'team', heading: 'Teams' }, () => [
            h(DtListItem, { id: 'sales', role: 'option', navigationType: 'arrow-keys' }, () => 'Sales'),
          ])),
        ]),
      },
      global: { plugins: [DtFocustrapDirective], stubs: { transition: true } },
      attachTo: document.body,
    });
    await flushPromises();
    const list = wrapper.findComponent(DtPopover).findComponent({ ref: 'content' });
    list.vm.$emit('after-enter');
    await flushPromises();
    await list.get('#sales').trigger('mousemove');
    expect(wrapper.get('input').attributes('aria-activedescendant')).toBe('sales');
    await list.get('#team-heading').trigger('mousemove');
    await wrapper.get('input').trigger('keydown', { key: 'Enter', code: 'Enter' });
    expect(wrapper.emitted('select')).toBeUndefined();
    expect(wrapper.get('input').attributes('aria-activedescendant')).toBeUndefined();
  });

  it('retains input focus and option navigation when the listbox opens', async () => {
    wrapper.unmount();
    wrapper = mount(DtComboboxWithPopover, {
      props: { label: 'Choose', showList: true, listId: 'focus-list' },
      slots: {
        input: ({ inputProps }) => h(DtInput, { ...inputProps, id: 'focus-input' }),
        list: ({ listProps }) => h('ul', listProps, [
          h(DtListItem, { role: 'option', id: 'focus-option', navigationType: 'arrow-keys' }, () => 'Alpha'),
        ]),
      },
      global: { plugins: [DtFocustrapDirective], stubs: { transition: true } },
      attachTo: document.body,
    });
    const input = wrapper.find('input');
    input.element.focus();
    const popover = wrapper.findComponent(DtPopover);
    popover.findComponent({ ref: 'content' }).vm.$emit('after-enter');
    await flushPromises();
    expect(document.activeElement).toBe(input.element);
    await input.trigger('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    expect(document.activeElement).toBe(input.element);
    expect(input.attributes('aria-activedescendant')).toBe('focus-option');
  });

  describe('When keyboard focus leaves the combobox', () => {
    let outsideButton;
    let otherWrappers;
    let mountedAt;

    const _mountFocusCombobox = (extraProps = {}, extraSlots = {}) => {
      const combobox = mount(DtComboboxWithPopover, {
        props: { label: 'Choose', ...extraProps },
        slots: {
          input: ({ inputProps }) => h(DtInput, inputProps),
          list: ({ listProps }) => h('ul', listProps, [
            h(DtListItem, { role: 'option', navigationType: 'arrow-keys' }, () => 'Alpha'),
          ]),
          ...extraSlots,
        },
        global: { plugins: [DtFocustrapDirective], stubs: { transition: true } },
        attachTo: document.body,
      });
      mountedAt = Date.now();
      return combobox;
    };

    const INPUT_SELECTOR = '[data-qa="dt-input-input"]';

    const _isExpanded = (comboboxWrapper) => comboboxWrapper.get(INPUT_SELECTOR).attributes('aria-expanded') === 'true';

    const _focusInput = async (comboboxWrapper) => {
      // Vue drops an event stamped in the same millisecond its listener was attached,
      // so wait for the clock to move past mount before focusing.
      await vi.waitFor(() => expect(Date.now()).toBeGreaterThan(mountedAt));
      comboboxWrapper.get(INPUT_SELECTOR).element.focus();
      await vi.waitFor(() => expect(_isExpanded(comboboxWrapper)).toBe(true));
    };

    beforeEach(() => {
      wrapper.unmount();
      otherWrappers = [];
      outsideButton = document.createElement('button');
      document.body.appendChild(outsideButton);
    });

    afterEach(() => {
      otherWrappers.forEach(other => other.unmount());
      outsideButton.remove();
    });

    it('closes the list when focus moves to an element outside the combobox', async () => {
      wrapper = _mountFocusCombobox();
      await _focusInput(wrapper);
      outsideButton.focus();
      await flushPromises();
      expect(_isExpanded(wrapper)).toBe(false);
    });

    it('keeps the list open when focus moves into the popover', async () => {
      wrapper = _mountFocusCombobox();
      await _focusInput(wrapper);
      const closeButton = await vi.waitFor(() => {
        const button = document.querySelector('[data-qa="dt-sr-only-close-button"]');
        expect(button).not.toBeNull();
        return button;
      });
      closeButton.focus();
      await flushPromises();
      expect(_isExpanded(wrapper)).toBe(true);
    });

    it('shows only the focused combobox list when focus moves to the next combobox', async () => {
      wrapper = _mountFocusCombobox();
      const nextCombobox = _mountFocusCombobox();
      otherWrappers.push(nextCombobox);
      await _focusInput(wrapper);
      await _focusInput(nextCombobox);
      expect([_isExpanded(wrapper), _isExpanded(nextCombobox)]).toEqual([false, true]);
    });

    it('leaves a list controlled by showList open', async () => {
      wrapper = _mountFocusCombobox({ showList: false });
      await wrapper.setProps({ showList: true });
      await vi.waitFor(() => expect(_isExpanded(wrapper)).toBe(true));
      outsideButton.focus();
      await flushPromises();
      expect(_isExpanded(wrapper)).toBe(true);
    });

    describe('When the popover footer has actions', () => {
      let nextField;

      const _footerAction = (qa) => document.querySelector(`[data-qa="${qa}"]`);

      const _pressTab = async (element, shiftKey = false) => {
        const event = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', shiftKey, bubbles: true, cancelable: true });
        element.dispatchEvent(event);
        await flushPromises();
        return event;
      };

      beforeEach(async () => {
        wrapper = _mountFocusCombobox({}, {
          footer: () => [
            h('button', { 'data-qa': 'footer-first' }, 'Add new'),
            h('button', { 'data-qa': 'footer-last' }, 'Manage'),
          ],
        });
        nextField = document.createElement('input');
        nextField.dataset.qa = 'next-field';
        document.body.appendChild(nextField);
        await _focusInput(wrapper);
        await vi.waitFor(() => expect(_footerAction('footer-first')).not.toBeNull());
      });

      afterEach(() => {
        nextField.remove();
      });

      it('moves focus from the input to the first footer action on Tab', async () => {
        await _pressTab(wrapper.get(INPUT_SELECTOR).element);
        expect(document.activeElement).toBe(_footerAction('footer-first'));
      });

      it('keeps the list open while a footer action has focus', async () => {
        await _pressTab(wrapper.get(INPUT_SELECTOR).element);
        expect(_isExpanded(wrapper)).toBe(true);
      });

      it('moves focus from the first footer action back to the input on Shift+Tab', async () => {
        _footerAction('footer-first').focus();
        await _pressTab(_footerAction('footer-first'), true);
        expect(document.activeElement).toBe(wrapper.get(INPUT_SELECTOR).element);
      });

      it('moves focus from the last footer action to the next field on Tab', async () => {
        _footerAction('footer-last').focus();
        await _pressTab(_footerAction('footer-last'));
        expect(document.activeElement).toBe(nextField);
      });

      it('closes the list when Tab leaves the last footer action', async () => {
        _footerAction('footer-last').focus();
        await _pressTab(_footerAction('footer-last'));
        expect(_isExpanded(wrapper)).toBe(false);
      });

      it('closes the list and lets the browser move focus when nothing follows the input', async () => {
        nextField.remove();
        outsideButton.remove();
        _footerAction('footer-last').focus();
        const event = await _pressTab(_footerAction('footer-last'));
        expect([event.defaultPrevented, _isExpanded(wrapper)]).toEqual([false, false]);
      });
    });

    it('lets the browser handle Tab from the input when the popover has no actions', async () => {
      wrapper = _mountFocusCombobox();
      await _focusInput(wrapper);
      const event = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true, cancelable: true });
      wrapper.get(INPUT_SELECTOR).element.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    });
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      expect(wrapper.exists()).toBe(true);
    });
    it('should contain a visually hidden close button', async () => {
      await _openComboboxPopover();
      expect(wrapper
        .findComponent(DtPopover)
        .findComponent({ ref: 'content' })
        .find('[data-qa="dt-sr-only-close-button"]')
        .exists()).toBe(true);
    });

    describe('When a input is provided', () => {
      // Test Setup
      beforeEach(async function () {
        slots = { input: '<template #input="{ inputProps }"><dt-input v-bind="inputProps" /></template>' };
        _mountWrapper();
        _setChildWrappers();
      });

      it(
        'should render the input wrapper',
        () => { expect(inputWrapper.exists()).toBe(true); },
      );
      it(
        'should render the input',
        () => { expect(wrapper.findComponent(DtInput).exists()).toBe(true); },
      );
    });

    describe('When label is provided', function () {
      beforeEach(async function () {
        slots = { input: '<template #input="{ inputProps }"><dt-input v-bind="inputProps" /></template>' };
        _mountWrapper();
        _setChildWrappers();
      });

      it('should provide proper label prop to input element', () => {
        expect(wrapper.findComponent({ name: 'dt-input' }).props('label')).toEqual(baseProps.label);
      });
      it('should provide proper size prop to input element', () => {
        expect(wrapper.findComponent({ name: 'dt-input' }).props('size')).toEqual(baseProps.size);
      });
      it('should provide proper description prop to input element', () => {
        expect(wrapper.findComponent({ name: 'dt-input' }).props('description')).toEqual(baseProps.description);
      });
      it('should provide proper aria-label prop to input element', () => {
        expect(wrapper.find('input').attributes('aria-label')).toEqual(baseProps.label);
      });
    });

    describe('When a list is provided', () => {
      // Test Setup
      beforeEach(async function () {
        slots = {
          list: '<ol id="list"></ol>',
        };
        _mountWrapper();
        await _openComboboxPopover();
        _setChildWrappers();
      });

      it(
        'should render the list wrapper',
        () => { expect(listWrapper.exists()).toBe(true); },
      );
      it('should render the list', () => {
        expect(
          wrapper.findComponent(DtPopover).findComponent({ ref: 'content' }).find('#list').exists(),
        ).toBe(true);
      });
    });

    describe('When it is loading', () => {
      // Test Setup
      beforeEach(async function () {
        props = { ...baseProps, loading: true };
        slots = {
          input: '<template #input="{ inputProps }"><dt-input id="input" v-bind="inputProps" /></template>',
          list: `<template #list="{ listProps }">
                  <ol id="list" v-bind="listProps">
                    <li role="option">Item 1</li>
                  </ol>
                </template>`,
        };
        _mountWrapper();
        await _openComboboxPopover();
        _setChildWrappers();
      });

      it('should render the loading skeletons', () => {
        expect(wrapper
          .findComponent(DtPopover)
          .findComponent({ ref: 'content' })
          .find('[data-qa="skeleton-text-body"]')
          .exists()).toBe(true);
      });
    });

    describe('When list is empty', () => {
      // Test Setup
      beforeEach(async function () {
        slots = {
          input: '<template #input="{ inputProps }"><dt-input id="input" v-bind="inputProps" /></template>',
          list: '<template #list="{ listProps }"><ol id="list" v-bind="listProps"></ol></template>',
        };
        _mountWrapper();
        await wrapper.setProps({ showList: true, emptyList: true, emptyStateMessage: 'empty' });
        await wrapper.vm.$nextTick();
        await _openComboboxPopover();
        _setChildWrappers();
      });

      it('should render the empty list component', () => {
        expect(wrapper
          .findComponent(DtPopover)
          .findComponent({ ref: 'content' })
          .find('[data-qa="dt-combobox-empty-list"]')
          .exists()).toBe(true);
      });
    });
  });

  describe('Accessibility Tests', () => {
    // Test Setup
    beforeEach(async function () {
      slots = {
        input: '<template #input="{ inputProps }"><dt-input id="input" v-bind="inputProps" /></template>',
        list: `<template #list="{ listProps }">
                <ol id="list" v-bind="listProps">
                  <li role="option">Item 1</li>
                </ol>
               </template>`,
      };
      _mountWrapper();
      _setChildWrappers();
    });

    describe('When list is not expanded', () => {
      it('aria-expanded should be "false"', () => {
        expect(wrapper.find('#input').attributes('aria-expanded') === 'false').toBe(true);
      });
    });

    describe('When list is expanded', () => {
      beforeEach(async () => {
        await _openComboboxPopover();
      });

      it('aria-expanded should be "true"', () => {
        expect(wrapper.find('#input').attributes('aria-expanded') === 'true').toBe(true);
      });

      describe('When list is loading', () => {
        beforeEach(async () => {
          await wrapper.setProps({ loading: true });
        });

        it('aria-busy should be "true"', () => {
          expect(wrapper
            .findComponent(DtPopover)
            .findComponent({ ref: 'content' })
            .find('ol').attributes('aria-busy') === 'true').toBe(true);
        });
      });
    });
  });

  describe('Interactivity Tests', () => {
    // Test Setup
    beforeEach(async function () {
      slots = {
        input: '<template #input="{ inputProps }"><dt-input id="input" v-bind="inputProps" /></template>',
        list: `<template #list="{ listProps }">
                <ol id="list" v-bind="listProps">
                  <li role="option">Item 1</li>
                </ol>
               </template>`,
      };
      _mountWrapper();
      _setChildWrappers();
    });

    describe('When the list is loading', () => {
      beforeEach(async () => {
        props = { ...baseProps, loading: true };
        _mountWrapper();
        await _openComboboxPopover();
        _setChildWrappers();
      });

      describe('When "Esc" key is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.esc');
        });

        it('should call listener', () => { expect(escapeStub).toHaveBeenCalled(); });
        it(
          'should emit escape event',
          () => { expect(wrapper.emitted().escape.length).toBe(1); },
        );
      });

      describe('When "Enter" key is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.enter');
        });

        it(
          'should not call listener',
          () => { expect(selectStub).not.toHaveBeenCalled(); },
        );
        it(
          'should not emit select event',
          () => { expect(wrapper.emitted().select).toBeUndefined(); },
        );
      });

      describe('When down arrow button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.down');
        });

        it(
          'should not call listener',
          () => { expect(highlightStub).not.toHaveBeenCalled(); },
        );
        it(
          'should not emit highlight event',
          () => { expect(wrapper.emitted().highlight).toBeUndefined(); },
        );
      });

      describe('When up arrow button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.up');
        });

        it(
          'should not call listener',
          () => { expect(highlightStub).not.toHaveBeenCalled(); },
        );
        it(
          'should not emit highlight event',
          () => { expect(wrapper.emitted().highlight).toBeUndefined(); },
        );
      });

      describe('When home button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.home');
        });

        it(
          'should not call listener',
          () => { expect(highlightStub).not.toHaveBeenCalled(); },
        );
        it(
          'should not emit highlight event',
          () => { expect(wrapper.emitted().highlight).toBeUndefined(); },
        );
      });

      describe('When end button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.end');
        });

        it(
          'should not call listener',
          () => { expect(highlightStub).not.toHaveBeenCalled(); },
        );
        it(
          'should not emit highlight event',
          () => { expect(wrapper.emitted().highlight).toBeUndefined(); },
        );
      });
    });

    describe('When the list is empty', function () {
      beforeEach(async function () {
        slots = {
          input: '<template #input="{ inputProps }"><dt-input id="input" v-bind="inputProps" /></template>',
          list: '<template #list="{ listProps }"><ol id="list" v-bind="listProps" /></template>',
        };
        _mountWrapper();
        await wrapper.setProps({ showList: true, emptyList: true, emptyStateMessage: 'empty' });
        await _openComboboxPopover();
        _setChildWrappers();
      });

      describe('When "Esc" key is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.esc');
        });

        it('should call listener', () => { expect(escapeStub).toHaveBeenCalled(); });
        it(
          'should emit escape event',
          () => { expect(wrapper.emitted().escape.length).toBe(1); },
        );
      });

      describe('When "Enter" key is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.enter');
        });

        it(
          'should not call listener',
          () => { expect(selectStub).not.toHaveBeenCalled(); },
        );
        it(
          'should not emit select event',
          () => { expect(wrapper.emitted().select).toBeUndefined(); },
        );
      });

      describe('When down arrow button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.down');
        });

        it(
          'should call listener',
          () => { expect(highlightStub).toHaveBeenCalled(); },
        );
        it(
          'should emit highlight event',
          () => { expect(wrapper.emitted().highlight.length).toBe(3); },
        );
      });

      describe('When up arrow button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.up');
        });

        it(
          'should call listener',
          () => { expect(highlightStub).toHaveBeenCalled(); },
        );
        it(
          'should emit highlight event',
          () => { expect(wrapper.emitted().highlight.length).toBe(3); },
        );
      });

      describe('When home button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.home');
        });

        it(
          'should call listener',
          () => { expect(highlightStub).toHaveBeenCalled(); },
        );
        it(
          'should emit highlight event',
          () => { expect(wrapper.emitted().highlight.length).toBe(3); },
        );
      });

      describe('When end button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.end');
        });

        it(
          'should call listener',
          () => { expect(highlightStub).toHaveBeenCalled(); },
        );
        it(
          'should emit highlight event',
          () => { expect(wrapper.emitted().highlight.length).toBe(3); },
        );
      });
    });

    describe('When the list is shown', () => {
      beforeEach(async () => {
        await _openComboboxPopover();
      });

      it('should call listener', () => { expect(openedStub).toHaveBeenCalled(); });
      it(
        'should emit open event',
        () => { expect(wrapper.emitted().opened.length).toBe(1); },
      );
    });

    describe('When the list is closed', () => {
      beforeEach(async () => {
        await _openComboboxPopover();
        await wrapper.setProps({ showList: false });
      });

      it('should call listener', () => { expect(openedStub).toHaveBeenCalled(); });
      it(
        'should emit open event',
        () => { expect(wrapper.emitted().opened.length).toBe(2); },
      );
    });

    describe('When "Enter" key is pressed but the combobox is not open', () => {
      beforeEach(async () => {
        await wrapper.trigger('keydown.enter');
      });

      it(
        'should not call listener',
        () => { expect(selectStub).not.toHaveBeenCalled(); },
      );
      it(
        'should not emit select event',
        () => { expect(wrapper.emitted().select).toBeUndefined(); },
      );
    });

    describe('When "Enter" key is pressed and the first item is highlighted', () => {
      beforeEach(async () => {
        await _openComboboxPopover();
        await wrapper.trigger('keydown.enter');
      });

      it('should call listener', () => { expect(selectStub).toHaveBeenCalled(); });
      it(
        'should emit select event',
        () => { expect(wrapper.emitted().select.length).toBe(1); },
      );
    });

    describe('When "Esc" key is pressed', () => {
      beforeEach(async () => {
        await _openComboboxPopover();
        await wrapper.trigger('keydown.esc');
      });

      it('should call listener', () => { expect(escapeStub).toHaveBeenCalled(); });
      it(
        'should emit escape event',
        () => { expect(wrapper.emitted().escape.length).toBe(1); },
      );
    });

    describe('When visually hidden close button is clicked', () => {
      beforeEach(async () => {
        await _openComboboxPopover();
        await wrapper
          .findComponent(DtPopover)
          .findComponent({ ref: 'content' })
          .find('[data-qa="dt-sr-only-close-button"]')
          .trigger('click');
      });

      it('should call listener', () => { expect(openedStub).toHaveBeenCalled(); });
      it('should emit open event', () => { expect(wrapper.emitted().opened.length).toBe(2); },
      );
    });
  });

  describe('When dialogClass is provided', () => {
    // Popover teleports to body, so query body directly via data-qa
    // (same pattern as tooltip/split_button/hovercard tests).
    let dialog;

    beforeEach(async () => {
      props = { ...baseProps, dialogClass: 'custom-dialog-class' };
      wrapper?.unmount();
      _mountWrapper();
      await _openComboboxPopover();
      dialog = document.body.querySelector('[data-qa="dt-popover"]');
    });

    it('should render the popover dialog element', () => {
      expect(dialog).not.toBeNull();
    });

    it('should apply the class to the popover dialog element', () => {
      expect(dialog.classList.contains('custom-dialog-class')).toBe(true);
    });
  });
});
