import { DOMWrapper, flushPromises, mount } from '@vue/test-utils';
import { h, nextTick, ref, Teleport } from 'vue';
import { DtListItem } from '@/components/ListItem';
import { DtListItemGroup } from '@/components/ListItemGroup';
import DtCombobox from './Combobox.vue';
import DtInput from '@/components/Input/Input.vue';

const MOCK_SELECT_STUB = vi.fn();
const MOCK_ESCAPE_STUB = vi.fn();
const MOCK_HIGHLIGHT_STUB = vi.fn();
const MOCK_OPENED_STUB = vi.fn();

const baseProps = {
  label: 'Label Text',
  showLabel: true,
  size: 'md',
  description: '',
  listId: 'list',
  showList: true,
  loading: false,
};
const baseAttrs = {
  onSelect: MOCK_SELECT_STUB,
  onEscape: MOCK_ESCAPE_STUB,
  onHighlight: MOCK_HIGHLIGHT_STUB,
  onOpened: MOCK_OPENED_STUB,
};
const baseSlots = {};

let mockProps = {};
let mockSlots = {};
let mockAttrs = {};

describe('DtCombobox Tests', () => {
  let wrapper;
  let inputWrapper;
  let input;
  let listWrapper;
  let skeletons;
  let comboboxEmptyList;

  const updateWrapper = () => {
    wrapper = mount(DtCombobox, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...baseAttrs, ...mockAttrs },
      slots: { ...baseSlots, ...mockSlots },
      global: {
        components: {
          DtInput,
        },
      },
    });

    inputWrapper = wrapper.find('[data-qa="dt-combobox-input-wrapper"]');
    input = wrapper.findComponent({ name: 'dt-input' });
    listWrapper = wrapper.find('[data-qa="dt-combobox-list-wrapper"]');
    skeletons = wrapper.find('[data-qa="skeleton-text-body"]');
    comboboxEmptyList = wrapper.find('[data-qa="dt-combobox-empty-list"]');
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockAttrs = {};
    mockProps = {};
    mockSlots = {};
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('clears the highlighted option when hovering a group heading before Enter', async () => {
    mockSlots = {
      input: ({ inputProps }) => h(DtInput, inputProps),
      list: ({ listProps }) => h('ul', listProps, [
        h('li', { role: 'presentation' }, h(DtListItemGroup, { id: 'team', heading: 'Teams' }, () => [
          h(DtListItem, { id: 'sales', role: 'option', navigationType: 'arrow-keys' }, () => 'Sales'),
        ])),
      ]),
    };
    updateWrapper();
    await wrapper.get('#sales').trigger('mousemove');
    expect(wrapper.get('input').attributes('aria-activedescendant')).toBe('sales');
    await wrapper.get('#team-heading').trigger('mousemove');
    await wrapper.get('input').trigger('keydown', { key: 'Enter', code: 'Enter' });
    expect(wrapper.emitted('select')).toBeUndefined();
    expect(wrapper.get('input').attributes('aria-activedescendant')).toBeUndefined();
    expect(wrapper.emitted('highlight').at(-1)).toEqual([-1]);
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      expect(wrapper.exists()).toBe(true);
    });

    describe('When a input is provided', () => {
      beforeEach(() => {
        mockSlots = { input: '<template #input="params"><dt-input v-bind="params.inputProps" /></template>' };

        updateWrapper();
      });

      it('should render the input wrapper', () => {
        expect(inputWrapper.exists()).toBe(true);
      });

      it('should render the input', () => {
        expect(input.exists()).toBe(true);
      });
    });

    describe('When label is provided', () => {
      beforeEach(() => {
        mockSlots = { input: '<template #input="params"><dt-input v-bind="params.inputProps" /></template>' };

        updateWrapper();
      });

      it('should provide proper label prop to input element', () => {
        expect(input.props('label')).toEqual(baseProps.label);
      });

      it('should provide proper size prop to input element', () => {
        expect(input.props('size')).toEqual(baseProps.size);
      });

      it('should provide proper description prop to input element', () => {
        expect(input.props('description')).toEqual(baseProps.description);
      });

      describe('If label visible prop is false', () => {
        it('should still set aria-label even if label visible is false', async () => {
          await wrapper.setProps({ showLabel: false });

          expect(input.find('input').attributes('aria-label')).toEqual(baseProps.label);
        });
      });
    });

    describe('When a list is provided', () => {
      beforeEach(() => {
        mockSlots = { list: '<ol id="list"></ol>' };

        updateWrapper();
      });

      it('should render the list wrapper', () => {
        expect(listWrapper.exists()).toBe(true);
      });

      it('should render the list', () => {
        expect(wrapper.find('#list').exists()).toBe(true);
      });
    });

    describe('When the list is empty', () => {
      beforeEach(() => {
        mockSlots = { list: '<ol id="list"></ol>' };
        mockProps = {
          showList: true,
          emptyList: true,
          emptyStateMessage: 'empty',
          emptyStateClass: 'class',
        };

        updateWrapper();
      });

      it('should render the empty list', () => {
        expect(comboboxEmptyList.exists()).toBe(true);
      });

      it('should apply the class to the empty list element', () => {
        expect(comboboxEmptyList.find('.d-combobox__empty-list-item').classes().includes('class')).toBe(true);
      });
    });

    describe('When it is loading', () => {
      it('should render the loading skeletons', () => {
        mockSlots = { list: '<ol id="list"><li role="option">item1</li><li role="option">item2</li></ol>' };
        mockProps = { loading: true };

        updateWrapper();

        expect(skeletons.exists()).toBe(true);
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('When a input is provided', () => {
      beforeEach(() => {
        mockSlots = { input: '<template #input="params"><dt-input v-bind="params.inputProps" /></template>' };

        updateWrapper();
      });

      describe('When list is not expanded', () => {
        it('aria-expanded should be "false"', async () => {
          await wrapper.setProps({ showList: false });

          expect(input.find('input').attributes('aria-expanded') === 'false').toBe(true);
        });
      });

      describe('When list is expanded', () => {
        it('aria-expanded should be "true"', () => {
          mockProps = { showList: true };

          updateWrapper();

          expect(input.find('input').attributes('aria-expanded') === 'true').toBe(true);
        });

        describe('When list is loading', () => {
          it('aria-busy should be "true"', async () => {
            await wrapper.setProps({ loading: true });

            listWrapper = wrapper.find('[data-qa="dt-combobox-list-wrapper"]');

            expect(listWrapper.find('ol').attributes('aria-busy') === 'true').toBe(true);
          });
        });
      });
    });
  });

  describe('Interactivity Tests', () => {
    beforeEach(() => {
      mockSlots = { list: '<ol id="list"><li role="option">item1</li><li role="option">item2</li></ol>' };

      updateWrapper();
    });

    describe('When the list is empty', () => {
      beforeEach(() => {
        mockSlots = { list: '<ol id="list"></ol>' };

        updateWrapper();
      });

      describe('When "Esc" key is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.esc');
        });

        it('should call listener', () => {
          expect(MOCK_ESCAPE_STUB).toHaveBeenCalled();
        });

        it('should emit escape event', () => {
          expect(wrapper.emitted().escape.length).toBe(1);
        });
      });

      describe('When "Enter" key is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.enter');
        });

        it('should not call listener', () => {
          expect(MOCK_SELECT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit select event', () => {
          expect(wrapper.emitted().select).toBeUndefined();
        });
      });

      describe('When down arrow button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.down');
        });

        it('should not call listener', () => {
          expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit highlight event', () => {
          expect(wrapper.emitted().highlight).toBeUndefined();
        });
      });

      describe('When up arrow button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.up');
        });

        it('should not call listener', () => {
          expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit highlight event', () => {
          expect(wrapper.emitted().highlight).toBeUndefined();
        });
      });

      describe('When home button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.home');
        });

        it('should not call listener', () => {
          expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit highlight event', () => {
          expect(wrapper.emitted().highlight).toBeUndefined();
        });
      });

      describe('When end button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.end');
        });

        it('should not call listener', () => {
          expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit highlight event', () => {
          expect(wrapper.emitted().highlight).toBeUndefined();
        });
      });
    });

    describe('When the list is loading', () => {
      beforeEach(async () => {
        mockProps = { loading: true };

        updateWrapper();
      });

      describe('When "Esc" key is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.esc');
        });

        it('should call listener', () => {
          expect(MOCK_ESCAPE_STUB).toHaveBeenCalled();
        });

        it('should emit escape event', () => {
          expect(wrapper.emitted().escape.length).toBe(1);
        });
      });

      describe('When "Enter" key is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.enter');
        });

        it('should not call listener', () => {
          expect(MOCK_SELECT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit select event', () => {
          expect(wrapper.emitted().select).toBeUndefined();
        });
      });

      describe('When down arrow button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.down');
        });

        it('should not call listener', () => {
          expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit highlight event', () => {
          expect(wrapper.emitted().highlight).toBeUndefined();
        });
      });

      describe('When up arrow button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.up');
        });

        it('should not call listener', () => {
          expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit highlight event', () => {
          expect(wrapper.emitted().highlight).toBeUndefined();
        });
      });

      describe('When home button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.home');
        });

        it('should not call listener', () => {
          expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit highlight event', () => {
          expect(wrapper.emitted().highlight).toBeUndefined();
        });
      });

      describe('When end button is pressed', () => {
        beforeEach(async () => {
          await wrapper.trigger('keydown.end');
        });

        it('should not call listener', () => {
          expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalledTimes(0);
        });

        it('should not emit highlight event', () => {
          expect(wrapper.emitted().highlight).toBeUndefined();
        });
      });
    });

    describe('When the list is shown', () => {
      beforeEach(async () => {
        await wrapper.setProps({ showList: false });
        await wrapper.setProps({ showList: true });
      });

      it('should call listener', () => {
        expect(MOCK_OPENED_STUB).toHaveBeenCalled();
      });

      it('should emit open event', () => {
        expect(wrapper.emitted().opened.length).toBe(2);
      });
    });

    describe('When the list is closed', () => {
      beforeEach(async () => {
        await wrapper.setProps({ showList: false });
      });

      it('should call listener', () => {
        expect(MOCK_OPENED_STUB).toHaveBeenCalled();
      });

      it('should emit open event', () => {
        expect(wrapper.emitted().opened.length).toBe(1);
      });
    });

    describe('When "Enter" key is pressed but no item is highlighted', () => {
      beforeEach(async () => {
        await wrapper.setData({ highlightIndex: -1 });
        await wrapper.trigger('keydown.enter');
      });

      it('should not call listener', () => {
        expect(MOCK_SELECT_STUB).toHaveBeenCalledTimes(0);
      });

      it('should not emit select event', () => {
        expect(wrapper.emitted().select).toBeUndefined();
      });
    });

    describe('When "Enter" key is pressed and item is highlighted', () => {
      beforeEach(async () => {
        await wrapper.setData({ highlightIndex: 1 });
        await wrapper.trigger('keydown.enter');
      });

      it('should call listener', () => {
        expect(MOCK_SELECT_STUB).toHaveBeenCalled();
      });

      it('should emit select event', () => {
        expect(wrapper.emitted().select.length).toBe(1);
      });
    });

    describe('When "Enter" key is pressed with another key and item is highlighted', () => {
      beforeEach(async () => {
        await wrapper.setData({ highlightIndex: 1 });
        await wrapper.trigger('keydown.shift.enter');
      });

      it('should not call listener', () => {
        expect(MOCK_SELECT_STUB).toHaveBeenCalledTimes(0);
      });

      it('should not emit select event', () => {
        expect(wrapper.emitted().select).toBeUndefined();
      });
    });

    describe('When "Esc" key is pressed', () => {
      beforeEach(async () => {
        await wrapper.trigger('keydown.esc');
      });

      it('should call listener', () => {
        expect(MOCK_ESCAPE_STUB).toHaveBeenCalled();
      });

      it('should emit escape event', () => {
        expect(wrapper.emitted().escape.length).toBe(1);
      });
    });

    describe('When the highlightIndex changes', () => {
      beforeEach(async () => {
        wrapper.vm.setHighlightIndex(1);
        await wrapper.vm.$nextTick();
      });

      it('should call listener', () => {
        expect(MOCK_HIGHLIGHT_STUB).toHaveBeenCalled();
      });

      it('should emit highlight event', () => {
        expect(wrapper.emitted().highlight.length).toBe(1);
      });
    });

    describe('When mouseleave is detected on the list wrapper', () => {
      beforeEach(async () => {
        await listWrapper.trigger('mouseleave');
      });

      it('should reset the highlightIndex', () => {
        expect(wrapper.vm.highlightIndex).toBe(-1);
      });
    });

    describe('When focusout is detected on the list wrapper', () => {
      it('should reset the highlightIndex', async () => {
        await listWrapper.trigger('focusout');

        expect(wrapper.vm.highlightIndex).toBe(-1);
      });
    });

    // When the list is rendered outside (e.g. in a popover), the list element is
    // unreachable until the popover's enter transition completes (DLT-3520).
    describe('When the list is rendered outside and its element is not reachable', () => {
      let consoleErrorSpy;

      beforeEach(() => {
        mockProps = { listRenderedOutside: true };
        mockSlots = { list: '<div data-qa="popover-stub"></div>' };

        updateWrapper();

        consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      });

      describe('When mouseleave is detected on the list wrapper', () => {
        it('should not log an error', async () => {
          await listWrapper.trigger('mouseleave');

          expect(consoleErrorSpy).not.toHaveBeenCalled();
        });
      });

      describe('When loading changes', () => {
        it('should not log an error', async () => {
          await wrapper.setProps({ loading: true });
          await wrapper.setProps({ loading: false });
          await wrapper.vm.$nextTick();
          await wrapper.vm.$nextTick();

          expect(consoleErrorSpy).not.toHaveBeenCalled();
        });
      });
    });
  });

  describe('Escape inside a container that also handles Escape', () => {
    let container;
    let containerKeydown;

    const LIST_SLOT = '<ol id="list"><li role="option">item1</li></ol>';

    const mountInContainer = (showList, list = LIST_SLOT) => {
      container = document.createElement('div');
      containerKeydown = vi.fn();
      container.addEventListener('keydown', containerKeydown);
      document.body.appendChild(container);
      wrapper = mount(DtCombobox, {
        props: { ...baseProps, showList },
        attrs: baseAttrs,
        slots: { list },
        attachTo: container,
      });
    };

    const pressEscape = () => {
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      wrapper.element.dispatchEvent(event);
      return event;
    };

    afterEach(() => {
      wrapper.unmount();
      container.remove();
    });

    describe('When the list is closed', () => {
      it('lets the key reach the container, so a surrounding modal can close', () => {
        mountInContainer(false);

        const event = pressEscape();

        expect(containerKeydown).toHaveBeenCalledTimes(1);
        expect(event.defaultPrevented).toBe(false);
        expect(wrapper.emitted().escape).toBeUndefined();
      });
    });

    describe('When the list is open', () => {
      it('consumes the key to close the list, so a surrounding modal stays open', () => {
        mountInContainer(true);

        const event = pressEscape();

        expect(containerKeydown).not.toHaveBeenCalled();
        // The browser default stays, so a type="search" input still clears.
        expect(event.defaultPrevented).toBe(false);
        expect(wrapper.emitted().escape.length).toBe(1);
      });
    });

    describe('When the list is open but not rendered yet', () => {
      it('still consumes the key, so a surrounding modal stays open', () => {
        mountInContainer(true, '<ol></ol>');

        const event = pressEscape();

        expect(containerKeydown).not.toHaveBeenCalled();
        // The browser default stays, so a type="search" input still clears.
        expect(event.defaultPrevented).toBe(false);
      });
    });
  });

  // Regression guard: the combobox handles this key, so a row in here must not act on it as well.
  describe('keypad Enter on a row inside an inline combobox', () => {
    let combobox;
    let rowClicks;
    const mountRows = async (props) => {
      rowClicks = [];
      const row = id => h(DtListItem, {
        id, role: 'option', navigationType: 'arrow-keys', onClick: () => rowClicks.push(id),
      }, () => [h('span', { tabindex: 0 }, id)]);
      combobox = mount(DtCombobox, {
        attachTo: document.body,
        props: { showList: true, label: 'Choose', ...props },
        slots: { input: '<input />', list: ({ listProps }) => h('ol', listProps, [row('a'), row('b')]) },
      });
      await flushPromises();
      await combobox.find('#b').trigger('mousemove');
    };

    afterEach(() => combobox.unmount());

    // Its Vue parent is outside the combobox, but the key still bubbles to the combobox's handler.
    it.each([
      [true, ['t']],
      [false, []],
    ])('with clickOnSelect %s, leaves a row teleported into the list to the combobox', async (clickOnSelect, clicks) => {
      rowClicks = [];
      const teleport = ref(false);
      const row = id => h(DtListItem, {
        id, role: 'option', navigationType: 'arrow-keys', onClick: () => rowClicks.push(id),
      }, () => id);
      const onSelect = vi.fn();
      combobox = mount({
        render: () => [
          h(DtCombobox, { showList: true, label: 'Choose', listId: 'teleport-list', clickOnSelect, onSelect }, {
            input: () => h('input'),
            list: ({ listProps }) => h('ol', listProps, [row('a')]),
          }),
          teleport.value ? h(Teleport, { to: '#teleport-list' }, [row('t')]) : null,
        ],
      }, { attachTo: document.body });
      await flushPromises();
      teleport.value = true;
      await nextTick();
      const target = document.getElementById('t');
      target.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      target.focus();
      expect(document.activeElement).toBe(target);
      // Not dispatchEvent: Vue skips the combobox's listener when the event lands in the millisecond it was attached.
      await new DOMWrapper(target).trigger('keydown', { key: 'Enter', code: 'NumpadEnter' });
      expect(rowClicks).toEqual(clicks);
      expect(onSelect.mock.calls).toEqual([[1]]);
    });

    it.each([
      [true, '#b', ['b']],
      [true, '#b span', ['b']],
      [true, '#a', ['b']],
      [false, '#b', []],
      [false, '#a', []],
    ])('with clickOnSelect %s, from %s, selects the highlighted row', async (clickOnSelect, selector, clicks) => {
      await mountRows({ clickOnSelect });
      const target = combobox.find(selector);
      target.element.focus();
      expect(document.activeElement).toBe(target.element);
      await target.trigger('keydown', { key: 'Enter', code: 'NumpadEnter' });
      expect(rowClicks).toEqual(clicks);
      expect(combobox.emitted('select')).toEqual([[1]]);
    });
  });
});
