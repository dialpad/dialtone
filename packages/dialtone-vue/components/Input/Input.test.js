import { mount } from '@vue/test-utils';
import { h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { INPUT_SIZES } from './InputConstants';
import { VALIDATION_MESSAGE_TYPES } from '@/common/constants';
import { DtIcon } from '@/components/Icon';
import { DtText } from '@/components/Text';
import { SCROLLBAR_ADAPTER_KEY } from '@/directives/scrollbar_directive/scrollbar_adapter_key';
import DtInput from './Input.vue';

const MOCK_INPUT_STUB = vi.fn();
const MOCK_ROOT_CLASS = 'custom-class';

const baseProps = {
  type: 'text',
  modelValue: 'value',
  label: 'label text',
};
const baseAttrs = {
  placeholder: 'input-placeholder',
  name: 'input-name',
  autocomplete: 'on',
};
const baseSlots = {};

let mockAttrs = {};
let mockProps = {};
let mockSlots = {};

describe('DtInput tests', () => {
  let wrapper;
  let labelWrapper;
  let label;
  let description;
  let nativeInput;
  let nativeTextarea;
  let leftIconWrapper;
  let rightIconWrapper;
  let iconPlus;

  const updateWrapper = () => {
    wrapper = mount(DtInput, {
      propsData: { ...baseProps, ...mockProps },
      global: {
        components: {
          'dt-icon': DtIcon,
        },
      },
      attrs: { ...baseAttrs, ...mockAttrs },
      slots: { ...baseSlots, ...mockSlots },
    });

    iconPlus = '<dt-icon name="plus" />';
    labelWrapper = wrapper.find('[data-qa="dt-input-label-wrapper"]');
    label = wrapper.find('[data-qa="dt-input-label"]');
    description = wrapper.find('[data-qa="dt-input-description"]');
    nativeInput = wrapper.find('input');
    nativeTextarea = wrapper.find('[data-qa="dt-input-input"]');
    leftIconWrapper = wrapper.find('[data-qa="dt-input-left-icon-wrapper"]');
    rightIconWrapper = wrapper.find('[data-qa="dt-input-right-icon-wrapper"]');
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockAttrs = {};
    mockSlots = {};
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      expect(wrapper.exists()).toBe(true);
    });

    describe('When type is not textarea', () => {
      it('should render the native input', () => {
        expect(nativeInput.exists()).toBe(true);
      });

      it('should have a type prop', () => {
        expect(nativeInput.attributes('type')).toBe(baseProps.type);
      });

      it('should have a bound value prop', () => {
        expect(nativeInput.element.value).toBe(baseProps.modelValue);
      });

      it('should have input class', () => {
        expect(nativeInput.classes().includes('d-input')).toBe(true);
      });

      it('should display the initial value prop', () => {
        expect(nativeInput.element.value).toBe(wrapper.vm.modelValue);
      });
    });

    describe('When type is textarea', () => {
      beforeEach(() => {
        mockProps = { type: 'textarea' };

        updateWrapper();
      });

      it('should render the native textarea', () => {
        expect(nativeTextarea.exists()).toBe(true);
      });

      it('should not have a type prop', () => {
        expect(nativeTextarea.attributes().type).toBeUndefined();
      });

      it('should not have a bound value prop', () => {
        expect(nativeTextarea.attributes().value).toBeUndefined();
      });

      it('should have textarea class', () => {
        expect(nativeTextarea.classes().includes('d-textarea')).toBe(true);
      });

      it('should display the initial value prop', () => {
        expect(nativeTextarea.element.value).toBe(wrapper.vm.modelValue);
      });
    });

    describe('When a label visible prop is false', () => {
      it('should not render a label', () => {
        mockProps = { showLabel: false };

        updateWrapper();

        expect(label.exists()).toBe(false);
      });

      it('should set aria-label on the input', () => {
        mockProps = { showLabel: false };

        updateWrapper();

        expect(nativeInput.attributes('aria-label')).toBe(baseProps.label);
      });

      it('should set aria-label on the textarea', () => {
        mockProps = { showLabel: false, type: 'textarea' };

        updateWrapper();

        nativeTextarea = wrapper.find('[data-qa="dt-input-input"]');

        expect(nativeTextarea.attributes('aria-label')).toBe(baseProps.label);
      });
    });

    describe('When showLabel is true', () => {
      it('should not set aria-label on the input', () => {
        expect(nativeInput.attributes('aria-label')).toBeUndefined();
      });
    });

    describe('When a label is not provided', () => {
      it('should not render a label', () => {
        mockProps = { label: undefined };

        updateWrapper();

        expect(label.exists()).toBe(false);
      });
    });

    describe('When a description is not provided', () => {
      it('should not render a description', () => {
        expect(description.exists()).toBe(false);
      });

      it('should not have aria details defined on label wrapper', () => {
        expect(labelWrapper.attributes('aria-details')).toBeFalsy();
      });
    });

    describe('When a description is provided via prop', () => {
      beforeEach(() => {
        mockProps = { description: 'Description' };

        updateWrapper();
      });

      it('should render the description', () => {
        expect(description.exists()).toBe(true);
      });

      it('should have description class', () => {
        expect(description.classes().includes('d-description')).toBe(true);
      });

      it('should have a generated id', () => {
        expect(description.attributes('id')).toBeTruthy();
      });

      it('should display the correct description', () => {
        expect(description.text()).toBe('Description');
      });

      it('should have aria details defined on label wrapper', () => {
        expect(description.attributes('id')).toBe(labelWrapper.attributes('aria-details'));
      });
    });

    describe('When a description is provided via slot', () => {
      beforeEach(() => {
        mockSlots = { description: 'Description' };

        updateWrapper();
      });

      it('should render the description', () => {
        expect(description.exists()).toBe(true);
      });

      it('should have description class', () => {
        expect(description.classes().includes('d-description')).toBe(true);
      });

      it('should have a generated id', () => {
        expect(description.attributes('id')).toBeTruthy();
      });

      it('should display the correct description', () => {
        expect(description.text()).toBe('Description');
      });

      it('should have aria details defined on label wrapper', () => {
        expect(description.attributes('id')).toBe(labelWrapper.attributes('aria-details'));
      });
    });

    describe('When an inputClass prop is provided', () => {
      it('Should apply the class to the input element.', () => {
        mockProps = { inputClass: 'd-fc-positive' };

        updateWrapper();

        expect(nativeInput.classes('d-fc-positive')).toBe(true);
      });
    });

    describe('When a start icon is provided', () => {
      beforeEach(() => {
        mockSlots = { startIcon: iconPlus };

        updateWrapper();
      });

      it('should render the icon wrapper', () => {
        expect(leftIconWrapper.exists()).toBe(true);
      });

      it('should have input icon class', () => {
        expect(leftIconWrapper.classes().includes('d-input-icon')).toBe(true);
      });

      it('should have input icon side class', () => {
        expect(leftIconWrapper.classes().includes('d-input-icon--left')).toBe(true);
      });

      it('should have input icon size class', () => {
        expect(leftIconWrapper.classes().includes(`d-input-icon--${INPUT_SIZES.DEFAULT}`)).toBe(false);
      });

      it('should render the provided icon', () => {
        expect(wrapper.findComponent(DtIcon).exists()).toBe(true);
      });
    });

    describe('When an end icon is provided', () => {
      beforeEach(() => {
        mockSlots = { endIcon: iconPlus };

        updateWrapper();
      });

      it('should render the icon wrapper', () => {
        expect(rightIconWrapper.exists()).toBe(true);
      });

      it('should have input icon class', () => {
        expect(rightIconWrapper.classes().includes('d-input-icon')).toBe(true);
      });

      it('should have input icon side class', () => {
        expect(rightIconWrapper.classes().includes('d-input-icon--right')).toBe(true);
      });

      it('should have input icon size class', () => {
        expect(rightIconWrapper.classes().includes(`d-input-icon--${INPUT_SIZES.DEFAULT}`)).toBe(false);
      });

      it('should render the provided icon', () => {
        expect(wrapper.findComponent(DtIcon).exists()).toBe(true);
      });
    });

    describe('Backward compatibility', () => {
      describe('When leftIcon slot is provided (deprecated)', () => {
        beforeEach(() => {
          mockSlots = { leftIcon: iconPlus };

          updateWrapper();
        });

        it('should render the icon wrapper', () => {
          expect(leftIconWrapper.exists()).toBe(true);
        });

        it('should render the provided icon', () => {
          expect(wrapper.findComponent(DtIcon).exists()).toBe(true);
        });
      });

      describe('When rightIcon slot is provided (deprecated)', () => {
        beforeEach(() => {
          mockSlots = { rightIcon: iconPlus };

          updateWrapper();
        });

        it('should render the icon wrapper', () => {
          expect(rightIconWrapper.exists()).toBe(true);
        });

        it('should render the provided icon', () => {
          expect(wrapper.findComponent(DtIcon).exists()).toBe(true);
        });
      });

      describe('When both startIcon and leftIcon slots are provided', () => {
        it('should render the new startIcon content and suppress the deprecated leftIcon', () => {
          mockSlots = {
            startIcon: '<span>new</span>',
            leftIcon: '<span>old</span>',
          };

          updateWrapper();

          expect(leftIconWrapper.text()).toContain('new');
          expect(leftIconWrapper.text()).not.toContain('old');
        });
      });
    });

    describe('When no validation message(s) are provided', () => {
      it('should not render any validation messages', () => {
        expect(wrapper.findAll('.d-validation-message').length).toBe(0);
      });

      it('should not have an input state', () => {
        expect(wrapper.vm.inputState).toBeNull();
      });
    });

    describe('When validation message(s) are provided', () => {
      it('should display critical messages', async () => {
        const criticalMessage1 = 'critical message 1';
        const criticalMessage2 = 'critical message 2';

        await wrapper.setProps({
          showMessages: false,
          messages: [
            criticalMessage1,
            { message: criticalMessage2, type: 'critical' },
          ],
        });

        expect(wrapper.findAll('.d-validation-message').length).toBe(0);
        expect(wrapper.vm.inputState).toBe('critical');

        await wrapper.setProps({ showMessages: true });

        const inputCriticalMessages = wrapper.findAll('.d-validation-message--critical');

        expect(inputCriticalMessages.length).toBe(2);
        expect(inputCriticalMessages.at(0).text()).toEqual(criticalMessage1);
        expect(inputCriticalMessages.at(1).text()).toEqual(criticalMessage2);
      });

      it('should ignore all other message types if at least 1 critical message is present', async () => {
        const strCriticalMessage = 'string critical message';

        await wrapper.setProps({
          messages: [
            strCriticalMessage,
            { message: 'formatted warning message', type: 'warning' },
            { message: 'formatted positive message', type: 'positive' },
          ],
        });

        expect(wrapper.vm.inputState).toBe('critical');

        const inputMessages = wrapper.findAll('.d-validation-message');
        const inputCriticalMessages = wrapper.findAll('.d-validation-message--critical');

        expect(inputMessages.length).toBe(1);
        expect(inputCriticalMessages.length).toBe(1);
        expect(inputCriticalMessages.at(0).text()).toEqual(strCriticalMessage);
      });

      it('should display warning messages only if no critical messages are present', async () => {
        const warningMessage = 'formatted warning message';

        await wrapper.setProps({
          messages: [
            { message: warningMessage, type: 'warning' },
            { message: 'formatted positive message', type: 'positive' },
          ],
        });

        expect(wrapper.vm.inputState).toBe('warning');

        const inputMessages = wrapper.findAll('.d-validation-message');
        const inputWarningMessages = wrapper.findAll('.d-validation-message--warning');

        expect(inputMessages.length).toBe(1);
        expect(inputWarningMessages.length).toBe(1);
        expect(inputWarningMessages.at(0).text()).toEqual(warningMessage);
      });

      it('should display positive messages only if no other types are present', async () => {
        const positiveMessage1 = 'formatted positive message 1';
        const positiveMessage2 = 'formatted positive message 2';

        await wrapper.setProps({
          messages: [
            { message: positiveMessage1, type: 'positive' },
            { message: positiveMessage2, type: 'positive' },
          ],
        });

        expect(wrapper.vm.inputState).toBe('positive');

        const inputMessages = wrapper.findAll('.d-validation-message');
        const inputPositiveMessages = wrapper.findAll('.d-validation-message--positive');

        expect(inputMessages.length).toBe(2);
        expect(inputPositiveMessages.length).toBe(2);
        expect(inputPositiveMessages.at(0).text()).toEqual(positiveMessage1);
        expect(inputPositiveMessages.at(1).text()).toEqual(positiveMessage2);
      });
    });

    describe('When a size is provided', () => {
      describe('When size is EXTRA_SMALL', () => {
        const MOCK_INPUT_SIZE_EXTRA_SMALL = INPUT_SIZES.EXTRA_SMALL;

        beforeEach(() => {
          mockProps = { size: MOCK_INPUT_SIZE_EXTRA_SMALL, label: 'Label', description: 'Description' };

          updateWrapper();
        });

        it('should add input size class', () => {
          expect(nativeInput.classes().includes(`d-input--${MOCK_INPUT_SIZE_EXTRA_SMALL}`)).toBe(true);
        });

        it('should add label size class', () => {
          expect(label.classes().includes(`d-text-label--${MOCK_INPUT_SIZE_EXTRA_SMALL}`)).toBe(true);
        });

        it('should have DtText description size for xs', () => {
          const descriptionText = description.findComponent(DtText);
          expect(descriptionText.props('size')).toBe('xs');
        });
      });

      describe('When size is numeric', () => {
        it('should add input size class for numeric size 200', () => {
          mockProps = { size: 200 };

          updateWrapper();

          nativeInput = wrapper.find('input');

          expect(nativeInput.classes().includes('d-input--sm')).toBe(true);
        });
      });

      describe('When size is EXTRA_LARGE', () => {
        const MOCK_INPUT_SIZE_EXTRA_LARGE = INPUT_SIZES.EXTRA_LARGE;

        beforeEach(() => {
          mockProps = { size: MOCK_INPUT_SIZE_EXTRA_LARGE, label: 'Label', description: 'Description' };

          updateWrapper();
        });

        it('should add input size class', () => {
          expect(nativeInput.classes().includes(`d-input--${MOCK_INPUT_SIZE_EXTRA_LARGE}`)).toBe(true);
        });

        it('should add label size class (xl maps to lg)', () => {
          expect(label.classes().includes('d-text-label--lg')).toBe(true);
        });

        it('should have DtText description size for xl', () => {
          const descriptionText = description.findComponent(DtText);
          expect(descriptionText.props('size')).toBe('md');
        });
      });
    });

    describe('When labelSize is provided', () => {
      it('should override the default label size', () => {
        mockProps = { label: 'Label', labelSize: 'xs' };

        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('size')).toBe('xs');
      });

      it('should override the size-derived label size', () => {
        mockProps = { label: 'Label', size: 'xl', labelSize: 'sm' };

        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('size')).toBe('sm');
      });
    });

    describe('When labelStrength is provided', () => {
      it('should override the default label strength', () => {
        mockProps = { label: 'Label', labelStrength: 'bold' };

        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('strength')).toBe('bold');
      });

      it('should not set strength when not provided', () => {
        mockProps = { label: 'Label' };

        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('strength')).toBeNull();
      });
    });

    describe('When labelClass is provided', () => {
      it('should apply custom class to the label', () => {
        mockProps = { label: 'Label', labelClass: 'd-fc-positive' };

        updateWrapper();

        const labelEl = wrapper.find('[data-qa="dt-input-label"]');

        expect(labelEl.classes('d-fc-positive')).toBe(true);
      });
    });

    describe('When descriptionClass is provided', () => {
      it('should apply custom class to the description', () => {
        mockProps = { description: 'Description', descriptionClass: 'd-bgc-positive' };

        updateWrapper();

        const descriptionEl = wrapper.find('[data-qa="dt-input-description"]');

        expect(descriptionEl.classes('d-bgc-positive')).toBe(true);
      });
    });

    describe('When the length validation props are provided', () => {
      const MOCK_VALIDATE = {
        length: {
          description: 'Max. 20 characters.',
          max: 20,
          warn: 12,
          message: 'Validation message',
        },
      };

      describe('When the input length is below warning threshold and the input is focused', () => {
        beforeEach(() => {
          mockProps = {
            currentLength: 8,
            validate: MOCK_VALIDATE,
          };

          updateWrapper();

          nativeInput.trigger('focus');
        });

        it('should not show the length validation message', () => {
          expect(wrapper.findAll('.d-validation-message').length).toBe(0);
        });

        it('should show the length description', () => {
          expect(wrapper.find('[data-qa="dt-input-length-description"]').text()).toBe(MOCK_VALIDATE.length.description);
        });
      });

      describe('When the input length reaches the maximum length and the input is not focused', () => {
        beforeEach(() => {
          mockProps = {
            currentLength: 20,
            validate: MOCK_VALIDATE,
          };

          updateWrapper();
        });

        it('should not show a critical validation message', () => {
          expect(wrapper.find('[data-qa="dt-input-length-validation-message"]').exists()).toBe(false);

          const inputCriticalMessages = wrapper.findAll('.d-validation-message--critical');

          expect(inputCriticalMessages.length).toBe(0);
        });
      });

      describe('When the input has a invalid state', () => {
        beforeEach(() => {
          mockProps = {
            currentLength: 28,
            validate: MOCK_VALIDATE,
          };

          updateWrapper();
        });

        it('should show a critical validation message', async () => {
          await wrapper.setProps({ modelValue: 'new value with 28 characters' });

          const inputMessages = wrapper.findAll('.d-validation-message');
          const inputCriticalMessages = wrapper.findAll('.d-validation-message--critical');

          expect(inputMessages.length).toBe(1);
          expect(inputCriticalMessages.length).toBe(1);
        });
      });
    });
  });

  describe('Reactivity Tests', () => {
    describe('User Input Tests', () => {
      const MOCK_USER_TEXT_INPUT_VAL = 'new user input';
      const MOCK_NEW_VALUE = 'new value with more than 20 characters';
      const MOCK_VALIDATE = {
        length: {
          description: 'Max. 20 characters.',
          max: 20,
          warn: 12,
          message: 'Validation message',
        },
      };

      describe('When type is not a textarea', () => {
        beforeEach(() => {
          mockProps = { currentLength: null, validate: MOCK_VALIDATE };
          mockAttrs = { onInput: MOCK_INPUT_STUB };

          updateWrapper();

          nativeInput.setValue(MOCK_USER_TEXT_INPUT_VAL);
        });

        it('should handle input value', () => {
          expect(wrapper.emitted()['update:modelValue'][0][0]).toEqual(MOCK_USER_TEXT_INPUT_VAL);
          expect(MOCK_INPUT_STUB).toHaveBeenCalled();
        });

        describe('When a new value is provided', () => {
          it('should update input value', async () => {
            await wrapper.setProps({ modelValue: MOCK_NEW_VALUE });

            expect(nativeInput.element.value).toEqual(MOCK_NEW_VALUE);
          });
        });

        describe('When a new value exceeds the maximum length', () => {
          it('should emit an "update:invalid" event with true', async () => {
            await wrapper.setProps({ modelValue: MOCK_NEW_VALUE });

            expect(wrapper.emitted()['update:invalid'][0][0]).toBe(true);
          });
        });

        describe('When a new value is within the maximum length after exceeding it', () => {
          it('should emit an "update:invalid" event with false', async () => {
            await wrapper.setProps({ modelValue: MOCK_NEW_VALUE });
            await wrapper.setProps({ modelValue: MOCK_USER_TEXT_INPUT_VAL });

            expect(wrapper.emitted()['update:invalid'][1][0]).toBe(false);
          });
        });
      });

      describe('When type is a textarea', () => {
        beforeEach(() => {
          mockProps = { type: 'textarea', currentLength: null, validate: MOCK_VALIDATE };

          updateWrapper();

          nativeTextarea.setValue(MOCK_USER_TEXT_INPUT_VAL);
        });

        it('should handle input value', () => {
          expect(wrapper.emitted()['update:modelValue'][0][0]).toEqual(MOCK_USER_TEXT_INPUT_VAL);
          expect(MOCK_INPUT_STUB).toHaveBeenCalled();
        });

        describe('When a new value is provided', () => {
          it('should update input value', async () => {
            await wrapper.setProps({ modelValue: MOCK_NEW_VALUE });

            expect(nativeTextarea.element.value).toEqual(MOCK_NEW_VALUE);
          });
        });

        describe('When a new value exceeds the maximum length', () => {
          it('should emit an "update:invalid" event with true', async () => {
            await wrapper.setProps({ modelValue: MOCK_NEW_VALUE });

            expect(wrapper.emitted()['update:invalid'][0][0]).toBe(true);
          });
        });

        describe('When a new value is within the maximum length after exceeding it', () => {
          it('should emit an "update:invalid" event with false', async () => {
            await wrapper.setProps({ modelValue: MOCK_NEW_VALUE });
            await wrapper.setProps({ modelValue: MOCK_USER_TEXT_INPUT_VAL });

            expect(wrapper.emitted()['update:invalid'][1][0]).toBe(false);
          });
        });
      });

      describe('When type is number', () => {
        beforeEach(() => {
          mockProps = { type: 'number', modelValue: '' };
          updateWrapper();
        });

        it('should emit the raw string value', async () => {
          await nativeInput.setValue('1.50');

          expect(wrapper.emitted()['update:modelValue'][0][0]).toBe('1.50');
        });
      });

      describe('When a deprecated value attribute is provided', () => {
        beforeEach(() => {
          mockProps = { modelValue: '' };
          mockAttrs = { value: 'attribute value' };
          updateWrapper();
        });

        it('should render the value attribute', () => {
          expect(nativeInput.element.value).toBe('attribute value');
        });

        it('should render an updated value attribute', async () => {
          await wrapper.setProps({ value: 'updated attribute value' });

          expect(nativeInput.element.value).toBe('updated attribute value');
        });
      });
    });
  });

  describe('IME Composition Tests', () => {
    describe('When type is not a textarea', () => {
      it('should not emit input or update:modelValue while composing', async () => {
        await nativeInput.trigger('compositionstart');
        await nativeInput.trigger('input');

        expect(wrapper.emitted()['update:modelValue']).toBeUndefined();
      });

      it('should emit input and update:modelValue after composition ends', async () => {
        await nativeInput.trigger('compositionstart');
        nativeInput.element.value = 'か';
        await nativeInput.trigger('input'); // Chrome: input fires before compositionend (blocked)
        await nativeInput.trigger('compositionend'); // compositionend emits the committed value

        expect(wrapper.emitted()['update:modelValue'][0][0]).toBe('か');
      });

      it('should not double-emit when input fires after compositionend (Firefox order)', async () => {
        await nativeInput.trigger('compositionstart');
        nativeInput.element.value = 'か';
        // Firefox fires compositionend then input — dispatch both synchronously
        // before the microtask that clears justEndedComposition can run
        nativeInput.element.dispatchEvent(new Event('compositionend', { bubbles: true }));
        nativeInput.element.dispatchEvent(new Event('input', { bubbles: true }));
        await wrapper.vm.$nextTick();

        expect(wrapper.emitted()['update:modelValue']).toHaveLength(1);
        expect(wrapper.emitted()['update:modelValue'][0][0]).toBe('か');
      });

      it('should resume normal emission after composition ends', async () => {
        await nativeInput.trigger('compositionstart');
        await nativeInput.trigger('compositionend');

        nativeInput.element.value = 'hello';
        await nativeInput.trigger('input');

        const inputEmissions = wrapper.emitted()['update:modelValue'];
        expect(inputEmissions[inputEmissions.length - 1][0]).toBe('hello');
      });

      it('should not overwrite the composing text when the component re-renders', async () => {
        await nativeInput.trigger('compositionstart');
        for (const val of ['t', 'te', 'テス', 'テスト']) {
          nativeInput.element.value = val;
          await nativeInput.trigger('input');
          await wrapper.setProps({ description: `length ${val.length}` });

          expect(nativeInput.element.value).toBe(val);
        }
      });

      describe('When the composition is cancelled without a compositionend', () => {
        beforeEach(async () => {
          await nativeInput.trigger('compositionstart');
          nativeInput.element.value = 'テ';
        });

        it('should emit and follow modelValue after an input event outside a composition', async () => {
          nativeInput.element.dispatchEvent(new InputEvent('input', { isComposing: false }));
          await wrapper.setProps({ modelValue: 'reset' });

          expect(wrapper.emitted()['update:modelValue']).toEqual([['テ']]);
          expect(nativeInput.element.value).toBe('reset');
        });

        it('should render an empty file input when type switches to file', async () => {
          await wrapper.setProps({ type: 'file', modelValue: '' });

          expect(wrapper.find('[data-qa="dt-input-input"]').element.value).toBe('');
        });
      });

      it('should render modelValue again after composition ends', async () => {
        await nativeInput.trigger('compositionstart');
        nativeInput.element.value = 'テスト';
        await nativeInput.trigger('compositionend');

        await wrapper.setProps({ modelValue: 'external update' });

        expect(nativeInput.element.value).toBe('external update');
      });

      describe('When modelValue is not bound', () => {
        beforeEach(() => {
          wrapper = mount(DtInput, { props: { label: 'label text' } });
          nativeInput = wrapper.find('[data-qa="dt-input-input"]');
        });

        it('should keep the committed text after composition ends', async () => {
          await nativeInput.trigger('compositionstart');
          nativeInput.element.value = 'テスト';
          await nativeInput.trigger('compositionend');
          await wrapper.vm.$nextTick();

          expect(nativeInput.element.value).toBe('テスト');
        });
      });
    });

    describe('When type is a textarea', () => {
      beforeEach(() => {
        mockProps = { type: 'textarea' };
        updateWrapper();
      });

      it('should not emit input or update:modelValue while composing', async () => {
        await nativeTextarea.trigger('compositionstart');
        await nativeTextarea.trigger('input');

        expect(wrapper.emitted()['update:modelValue']).toBeUndefined();
      });

      it('should emit input and update:modelValue after composition ends', async () => {
        await nativeTextarea.trigger('compositionstart');
        nativeTextarea.element.value = 'か';
        await nativeTextarea.trigger('input'); // Chrome: input fires before compositionend (blocked)
        await nativeTextarea.trigger('compositionend'); // compositionend emits the committed value

        expect(wrapper.emitted()['update:modelValue'][0][0]).toBe('か');
      });

      it('should not double-emit when input fires after compositionend (Firefox order)', async () => {
        await nativeTextarea.trigger('compositionstart');
        nativeTextarea.element.value = 'か';
        nativeTextarea.element.dispatchEvent(new Event('compositionend', { bubbles: true }));
        nativeTextarea.element.dispatchEvent(new Event('input', { bubbles: true }));
        await wrapper.vm.$nextTick();

        expect(wrapper.emitted()['update:modelValue']).toHaveLength(1);
        expect(wrapper.emitted()['update:modelValue'][0][0]).toBe('か');
      });

      it('should not overwrite the composing text when the component re-renders', async () => {
        await nativeTextarea.trigger('compositionstart');
        nativeTextarea.element.value = 'テ';

        await wrapper.setProps({ disabled: true });

        expect(nativeTextarea.element.value).toBe('テ');
      });

      it('should render modelValue in the input when type switches to text', async () => {
        await wrapper.setProps({ modelValue: 'committed', type: 'text' });

        expect(wrapper.find('[data-qa="dt-input-input"]').element.value).toBe('committed');
      });

      it('should render modelValue when type switches to text during a composition', async () => {
        await nativeTextarea.trigger('compositionstart');
        nativeTextarea.element.value = 'テ';

        await wrapper.setProps({ modelValue: 'committed', type: 'text' });

        expect(wrapper.find('[data-qa="dt-input-input"]').element.value).toBe('committed');
      });

      it('should not override the textarea value with a new modelValue while composing', async () => {
        nativeTextarea.element.value = 'composing...';
        await nativeTextarea.trigger('compositionstart');

        await wrapper.setProps({ modelValue: 'external update' });

        expect(nativeTextarea.element.value).toBe('composing...');
      });
    });

    describe('When type is number', () => {
      beforeEach(() => {
        mockProps = { type: 'number', modelValue: '' };
        updateWrapper();
      });

      it('should not emit update:modelValue while composing', async () => {
        await nativeInput.trigger('compositionstart');
        nativeInput.element.value = '1';
        await nativeInput.trigger('input');

        expect(wrapper.emitted()['update:modelValue']).toBeUndefined();
      });

      it('should emit the committed value after composition ends', async () => {
        await nativeInput.trigger('compositionstart');
        nativeInput.element.value = '12';
        await nativeInput.trigger('input');
        await nativeInput.trigger('compositionend');

        expect(wrapper.emitted()['update:modelValue']).toEqual([['12']]);
      });

      it('should not overwrite the composing text when the component re-renders', async () => {
        await nativeInput.trigger('compositionstart');
        nativeInput.element.value = '12';
        await nativeInput.trigger('input');

        await wrapper.setProps({ disabled: true });

        expect(nativeInput.element.value).toBe('12');
      });

      it('should render modelValue again after composition ends', async () => {
        await nativeInput.trigger('compositionstart');
        nativeInput.element.value = '12';
        await nativeInput.trigger('compositionend');

        await wrapper.setProps({ modelValue: '34' });

        expect(nativeInput.element.value).toBe('34');
      });
    });

    describe('When a deprecated value attribute is provided', () => {
      beforeEach(() => {
        mockProps = { modelValue: '' };
        mockAttrs = { value: 'attribute value' };
        updateWrapper();
      });

      it('should not overwrite the composing text when the component re-renders', async () => {
        await nativeInput.trigger('compositionstart');
        nativeInput.element.value = 'attribute value テ';
        await nativeInput.trigger('input');

        await wrapper.setProps({ disabled: true });

        expect(nativeInput.element.value).toBe('attribute value テ');
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('ARIA validation wiring', () => {
      describe('When type is input', () => {
        describe('When a critical validation message is provided', () => {
          beforeEach(() => {
            mockProps = { messages: [{ message: 'Error', type: VALIDATION_MESSAGE_TYPES.CRITICAL }] };

            updateWrapper();
          });

          it('should set aria-invalid on the input', () => {
            expect(nativeInput.attributes('aria-invalid')).toBe('true');
          });

          it('should set aria-describedby on the input pointing to the messages container', () => {
            const messagesContainer = wrapper.find('[data-qa="dt-input-messages"]');

            expect(nativeInput.attributes('aria-describedby')).toBe(messagesContainer.attributes('id'));
          });
        });

        describe('When no validation messages are provided', () => {
          it('should not set aria-invalid on the input', () => {
            expect(nativeInput.attributes('aria-invalid')).toBeUndefined();
          });

          it('should not set aria-describedby on the input', () => {
            expect(nativeInput.attributes('aria-describedby')).toBeUndefined();
          });
        });
      });

      describe('When type is textarea', () => {
        describe('When a critical validation message is provided', () => {
          beforeEach(() => {
            mockProps = { type: 'textarea', messages: [{ message: 'Error', type: VALIDATION_MESSAGE_TYPES.CRITICAL }] };

            updateWrapper();
          });

          it('should set aria-invalid on the textarea', () => {
            expect(wrapper.find('[data-qa="dt-input-input"]').attributes('aria-invalid')).toBe('true');
          });

          it('should set aria-describedby on the textarea pointing to the messages container', () => {
            const messagesContainer = wrapper.find('[data-qa="dt-input-messages"]');

            expect(wrapper.find('[data-qa="dt-input-input"]').attributes('aria-describedby')).toBe(messagesContainer.attributes('id'));
          });
        });

        describe('When no validation messages are provided', () => {
          beforeEach(() => {
            mockProps = { type: 'textarea' };

            updateWrapper();
          });

          it('should not set aria-invalid on the textarea', () => {
            expect(wrapper.find('[data-qa="dt-input-input"]').attributes('aria-invalid')).toBeUndefined();
          });

          it('should not set aria-describedby on the textarea', () => {
            expect(wrapper.find('[data-qa="dt-input-input"]').attributes('aria-describedby')).toBeUndefined();
          });
        });
      });
    });
  });

  describe('Auto-grow Tests', () => {
    const textarea = () => wrapper.find('[data-qa="dt-input-input"]');
    const rowsVar = (limit) => textarea().element.style.getPropertyValue(`--input-${limit}-rows`);

    const mountWith = (props) => {
      mockProps = props;
      updateWrapper();
    };

    it('should leave a textarea unchanged by default', () => {
      mockAttrs = { rows: '5' };
      mountWith({ type: 'textarea' });

      expect(textarea().classes()).not.toContain('d-textarea--auto-grow');
      expect(textarea().attributes('style')).toBeUndefined();
      expect(textarea().attributes('rows')).toBe('5');
    });

    it.each([false, true])('should server-render no style attribute without a row limit, autoGrow %s', async (autoGrow) => {
      const html = await renderToString(h(DtInput, { type: 'textarea', label: 'label text', autoGrow }));

      expect(html.match(/<textarea[^>]*>/)[0]).not.toContain('style=');
    });

    it('should add the auto-grow class without a row limit', () => {
      mountWith({ type: 'textarea', autoGrow: true });

      expect(textarea().classes()).toContain('d-textarea--auto-grow');
      expect(textarea().attributes('style')).toBeUndefined();
    });

    it.each(['min', 'max'])('should follow %sRows changes', async (limit) => {
      mountWith({ type: 'textarea', autoGrow: true, [`${limit}Rows`]: 4 });
      expect(rowsVar(limit)).toBe('4');

      await wrapper.setProps({ [`${limit}Rows`]: 6 });
      expect(rowsVar(limit)).toBe('6');

      await wrapper.setProps({ [`${limit}Rows`]: null });
      expect(rowsVar(limit)).toBe('');
    });

    it('should keep a consumer style on the root, apart from the row limit', async () => {
      mockAttrs = { style: 'margin-top: 4px' };
      mountWith({ type: 'textarea', autoGrow: true });
      expect(textarea().attributes('style')).toBeUndefined();

      await wrapper.setProps({ maxRows: 4 });
      expect(wrapper.attributes('style')).toBe('margin-top: 4px;');
      expect(textarea().attributes('style')).toBe('--input-max-rows: 4;');
    });

    it('should ignore minRows and maxRows without autoGrow', () => {
      mountWith({ type: 'textarea', minRows: 2, maxRows: 4 });

      expect(textarea().classes()).not.toContain('d-textarea--auto-grow');
      expect(textarea().attributes('style')).toBeUndefined();
    });

    it('should ignore autoGrow, minRows and maxRows on a text input', () => {
      mountWith({ type: 'text', autoGrow: true, minRows: 2, maxRows: 4 });

      expect(textarea().classes()).not.toContain('d-textarea--auto-grow');
      expect(textarea().attributes('style')).toBeUndefined();
    });

    it.each([0, -1, 1.5])('should set no row limit for a row count of %s', (rows) => {
      mountWith({ type: 'textarea', autoGrow: true, minRows: rows, maxRows: rows });

      expect(textarea().attributes('style')).toBeUndefined();
    });
  });

  describe('Resizable Tests', () => {
    const textarea = () => wrapper.find('[data-qa="dt-input-input"]');

    const mountWith = (props) => {
      mockProps = props;
      updateWrapper();
    };

    it('should follow resizable changes', async () => {
      mountWith({ type: 'textarea' });
      expect(textarea().classes()).not.toContain('d-textarea--no-resize');

      await wrapper.setProps({ resizable: false });
      expect(textarea().classes()).toContain('d-textarea--no-resize');

      await wrapper.setProps({ resizable: true });
      expect(textarea().classes()).not.toContain('d-textarea--no-resize');

      await wrapper.setProps({ resizable: null });
      expect(textarea().classes()).not.toContain('d-textarea--no-resize');
    });

    it.each([
      ['an auto-grow textarea', { type: 'textarea', autoGrow: true }],
      ['a text input', { type: 'text' }],
    ])('should ignore resizable on %s', (_, props) => {
      mountWith({ ...props, resizable: false });

      expect(textarea().classes()).not.toContain('d-textarea--no-resize');
    });
  });

  describe('Extendability Tests', () => {
    it('should handle pass through props/attrs', async () => {
      expect(nativeInput.attributes()).toMatchObject(baseAttrs);
      expect(nativeInput.attributes().disabled).toBeUndefined();

      await wrapper.setProps({ disabled: true });

      expect(nativeInput.element.disabled).toBe(true);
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

describe('DtInput textarea scrollbar', () => {
  let wrapper;
  let scrollbar;
  let adapter;

  const field = () => wrapper.get('[data-qa="dt-input-input"]');
  const mountWith = (props, { provide = { [SCROLLBAR_ADAPTER_KEY]: adapter }, ...options } = {}) => {
    wrapper = mount(DtInput, { props: { ...baseProps, ...props }, global: { provide }, ...options });
  };

  const LONG = 'one\ntwo\nthree\nfour';

  beforeEach(() => {
    scrollbar = { update: vi.fn(), destroy: vi.fn() };
    adapter = { createTextarea: vi.fn(() => scrollbar), hasStylesheet: vi.fn(() => true) };
    // jsdom has no layout: a field three lines tall.
    vi.spyOn(HTMLTextAreaElement.prototype, 'clientHeight', 'get').mockReturnValue(60);
    vi.spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get').mockImplementation(function () {
      return Math.max(60, this.value.split('\n').length * 20);
    });
  });

  afterEach(() => {
    wrapper.unmount();
    vi.restoreAllMocks();
  });

  it('should show it on a textarea that overflows, in the element around it', () => {
    mountWith({ type: 'textarea', modelValue: LONG });

    expect(adapter.createTextarea).toHaveBeenCalledTimes(1);
    expect(adapter.createTextarea).toHaveBeenCalledWith(field().element, field().element.parentElement);
  });

  it.each([
    ['typed', () => field().setValue(LONG)],
    ['set from code', () => wrapper.setProps({ modelValue: LONG })],
  ])('should leave a textarea native until the text overflows when %s', async (_, change) => {
    mountWith({ type: 'textarea' });
    expect(adapter.createTextarea).not.toHaveBeenCalled();

    await change();
    expect(adapter.createTextarea).toHaveBeenCalledTimes(1);
  });

  it('should show it when a resize makes the text overflow', async () => {
    let resized;
    vi.stubGlobal('ResizeObserver', class {
      constructor (callback) { resized = callback; }
      observe () {}
      disconnect () {}
    });
    mountWith({ type: 'textarea', modelValue: 'one\ntwo' });
    vi.spyOn(HTMLTextAreaElement.prototype, 'clientHeight', 'get').mockReturnValue(20);
    resized();
    // Never inside the callback, which the browser would report as a loop.
    expect(adapter.createTextarea).not.toHaveBeenCalled();

    await vi.waitFor(() => expect(adapter.createTextarea).toHaveBeenCalledTimes(1));
    vi.unstubAllGlobals();
  });

  it.each([
    ['the type changes', () => wrapper.setProps({ type: 'text' })],
    ['it unmounts', async () => wrapper.unmount()],
  ])('should remove it when %s', async (_, leave) => {
    mountWith({ type: 'textarea', modelValue: LONG });
    expect(scrollbar.destroy).not.toHaveBeenCalled();

    await leave();
    expect(scrollbar.destroy).toHaveBeenCalledTimes(1);
  });

  // Setting a textarea's value from code fires no event, so the scrollbar has to be told, once the text is in.
  it.each([
    ['a new modelValue', () => wrapper.setProps({ modelValue: 'changed' }), 'changed'],
    ['a new modelValue the textarea already holds', () => {
      field().element.value = 'changed';
      return wrapper.setProps({ modelValue: 'changed' });
    }, 'changed'],
    ['a new value attribute', () => wrapper.setProps({ value: 'changed' }), 'changed'],
    ['a clear', () => wrapper.vm.clearInput(), ''],
  ])('should follow %s', async (_, change, expected) => {
    let seen;
    scrollbar.update.mockImplementation(() => { seen = field().element.value; });
    mountWith({ type: 'textarea', modelValue: LONG });
    await change();

    expect(seen).toBe(expected);
  });

  it.each(['hidden', 'clip'])('should leave a textarea the app set to overflow-y: %s alone until it can scroll', async (overflow) => {
    const style = document.createElement('style');
    style.textContent = `.app-field { overflow-y: ${overflow}; }`;
    document.head.append(style);
    mountWith({ type: 'textarea', modelValue: LONG, inputClass: 'app-field' }, { attachTo: document.body });
    expect(adapter.createTextarea).not.toHaveBeenCalled();

    style.remove();
    await field().trigger('input');
    expect(adapter.createTextarea).toHaveBeenCalledTimes(1);
  });

  it('should show it once a stylesheet that loads late is there', async () => {
    adapter.hasStylesheet.mockReturnValue(false);
    mountWith({ type: 'textarea', modelValue: LONG });
    expect(adapter.createTextarea).not.toHaveBeenCalled();

    adapter.hasStylesheet.mockReturnValue(true);
    await field().trigger('input');
    expect(adapter.createTextarea).toHaveBeenCalledTimes(1);
  });

  describe('When the app has not set the scrollbar up', () => {
    it.each([
      ['the directive is not installed', () => ({})],
      // Its adapter has no textarea scrollbar.
      ['the directive comes from an older copy of Dialtone', () => ({
        [SCROLLBAR_ADAPTER_KEY]: { create: vi.fn(), hasStylesheet: () => true },
      })],
      ['the stylesheet is missing', () => {
        adapter.hasStylesheet.mockReturnValue(false);
        return { [SCROLLBAR_ADAPTER_KEY]: adapter };
      }],
    ])('should keep the native scrollbar without a console message when %s', (_, provide) => {
      const messages = ['info', 'warn', 'error'].map(level => vi.spyOn(console, level));
      mountWith({ type: 'textarea', modelValue: LONG }, { provide: provide() });

      expect(field().element.value).toBe(LONG);
      expect(adapter.createTextarea).not.toHaveBeenCalled();
      messages.forEach(message => expect(message).not.toHaveBeenCalled());
    });
  });
});

describe('DtInput descriptionPosition', () => {
  const hint = { length: { description: 'Max 20 characters', max: 20 } };
  let wrapper;

  const mountWith = (props, options = {}) => {
    wrapper = mount(DtInput, { props: { ...baseProps, ...props }, ...options });
  };
  const control = () => wrapper.get('[data-qa="dt-input-input"]');
  const descriptions = () => wrapper.findAll('[data-qa="dt-input-description"]');
  const isAfterControl = () => Boolean(
    control().element.compareDocumentPosition(descriptions()[0].element) & Node.DOCUMENT_POSITION_FOLLOWING,
  );

  afterEach(() => {
    wrapper.unmount();
  });

  it.each([undefined, 'blockStart'])('renders the description before the control when %s', descriptionPosition => {
    mountWith({ description: 'Help', descriptionPosition });

    expect(descriptions()).toHaveLength(1);
    expect(isAfterControl()).toBe(false);
    expect(descriptions()[0].classes()).not.toContain('d-description--block-end');
  });

  it.each([
    ['text input', 'the description', { description: 'Help' }, 'Help'],
    ['textarea', 'the description', { type: 'textarea', description: 'Help' }, 'Help'],
    ['text input', 'a length hint alone', { validate: hint }, 'Max 20 characters'],
    ['textarea', 'the description and length hint', { type: 'textarea', description: 'Help', validate: hint }, 'HelpMax 20 characters'],
  ])('moves %s: %s below the control', (type, content, props, text) => {
    mountWith({ ...props, descriptionPosition: 'blockEnd' });

    expect(descriptions()).toHaveLength(1);
    expect(isAfterControl()).toBe(true);
    expect(descriptions()[0].classes()).toContain('d-description--block-end');
    expect(descriptions()[0].text()).toBe(text);
    expect(wrapper.findComponent({ ref: 'description' }).element).toBe(descriptions()[0].element);
  });

  it('keeps descriptionClass and the size styling below the control', async () => {
    mountWith({ description: 'Help', descriptionClass: 'custom-class', size: 500 });
    const above = descriptions()[0].classes();

    await wrapper.setProps({ descriptionPosition: 'blockEnd' });

    expect(above).toContain('custom-class');
    expect(descriptions()[0].classes()).toEqual(expect.arrayContaining(above));
  });

  it('keeps slot content inside the label, linked, and above the validation messages', () => {
    mountWith(
      { descriptionPosition: 'blockEnd', messages: [{ message: 'Bad', type: 'critical' }] },
      { slots: { description: '<em>Slotted help</em>' } },
    );
    const label = wrapper.get('[data-qa="dt-input-label-wrapper"]');
    const messages = wrapper.get('[data-qa="dt-input-messages"]').element;

    expect(isAfterControl()).toBe(true);
    expect(descriptions()[0].text()).toBe('Slotted help');
    expect(label.element.contains(descriptions()[0].element)).toBe(true);
    expect(descriptions()[0].attributes('id')).toBeTruthy();
    expect(label.attributes('aria-details')).toBe(descriptions()[0].attributes('id'));
    expect(descriptions()[0].element.compareDocumentPosition(messages)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it.each(['text', 'textarea'])('keeps the %s focus and typed value when the position changes', async type => {
    mountWith({ type, description: 'Help', modelValue: '' }, { attachTo: document.body });
    const element = control().element;
    element.focus();
    await control().setValue('typed');
    await wrapper.setProps({ modelValue: 'typed' });

    for (const descriptionPosition of ['blockEnd', 'blockStart']) {
      await wrapper.setProps({ descriptionPosition });

      expect(isAfterControl()).toBe(descriptionPosition === 'blockEnd');
      expect(control().element).toBe(element);
      expect(document.activeElement).toBe(element);
      expect(element.value).toBe('typed');
    }
  });

  it.each([['blockStart', true], ['blockEnd', true], ['bottom', false]])('validates %s', (value, valid) => {
    expect(DtInput.props.descriptionPosition.validator(value)).toBe(valid);
  });
});
