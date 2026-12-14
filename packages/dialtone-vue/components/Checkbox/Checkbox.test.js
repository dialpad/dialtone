import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import DtCheckbox from './Checkbox.vue';
import { DtText } from '@/components/Text';
import { getUniqueString } from '@/common/utils';
import { VALIDATION_MESSAGE_TYPES } from '@/common/constants';
import { CHECKBOX_INPUT_VALIDATION_CLASSES } from '@/components/Checkbox/CheckboxConstants.js';

const MOCK_SLOT_LABEL = 'My Slotted Label';
const MOCK_SLOT_DESCRIPTION = 'My Slotted Description';
const MOCK_INPUT_LISTENER_SPY = vi.fn();
const MOCK_GROUP_NAME = 'checkboxGroup';

let MOCK_ELEMENT = null;
const MOCK_ROOT_CLASS = 'custom-class';
const MOCK_CUSTOM_CLASS = 'my-custom-class';
const MOCK_PROP_NAME = 'some';
const MOCK_PROP_VALUE = 'prop';
const MOCK_CHILD_PROPS = {};

const baseProps = {
  label: 'My Checkbox Label',
  value: 'Value',
};
const baseAttrs = {};
const baseSlots = {};
const baseProvide = {};

let mockProps = {};
let mockAttrs = {};
let mockSlots = {};
let mockProvide = {};

describe('DtCheckbox Tests', () => {
  let wrapper;
  let checkbox;
  let input;
  let label;
  let description;
  let descriptionMessagesContainer;

  const updateWrapper = () => {
    wrapper = mount(DtCheckbox, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...baseAttrs, ...mockAttrs },
      slots: { ...baseSlots, ...mockSlots },
      global: {
        provide: { ...baseProvide, ...mockProvide },
      },
    });

    checkbox = wrapper.findComponent(DtCheckbox);
    input = wrapper.find('input');
    label = wrapper.find('[data-qa="checkbox-label"]');
    description = wrapper.find('[data-qa="checkbox-description"]');
    descriptionMessagesContainer = wrapper.find('[data-qa="checkbox-description-messages"]');
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockAttrs = {};
    mockSlots = {};
    mockProvide = {};
  });

  describe('Presentation Tests', () => {
    it('Should render the component', () => {
      expect(wrapper).toBeDefined();
      expect(checkbox).toBeDefined();
    });

    it('should have checkbox group class', () => {
      expect(wrapper.find('.d-checkbox-group').exists()).toBe(true);
    });

    describe('Checkbox Input Tests', () => {
      it('should exist', () => {
        expect(input.exists()).toBe(true);
      });

      it('should have type checkbox', () => {
        expect(input.attributes('type')).toBe('checkbox');
      });

      it('should not be checked', () => {
        expect(input.element.checked).toBe(false);
      });
    });

    describe('Checkbox Label Tests', () => {
      it('should exist', () => {
        expect(label.exists()).toBe(true);
      });

      it('should match provided label prop', () => {
        expect(label.text()).toBe(baseProps.label);
      });

      it('should render label as DtText with tone="primary"', () => {
        const dtText = wrapper.findComponent(DtText);

        expect(dtText.exists()).toBe(true);
        expect(dtText.props('tone')).toBe('primary');
      });

      it('should render label DtText with default size 300', () => {
        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('size')).toBe(300);
      });
    });

    describe('When labelStrength is provided', () => {
      it('should override the default label strength', () => {
        mockProps = { labelStrength: 'bold' };

        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('strength')).toBe('bold');
      });

      it('should default to normal strength when not provided', () => {
        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('strength')).toBe('normal');
      });
    });

    describe('When labelSize is provided', () => {
      it('should override the default label size', () => {
        mockProps = { labelSize: 'lg' };

        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('size')).toBe('lg');
      });
    });

    describe('When showLabel is false', () => {
      beforeEach(() => {
        mockProps = { showLabel: false };

        updateWrapper();
      });

      it('should not render a label', () => {
        label = wrapper.find('[data-qa="checkbox-label"]');

        expect(label.exists()).toBe(false);
      });

      it('should set aria-label on the input', () => {
        expect(input.attributes('aria-label')).toBe(baseProps.label);
      });
    });

    describe('When showLabel is true', () => {
      it('should not set aria-label on the input', () => {
        expect(input.attributes('aria-label')).toBeUndefined();
      });
    });

    describe('When a label prop is provided', () => {
      it('should exist', () => {
        mockProps = { label: 'My Label' };

        updateWrapper();

        expect(label.exists()).toBe(true);
      });
    });

    describe('When a description prop is provided', () => {
      it('should exist', () => {
        mockProps = { description: 'Description' };

        updateWrapper();

        expect(description.exists()).toBe(true);
      });
    });

    describe('When neither a label prop/slot nor a description prop/slot is provided', () => {
      beforeEach(() => {
        mockProps = { label: undefined };

        updateWrapper();
      });

      it('should remove the description wrapper if no description is provided', () => {
        expect(description.exists()).toBe(false);
      });

      it('should remove the label wrapper if no label is provided', () => {
        expect(label.exists()).toBe(false);
      });

      it('should keep the checkbox description/messages container in the DOM', () => {
        expect(descriptionMessagesContainer.exists()).toBe(true);
      });

      it('should keep the input checkbox', () => {
        expect(input.exists()).toBe(true);
      });
    });

    describe('When a validation state is provided', () => {
      it('applies validation classes for positive state', () => {
        mockProps = { description: 'Description', validationState: VALIDATION_MESSAGE_TYPES.POSITIVE };

        updateWrapper();

        expect(wrapper.find(`.${CHECKBOX_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.POSITIVE]}`).exists())
          .toBe(true);
      });

      it('applies validation classes for warning state', () => {
        mockProps = { description: 'Description', validationState: VALIDATION_MESSAGE_TYPES.WARNING };

        updateWrapper();

        expect(wrapper.find(`.${CHECKBOX_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.WARNING]}`).exists())
          .toBe(true);
      });

      it('applies validation classes for critical state', () => {
        mockProps = { description: 'Description', validationState: VALIDATION_MESSAGE_TYPES.CRITICAL };

        updateWrapper();

        expect(wrapper.find(`.${CHECKBOX_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.CRITICAL]}`).exists())
          .toBe(true);
      });
    });

    describe('When checked', () => {
      it('should be checked', () => {
        mockProps = { modelValue: true };

        updateWrapper();

        expect(input.element.checked).toBe(true);
      });
    });

    describe('When disabled', () => {
      beforeEach(() => {
        mockProps = { disabled: true };

        updateWrapper();
      });

      it('should disable input', () => {
        expect(input.element.disabled).toBe(true);
      });

      it('should have disabled class', () => {
        expect(wrapper.find('.d-checkbox-group--disabled').exists()).toBe(true);
      });

      it('should render label DtText with tone="disabled"', () => {
        const dtText = wrapper.findComponent(DtText);

        expect(dtText.exists()).toBe(true);
        expect(dtText.props('tone')).toBe('disabled');
      });
    });

    describe('When slot(s) are provided', () => {
      describe('When a slotted label is provided', () => {
        it('should have slotted label', () => {
          mockSlots = { default: MOCK_SLOT_LABEL };

          updateWrapper();

          expect(label.text()).toBe(MOCK_SLOT_LABEL);
        });
      });

      describe('When a slotted description is provided', () => {
        it('should have slotted description', () => {
          mockSlots = { description: MOCK_SLOT_DESCRIPTION };

          updateWrapper();

          expect(description.text()).toBe(MOCK_SLOT_DESCRIPTION);
        });
      });

      describe('When slotted label and description are provided', () => {
        beforeEach(() => {
          mockSlots = { default: MOCK_SLOT_LABEL, description: MOCK_SLOT_DESCRIPTION };

          updateWrapper();
        });

        it('should have slotted label', () => {
          expect(label.text()).toBe(MOCK_SLOT_LABEL);
        });

        it('should have slotted description', () => {
          expect(description.text()).toBe(MOCK_SLOT_DESCRIPTION);
        });
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('Custom Event Tests', () => {
      describe('When the checkbox is clicked', () => {
        it('Should emit update:modelValue event', async () => {
          await input.trigger('change');

          expect(wrapper.emitted('update:modelValue')).toBeTruthy();
        });
      });

      describe('When checked', () => {
        describe('When the checkbox is clicked', () => {
          it('Should emit update:modelValue event', async () => {
            mockProps = { modelValue: true };

            updateWrapper();

            await input.trigger('change');

            expect(wrapper.emitted('update:modelValue')).toBeTruthy();
          });
        });
      });

      describe('When disabled', () => {
        describe('When the checkbox is clicked', () => {
          it('Should not emit update:modelValue event', async () => {
            mockProps = { disabled: true };

            updateWrapper();

            await input.trigger('click');

            expect(wrapper.emitted('update:modelValue')).toBeFalsy();
          });
        });
      });
    });

    describe('ARIA validation wiring', () => {
      describe('When a critical validation message is provided', () => {
        beforeEach(() => {
          mockProps = { messages: [{ message: 'Error', type: VALIDATION_MESSAGE_TYPES.CRITICAL }] };

          updateWrapper();
        });

        it('should set aria-invalid on the input', () => {
          expect(input.attributes('aria-invalid')).toBe('true');
        });

        it('should set aria-describedby on the input pointing to the messages container', () => {
          const messagesContainer = wrapper.find('[data-qa="dt-checkbox-validation-messages"]');

          expect(input.attributes('aria-describedby')).toBe(messagesContainer.attributes('id'));
        });
      });

      describe('When no validation messages are provided', () => {
        it('should not set aria-invalid on the input', () => {
          expect(input.attributes('aria-invalid')).toBeUndefined();
        });

        it('should not set aria-describedby on the input', () => {
          expect(input.attributes('aria-describedby')).toBeUndefined();
        });
      });
    });

    describe('ARIA description wiring', () => {
      let description;

      const findDescription = () => wrapper.find('[data-qa="checkbox-description"]');

      describe('When a description and a validation message are provided', () => {
        beforeEach(() => {
          mockProps = {
            description: 'Description',
            messages: [{ message: 'Error', type: VALIDATION_MESSAGE_TYPES.CRITICAL }],
          };

          updateWrapper();
          description = findDescription();
        });

        it('should point aria-describedby at the description, then the messages', () => {
          const messagesContainer = wrapper.find('[data-qa="dt-checkbox-validation-messages"]');

          expect(input.attributes('aria-describedby'))
            .toBe(`${description.attributes('id')} ${messagesContainer.attributes('id')}`);
        });
      });

      describe('When the description child props provide an id', () => {
        beforeEach(() => {
          mockProps = { description: 'Description', descriptionChildProps: { id: 'my-description' } };

          updateWrapper();
        });

        it('should render that id and point aria-describedby at it', () => {
          expect(findDescription().attributes('id')).toBe('my-description');
          expect(input.attributes('aria-describedby')).toBe('my-description');
        });
      });

      // As v-bind does, the description reads descriptionChildProps on each render, including an object the
      // consumer changed in place.
      describe('When the description child props object changes in place', () => {
        it('should pass its current contents to the description on the next render', async () => {
          const descriptionChildProps = { 'data-help': 'before' };
          mockProps = { description: 'Description', descriptionChildProps };
          updateWrapper();

          descriptionChildProps['data-help'] = 'after';
          await wrapper.setProps({ description: 'Changed description' });

          expect(findDescription().attributes('data-help')).toBe('after');
        });
      });

      describe('When aria-describedby is provided as an attribute', () => {
        beforeEach(() => {
          mockProps = { description: 'Description' };
          mockAttrs = { 'aria-describedby': 'my-help' };

          updateWrapper();
        });

        // Unchanged from before descriptions were linked: the consumer's value replaces the component's.
        it('should use the provided value', () => {
          expect(input.attributes('aria-describedby')).toBe('my-help');
        });
      });

      describe.each([
        ['a description is provided', { description: 'Description' }, {}],
        ['the description is slotted', {}, { description: 'Slotted description' }],
        ['the description child props are null', { description: 'Description', descriptionChildProps: null }, {}],
        ['the description child props set no id', { description: 'Description', descriptionChildProps: { id: undefined } }, {}],
        ['the description child props set an empty id', { description: 'Description', descriptionChildProps: { id: '' } }, {}],
        ['the description child props set the id 0', { description: 'Description', descriptionChildProps: { id: 0 } }, {}],
        ['the messages are hidden', {
          description: 'Description',
          messages: [{ message: 'Error', type: VALIDATION_MESSAGE_TYPES.CRITICAL }],
          showMessages: false,
        }, {}],
      ])('When %s', (_, props, slots) => {
        beforeEach(() => {
          mockProps = props;
          mockSlots = slots;

          updateWrapper();
          description = findDescription();
        });

        it('should set aria-describedby on the input pointing to the description', () => {
          expect(description.attributes('id')).toBeTruthy();
          expect(input.attributes('aria-describedby')).toBe(description.attributes('id'));
        });
      });
    });

    describe('When the description slot appears after mount', () => {
      it('should render the description and point aria-describedby at it', async () => {
        const parent = mount({
          components: { DtCheckbox },
          data: () => ({ showDescription: false }),
          template: `
            <dt-checkbox label="Label" value="value">
              <template v-if="showDescription" #description>Added later</template>
            </dt-checkbox>`,
        });

        parent.vm.showDescription = true;
        await nextTick();

        const description = parent.find('[data-qa="checkbox-description"]');
        expect(description.attributes('id')).toBeTruthy();
        expect(parent.find('input').attributes('aria-describedby')).toBe(description.attributes('id'));
      });
    });

    describe('Generated ids', () => {
      // A consumer's later generated ids, and their snapshots, depend on how many ids each mount takes.
      it('should take one id per mount, as before descriptions were linked', () => {
        const nextId = () => Number(getUniqueString(''));
        const before = nextId();

        mockProps = { description: 'Description' };
        updateWrapper();

        // One for the mount, one for this nextId() call.
        expect(nextId()).toBe(before + 2);
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('Custom Event Tests', () => {
      describe('When the checkbox is clicked', () => {
        it('Should emit update:modelValue event', async () => {
          await input.trigger('change');

          expect(wrapper.emitted('update:modelValue')).toBeTruthy();
        });
      });

      describe('When checked', () => {
        describe('When the checkbox is clicked', () => {
          it('Should emit update:modelValue event', async () => {
            mockProps = { modelValue: true };

            updateWrapper();

            await input.trigger('change');

            expect(wrapper.emitted('update:modelValue')).toBeTruthy();
          });
        });
      });

      describe('When disabled', () => {
        describe('When the checkbox is clicked', () => {
          it('Should not emit update:modelValue event', async () => {
            mockProps = { disabled: true };

            updateWrapper();

            await input.trigger('click');

            expect(wrapper.emitted('update:modelValue')).toBeFalsy();
          });
        });
      });
    });

    describe('When indeterminate', () => {
      beforeAll(() => {
        mockProps = { indeterminate: true };

        updateWrapper();
      });

      it('shows indeterminate visual state', () => {
        expect(input.element.indeterminate).toBe(true);
      });

      describe('When clicking on an indeterminate checkbox', () => {
        it('should uncheck', async () => {
          input.element.value = false;

          await input.trigger('change');

          expect(input.element.checked).toBe(false);
        });
      });
    });

    describe('Listener Tests', () => {
      describe('When there is a provided input listener', () => {
        describe('When the checkbox is clicked', () => {
          it('Should call input handler once', async () => {
            mockAttrs = { 'onUpdate:modelValue': MOCK_INPUT_LISTENER_SPY };

            updateWrapper();

            await input.trigger('change');

            expect(MOCK_INPUT_LISTENER_SPY).toHaveBeenCalledTimes(1);
          });
        });
      });
    });

    describe('Group Context Tests', () => {
      const _setGroupContext = (selectedValues, groupDisabled = false, groupValidationState = null) => {
        mockProvide = {
          groupContext: {
            name: MOCK_GROUP_NAME,
            selectedValues,
            disabled: groupDisabled,
            validationState: groupValidationState,
          },
        };
        mockProps = { description: 'Description' };

        updateWrapper();
      };

      describe('When a group name is provided', () => {
        it('sets the input name', () => {
          _setGroupContext([]);

          expect(input.attributes('name')).toBe(MOCK_GROUP_NAME);
        });
      });

      describe('When the group is disabled', () => {
        it('should disable input', () => {
          _setGroupContext([], true);

          expect(input.element.disabled).toBe(true);
        });
      });

      describe('When the Checkbox value is in checked', () => {
        it('should be checked', () => {
          _setGroupContext([baseProps.value]);

          expect(input.element.checked).toBe(true);
        });
      });

      describe('When the Checkbox value is not in checked', () => {
        it('should not be checked', () => {
          _setGroupContext([]);

          expect(input.element.checked).toBe(false);
        });
      });

      describe('When the checkbox group has a validation state', () => {
        beforeEach(() => {
          _setGroupContext([], false, VALIDATION_MESSAGE_TYPES.POSITIVE);
        });

        it('has validation classes', () => {
          expect(wrapper.find(`.${CHECKBOX_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.POSITIVE]}`).exists())
            .toBe(true);
        });

        describe('When the checkbox has a validation state', () => {
          it('has validation classes', () => {
            mockProps = { validationState: VALIDATION_MESSAGE_TYPES.WARNING };

            updateWrapper();

            expect(wrapper.find(`.${CHECKBOX_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.POSITIVE]}`).exists())
              .toBe(true);
          });
        });
      });
    });
  });

  describe('Extendability Tests', () => {
    const _setupChildClassTest = (childClassName, selector) => {
      mockProps[childClassName] = MOCK_CUSTOM_CLASS;

      updateWrapper();

      MOCK_ELEMENT = wrapper.find(selector);
    };

    const _setupChildPropsTest = (childPropsName, selector) => {
      mockProps[childPropsName] = MOCK_CHILD_PROPS;

      updateWrapper();

      MOCK_ELEMENT = wrapper.find(selector);
    };

    beforeAll(() => {
      MOCK_CHILD_PROPS[MOCK_PROP_NAME] = MOCK_PROP_VALUE;
    });

    beforeEach(() => {
      mockProps = { label: 'Label', description: 'Description' };

      updateWrapper();
    });

    describe('When an input class is provided', () => {
      it('should apply custom class to child', () => {
        _setupChildClassTest('inputClass', 'input');

        expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
      });
    });

    describe('When an label class is provided', () => {
      it('should apply custom class to child', () => {
        _setupChildClassTest('labelClass', '[data-qa="checkbox-label"]');

        expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
      });
    });

    describe('When an description class is provided', () => {
      it('should apply custom class to child', () => {
        _setupChildClassTest('descriptionClass', '[data-qa="checkbox-description"]');

        expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
      });
    });

    describe('When label child props are provided', () => {
      it('should have provided child prop', () => {
        _setupChildPropsTest('labelChildProps', '[data-qa="checkbox-label"]');

        expect(MOCK_ELEMENT.attributes(MOCK_PROP_NAME)).toBe(MOCK_PROP_VALUE);
      });
    });

    describe('When description child props are provided', () => {
      it('should have provided child prop', () => {
        _setupChildPropsTest('descriptionChildProps', '[data-qa="checkbox-description"]');

        expect(MOCK_ELEMENT.attributes(MOCK_PROP_NAME)).toBe(MOCK_PROP_VALUE);
      });
    });

    describe('When attrs are provided', () => {
      it('should have provided child prop', () => {
        mockAttrs = { some: 'prop' };

        updateWrapper();

        MOCK_ELEMENT = input;

        expect(MOCK_ELEMENT.attributes(MOCK_PROP_NAME)).toBe(MOCK_PROP_VALUE);
      });
    });

    describe('When a class is provided', () => {
      it('should include the class', () => {
        mockAttrs = { class: MOCK_ROOT_CLASS }

        updateWrapper();

        expect(wrapper.classes().includes(MOCK_ROOT_CLASS)).toBe(true);
      });
    });
  });
});
