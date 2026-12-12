import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { VALIDATION_MESSAGE_TYPES } from '@/common/constants';
import { RADIO_INPUT_VALIDATION_CLASSES } from './RadioConstants';
import DtRadio from './Radio.vue';
import { DtText } from '@/components/Text';
import { getUniqueString } from '@/common/utils';

const MOCK_VALUE = 'Value';
const MOCK_GROUP_NAME = 'radioGroup';
const MOCK_ROOT_CLASS = 'custom-class';

const baseProps = {
  label: 'My Radio Label',
  value: MOCK_VALUE,
};
const baseSlots = {};
const baseAttrs = {};
const baseProvide = {};

let mockProps = {};
let mockSlots = {};
let mockAttrs = {};
let mockProvide = {};

describe('DtRadio Tests', () => {
  let wrapper;
  let input;

  const updateWrapper = () => {
    wrapper = mount(DtRadio, {
      propsData: { ...baseProps, ...mockProps },
      slots: { ...baseSlots, ...mockSlots },
      attrs: { ...baseAttrs, ...mockAttrs },
      global: {
        provide: { ...baseProvide, ...mockProvide },
      },
    });

    input = wrapper.find('input');
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockSlots = {};
    mockAttrs = {};
    mockProvide = {};
  });

  describe('Presentation Tests', () => {
    describe('When the radio renders', () => {
      it('should exist', () => {
        expect(wrapper.exists()).toBeTruthy();
      });

      it('should have radio group class', () => {
        expect(wrapper.find('.d-radio-group').exists()).toBeTruthy();
      });

      describe('Radio Input Tests', () => {
        it('should exist', () => {
          expect(input.exists()).toBeTruthy();
        });

        it('should have type radio', () => {
          expect(input.attributes('type')).toBe('radio');
        });

        it('should not be checked', () => {
          expect(input.element.checked).toBe(false);
        });
      });

      describe('Radio Label Tests', () => {
        let radioLabel;

        beforeEach(() => {
          radioLabel = wrapper.find('[data-qa="radio-label"]');
        });

        it('should exist', () => {
          expect(radioLabel.exists()).toBeTruthy();
        });

        it('should match provided label prop', () => {
          expect(radioLabel.text()).toBe(baseProps.label);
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
    });

    describe('When showLabel is false', () => {
      beforeEach(() => {
        mockProps = { showLabel: false };

        updateWrapper();
      });

      it('should not render a label', () => {
        const radioLabel = wrapper.find('[data-qa="radio-label"]');

        expect(radioLabel.exists()).toBe(false);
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

    describe('When a description is provided', () => {
      it('should exist', () => {
        mockProps = { description: 'Description' };

        updateWrapper();

        const radioDescription = wrapper.find('[data-qa="radio-description"]');

        expect(radioDescription.exists()).toBeTruthy();
      });
    });

    describe('When a validation state is provided', () => {
      describe('When warning', () => {
        it('has validation classes', () => {
          mockProps = { description: 'Description', validationState: VALIDATION_MESSAGE_TYPES.WARNING };

          updateWrapper();

          expect(wrapper.find(`.${RADIO_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.WARNING]}`).exists())
            .toBe(true);
        });
      });

      describe('When Critical', () => {
        it('has validation classes', () => {
          mockProps = { description: 'Description', validationState: VALIDATION_MESSAGE_TYPES.CRITICAL };

          updateWrapper();

          expect(wrapper.find(`.${RADIO_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.CRITICAL]}`).exists())
            .toBe(true);
        });
      });

      describe('When Positive', () => {
        it('has validation classes', () => {
          mockProps = { description: 'Description', validationState: VALIDATION_MESSAGE_TYPES.POSITIVE };

          updateWrapper();

          expect(wrapper.find(`.${RADIO_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.POSITIVE]}`).exists())
            .toBe(true);
        });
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
        expect(wrapper.find('.d-radio-group--disabled').exists()).toBeTruthy();
      });

      it('should render label DtText with tone="disabled"', () => {
        const dtText = wrapper.findComponent(DtText);

        expect(dtText.exists()).toBe(true);
        expect(dtText.props('tone')).toBe('disabled');
      });

      describe('When clicked', () => {
        it('no events are emitted', async () => {
          await wrapper.trigger('click');

          expect(wrapper.emitted('update:modelValue')).toBeFalsy();
        });
      });
    });

    describe('When slot(s) are provided', () => {
      const MOCK_SLOT_LABEL = 'My Slotted Label';
      const MOCK_SLOT_DESCRIPTION = 'My Slotted Description';

      describe('When a slotted label is provided', () => {
        it('should have slotted label', () => {
          mockSlots = { default: MOCK_SLOT_LABEL };

          updateWrapper();

          const labelSlotContainer = wrapper.find('[data-qa="radio-label"]');

          expect(labelSlotContainer.text()).toBe(MOCK_SLOT_LABEL);
        });
      });

      describe('When a slotted description is provided', () => {
        it('should have slotted description', () => {
          mockSlots = { description: MOCK_SLOT_DESCRIPTION };

          updateWrapper();

          const descriptionSlotContainer = wrapper.find('[data-qa="radio-description"]');

          expect(descriptionSlotContainer.text()).toBe(MOCK_SLOT_DESCRIPTION);
        });
      });

      describe('When slotted label and description are provided', () => {
        it('should have slotted label', () => {
          mockSlots = { default: MOCK_SLOT_LABEL };

          updateWrapper();

          const labelSlotContainer = wrapper.find('[data-qa="radio-label"]');

          expect(labelSlotContainer.text()).toBe(MOCK_SLOT_LABEL);
        });

        it('should have slotted description', () => {
          mockSlots = { description: MOCK_SLOT_DESCRIPTION };

          updateWrapper();

          const descriptionSlotContainer = wrapper.find('[data-qa="radio-description"]');

          expect(descriptionSlotContainer.text()).toBe(MOCK_SLOT_DESCRIPTION);
        });
      });
    });

    describe('Extendability Tests', () => {
      let MOCK_ELEMENT;
      const MOCK_PROP_NAME = 'some';
      const MOCK_PROP_VALUE = 'prop';

      describe('When an input class is provided', () => {
        it('should apply custom class to child', () => {
          mockProps = {
            label: 'Label',
            description: 'Description',
            inputClass: 'my-custom-class',
          };

          updateWrapper();

          MOCK_ELEMENT = wrapper.find('input');

          expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
        });
      });

      describe('When an label class is provided', () => {
        it('should apply custom class to child', () => {
          mockProps = {
            label: 'Label',
            description: 'Description',
            labelClass: 'my-custom-class',
          };

          updateWrapper();

          MOCK_ELEMENT = wrapper.find('[data-qa="radio-label"]');

          expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
        });
      });

      describe('When an description class is provided', () => {
        it('should apply custom class to child', () => {
          mockProps = {
            label: 'Label',
            description: 'Description',
            descriptionClass: 'my-custom-class',
          };

          updateWrapper();

          MOCK_ELEMENT = wrapper.find('[data-qa="radio-description"]');

          expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
        });
      });

      describe('When label child props are provided', () => {
        it('should have provided child prop', () => {
          mockProps = {
            label: 'Label',
            description: 'Description',
            labelChildProps: {
              some: 'prop',
            },
          };

          updateWrapper();

          MOCK_ELEMENT = wrapper.find('[data-qa="radio-label"]');

          expect(MOCK_ELEMENT.attributes(MOCK_PROP_NAME)).toBe(MOCK_PROP_VALUE);
        });
      });

      describe('When description child props are provided', () => {
        it('should have provided child prop', () => {
          mockProps = {
            label: 'Label',
            description: 'Description',
            descriptionChildProps: {
              some: 'prop',
            },
          };

          updateWrapper();

          MOCK_ELEMENT = wrapper.find('[data-qa="radio-description"]');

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
    });
  });

  describe('Reactivity Tests', () => {
    describe('Custom Event Tests', () => {
      describe('When the radio is selected', () => {
        it('should emit update:modelValue event with Value', async () => {
          await input.trigger('change');

          expect(wrapper.emitted('update:modelValue')[0][0]).toBe(MOCK_VALUE);
        });

        it('should emit a numeric value as the input reports it, a string', async () => {
          mockProps = { value: 2 };

          updateWrapper();

          await input.trigger('change');

          expect(wrapper.emitted('update:modelValue')[0][0]).toBe('2');
        });
      });

      describe('When the input is focused', () => {
        it('should emit focus with the focus event', async () => {
          await input.trigger('focus');

          expect(wrapper.emitted('focus')[0][0]).toBeInstanceOf(FocusEvent);
        });
      });
    });

    describe('Listener Tests', () => {
      describe('When there is a provided modelValue listener', () => {
        describe('When the radio is clicked', () => {
          it('Should call update:modelValue handler once', async () => {
            const MOCK_INPUT_LISTENER_SPY = vi.fn();

            mockAttrs = { 'onUpdate:modelValue': MOCK_INPUT_LISTENER_SPY };

            updateWrapper();

            await input.trigger('change');

            expect(MOCK_INPUT_LISTENER_SPY).toHaveBeenCalledTimes(1);
          });
        });
      });
    });
  });

  describe('When there is a Radio Group Context', () => {
    describe('When the value matches the Radio', () => {
      beforeEach(() => {
        mockProvide = {
          groupContext: {
            name: MOCK_GROUP_NAME,
            selectedValue: MOCK_VALUE,
            disabled: false,
            validationState: null,
          },
        };

        mockProps = {
          description: 'Description',
        };

        updateWrapper();
      });

      it('sets the input name', () => {
        expect(input.attributes('name')).toBe(MOCK_GROUP_NAME);
      });

      it('should be checked', () => {
        expect(input.element.checked).toBe(true);
      });

      describe('When the radio group is disabled', () => {
        describe('When the radio is clicked', () => {
          it('no update:modelValue events are emitted', async () => {
            mockProvide = {
              groupContext: {
                name: MOCK_GROUP_NAME,
                selectedValue: MOCK_VALUE,
                disabled: true,
                validationState: null,
              },
            };

            mockProps = {
              description: 'Description',
            };

            updateWrapper();

            await wrapper.trigger('click');

            expect(wrapper.emitted('update:modelValue')).toBeFalsy();
          });
        });
      });

      describe('When the radio group has a validation state', () => {
        it('has validation classes', () => {
          mockProvide = {
            groupContext: {
              name: MOCK_GROUP_NAME,
              selectedValue: MOCK_VALUE,
              disabled: false,
              validationState: VALIDATION_MESSAGE_TYPES.POSITIVE,
            },
          };

          mockProps = {
            description: 'Description',
          };

          updateWrapper();

          expect(wrapper.find(`.${RADIO_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.POSITIVE]}`).exists())
            .toBe(true);
        });

        describe('When the radio has a validation state', () => {
          it('has validation classes', () => {
            mockProvide = {
              groupContext: {
                name: MOCK_GROUP_NAME,
                selectedValue: MOCK_VALUE,
                disabled: false,
                validationState: VALIDATION_MESSAGE_TYPES.WARNING,
              },
            };

            mockProps = {
              description: 'Description',
            };

            updateWrapper();

            expect(wrapper.find(`.${RADIO_INPUT_VALIDATION_CLASSES[VALIDATION_MESSAGE_TYPES.WARNING]}`).exists())
              .toBe(true);
          });
        });
      });
    });

    // The input reports its value as a string, so a group bound to numbers holds strings once someone picks.
    describe('When the group holds the string form of a numeric value', () => {
      beforeEach(() => {
        mockProvide = {
          groupContext: {
            name: MOCK_GROUP_NAME,
            selectedValue: '2',
            disabled: false,
            validationState: null,
          },
        };

        mockProps = { value: 2 };

        updateWrapper();
      });

      it('should be checked', () => {
        expect(input.element.checked).toBe(true);
      });
    });

    // Only a numeric radio matches its string form; the reverse stays strict, as before.
    describe('When the group holds a number and the radio its string form', () => {
      beforeEach(() => {
        mockProvide = {
          groupContext: {
            name: MOCK_GROUP_NAME,
            selectedValue: 2,
            disabled: false,
            validationState: null,
          },
        };

        mockProps = { value: '2' };

        updateWrapper();
      });

      it('should not be checked', () => {
        expect(input.element.checked).toBe(false);
      });

      // The emit guard compares strictly on purpose: '2' isn't the group's 2, so picking the radio still emits.
      it('should emit the radio\'s value when it is picked', async () => {
        await input.trigger('change');

        expect(wrapper.emitted('update:modelValue')[0][0]).toBe('2');
      });
    });

    describe('When the value does not match the Radio', () => {
      beforeEach(() => {
        mockProvide = {
          groupContext: {
            name: MOCK_GROUP_NAME,
            selectedValue: `not${MOCK_VALUE}`,
            disabled: false,
            validationState: null,
          },
        };

        mockProps = {
          description: 'Description',
        };

        updateWrapper();
      });

      it('sets the input name', () => {
        expect(input.attributes('name')).toBe(MOCK_GROUP_NAME);
      });

      it('should not be checked', () => {
        expect(input.element.checked).toBe(false);
      });
    });
  });

  describe('Accessibility Tests', () => {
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
          const messagesContainer = wrapper.find('[data-qa="dt-radio-validation-messages"]');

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

      const findDescription = () => wrapper.find('[data-qa="radio-description"]');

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
          const messagesContainer = wrapper.find('[data-qa="dt-radio-validation-messages"]');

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
          components: { DtRadio },
          data: () => ({ showDescription: false }),
          template: `
            <dt-radio label="Label" value="value">
              <template v-if="showDescription" #description>Added later</template>
            </dt-radio>`,
        });

        parent.vm.showDescription = true;
        await nextTick();

        const description = parent.find('[data-qa="radio-description"]');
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

  describe('Extendability Tests', () => {
    describe('When a class is provided', () => {
      it('should include the class', () => {
        mockAttrs = { class: MOCK_ROOT_CLASS }

        updateWrapper();

        expect(wrapper.classes().includes(MOCK_ROOT_CLASS)).toBe(true);
      });
    });
  });
});
