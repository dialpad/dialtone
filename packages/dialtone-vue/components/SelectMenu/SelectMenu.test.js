import { mount } from '@vue/test-utils';
import {
  SELECT_SIZE_MODIFIERS,
  SELECT_STATE_MODIFIERS,
} from './SelectMenuConstants';
import { DtText } from '@/components/Text';
import DtSelectMenu from './SelectMenu.vue';

const MOCK_LABEL = 'Label';
const MOCK_DESCRIPTION = 'Description';
const MOCK_OPTIONS = [
  { value: 1, label: 'Option 1' },
  { value: 2, label: 'Option 2' },
  { value: 3, label: 'Option 3' },
];

const baseProps = {
  label: MOCK_LABEL,
  options: MOCK_OPTIONS,
};
const baseAttrs = {
  name: 'select-menu',
};
const baseSlots = {};

let mockProps = {};
let mockAttrs = {};
let mockSlots = {};

describe('DtSelectMenu Tests', () => {
  let wrapper;
  let selectWrapper;
  let select;
  let label;
  let description;
  let messages;

  const updateWrapper = () => {
    wrapper = mount(DtSelectMenu, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...baseAttrs, ...mockAttrs },
      slots: { ...baseSlots, ...mockSlots },
    });

    select = wrapper.find('[data-qa="dt-select"]');
    selectWrapper = wrapper.find('[data-qa="dt-select-wrapper"]');
    label = wrapper.find('[data-qa="dt-select-label"]');
    description = wrapper.find('[data-qa="dt-select-description"]');
    messages = wrapper.find('[data-qa="dt-select-messages"]');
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
    describe('When rendered with required content', () => {
      it('should render the provided label', () => {
        expect(label.text()).toBe(MOCK_LABEL);
      });

      it('should have the default label text class', () => {
        expect(label.classes()).toContain('d-text-label--md');
      });

      it('should not render a description', () => {
        expect(description.exists()).toBe(false);
      });

      it('should render the select menu', () => {
        expect(select.exists()).toBe(true);
      });

      it('should have no size variant classes on select menu', () => {
        expect(selectWrapper.classes().length).toBe(1);
      });

      it('should have no kind variant classes on select menu input', () => {
        expect(select.classes().length).toBe(1);
      });

      it('should render the select menu options', () => {
        MOCK_OPTIONS.forEach(option => {
          expect(select.find(`[value="${option.value}"]`).exists()).toBeTruthy();
        });
      });
      it('should not render any validation messages', () => {
        expect(messages.findAll('[data-qa="validation-message"]').length).toBe(0);
      });
    });

    describe('When a label is not provided', () => {
      it('should not render a label', () => {
        mockProps = { label: '', options: MOCK_OPTIONS };

        updateWrapper();

        label = wrapper.find('[data-qa="dt-select-label"]');

        expect(label.exists()).toBe(false);
      });
    });

    describe('When showLabel is false', () => {
      beforeEach(() => {
        mockProps = { showLabel: false };

        updateWrapper();
      });

      it('should not render a label', () => {
        label = wrapper.find('[data-qa="dt-select-label"]');

        expect(label.exists()).toBe(false);
      });

      it('should set aria-label on the select', () => {
        select = wrapper.find('[data-qa="dt-select"]');

        expect(select.attributes('aria-label')).toBe(MOCK_LABEL);
      });
    });

    describe('When showLabel is true', () => {
      it('should not set aria-label on the select', () => {
        expect(select.attributes('aria-label')).toBeUndefined();
      });
    });

    describe('When a label is provided via slot', () => {
      it('should render the slotted label', () => {
        mockSlots = { label: 'Slotted Label' };

        updateWrapper();

        expect(label.text()).toBe('Slotted Label');
      });
    });

    describe('When a description is provided via prop', () => {
      beforeEach(() => {
        mockProps = { description: MOCK_DESCRIPTION };

        updateWrapper();
      });

      it('should render the provided description', () => {
        expect(description.text()).toBe(MOCK_DESCRIPTION);
      });

      it('should have no size variant classes on the description', () => {
        const sizeClasses = description.classes().filter(c => c.startsWith('d-description--'));
        expect(sizeClasses.length).toBe(0);
      });
    });

    describe('When a description is provided via slot', () => {
      it('should render the slotted description', () => {
        mockSlots = { description: 'Slotted Description' };

        updateWrapper();

        expect(description.text()).toBe('Slotted Description');
      });
    });

    describe('When options are provided via slot', () => {
      it('should render the select menu options', () => {
        mockSlots = { default: '<option value="1">Option 1</option><option value="2">Option 2</option>' };

        updateWrapper();

        expect(select.findAll('option').length).toBe(2);
      });
    });

    describe('When a size is provided', () => {
      const MOCK_SIZE = 'lg';

      beforeEach(() => {
        mockProps = {
          description: MOCK_DESCRIPTION,
          size: MOCK_SIZE,
        };

        updateWrapper();
      });

      it('should have size variant class on the label', () => {
        expect(label.classes()).toContain('d-text-label--lg');
      });

      it('should have DtText size on the description', () => {
        const descriptionText = description.findComponent(DtText);
        expect(descriptionText.props('size')).toBe('sm');
      });

      it('should have size variant class on select menu', () => {
        expect(selectWrapper.classes(SELECT_SIZE_MODIFIERS[MOCK_SIZE])).toBe(true);
      });
    });

    describe('When size is numeric', () => {
      it('should have size variant class on select menu for numeric size 200', () => {
        mockProps = { size: 200 };

        updateWrapper();

        selectWrapper = wrapper.find('[data-qa="dt-select-wrapper"]');

        expect(selectWrapper.classes()).toContain('d-select--sm');
      });
    });

    describe('When labelSize is provided', () => {
      it('should override the default label size', () => {
        mockProps = { labelSize: 'xs' };

        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('size')).toBe('xs');
      });

      it('should override the size-derived label size', () => {
        mockProps = { size: 'xl', labelSize: 'sm' };

        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('size')).toBe('sm');
      });
    });

    describe('When labelStrength is provided', () => {
      it('should override the default label strength', () => {
        mockProps = { labelStrength: 'bold' };

        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('strength')).toBe('bold');
      });

      it('should not set strength when not provided', () => {
        updateWrapper();

        const dtText = wrapper.findComponent(DtText);

        expect(dtText.props('strength')).toBeNull();
      });
    });

    describe('When validation messages are provided', () => {
      beforeEach(() => {
        mockProps = { messages: ['Validation Message'] };

        updateWrapper();
      });

      describe('When validation messages are shown', () => {
        it('should have critical state class on select menu', () => {
          expect(select.classes(SELECT_STATE_MODIFIERS.critical)).toBe(true);
        });

        it('should render validation message', () => {
          expect(messages?.findAll('[data-qa="validation-message"]').length).toBe(1);
        });

        it('should set aria-invalid on the select element', () => {
          expect(select.attributes('aria-invalid')).toBe('true');
        });

        it('should set aria-describedby on the select element pointing to the messages container', () => {
          expect(select.attributes('aria-describedby')).toBe(messages.attributes('id'));
        });
      });

      describe('When validation messages are hidden', () => {
        beforeEach(() => {
          mockProps = { ...mockProps, showMessages: false };

          updateWrapper();
        });

        it('should have critical state class on select menu', () => {
          expect(select.classes(SELECT_STATE_MODIFIERS.critical)).toBe(true);
        });

        it('should not render any validation messages', () => {
          expect(messages.findAll('[data-qa="validation-message"]').length).toBe(0);
        });

        it('should keep aria-invalid on the select element', () => {
          expect(select.attributes('aria-invalid')).toBe('true');
        });

        it('should not set aria-describedby on the select element', () => {
          expect(select.attributes('aria-describedby')).toBeUndefined();
        });
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('When a description is provided', () => {
      it('label aria-details should match the id of the description', () => {
        mockProps = { description: MOCK_DESCRIPTION };

        updateWrapper();

        expect(label.attributes('aria-details')).toBe(description.attributes('id'));
      });
    });

    describe('When a description is not provided', () => {
      describe('When aria-details are not provided', () => {
        it('label aria-details should not exist', () => {
          expect(label.attributes('aria-details')).toBeFalsy();
        });
      });

      describe('When aria-details are provided', () => {
        it('label aria-details should match those provided by attrs', () => {
          mockAttrs = { 'aria-details': 'some-id' };

          updateWrapper();

          expect(label.attributes('aria-details')).toBe('some-id');
        });
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('When select menu value has changed', () => {
      const MOCK_SELECTED_VALUE = MOCK_OPTIONS[0].value;

      beforeEach(() => {
        select.element.value = MOCK_SELECTED_VALUE;
        select.trigger('change');
      });

      it('should emit update:modelValue event', () => {
        expect(wrapper.emitted('update:modelValue')[0][0]).toBe(MOCK_SELECTED_VALUE.toString());
      });
    });

    describe('When modelValue prop is set', () => {
      it('should set the select element value', () => {
        const MOCK_MODEL_VALUE = MOCK_OPTIONS[1].value;
        mockProps = { modelValue: MOCK_MODEL_VALUE };

        updateWrapper();

        expect(select.element.value).toBe(MOCK_MODEL_VALUE.toString());
      });

      it('should update when modelValue prop changes', async () => {
        const INITIAL_VALUE = MOCK_OPTIONS[0].value;
        const UPDATED_VALUE = MOCK_OPTIONS[2].value;

        mockProps = { modelValue: INITIAL_VALUE };
        updateWrapper();

        expect(select.element.value).toBe(INITIAL_VALUE.toString());

        await wrapper.setProps({ modelValue: UPDATED_VALUE });

        expect(select.element.value).toBe(UPDATED_VALUE.toString());
      });
    });
  });

  describe('Validation Tests', () => {
    let consoleErrorSpy;
    let consoleWarnSpy;

    beforeEach(() => {
      consoleErrorSpy = vi.spyOn(console, 'error');
      consoleWarnSpy = vi.spyOn(console, 'warn');
    });

    afterEach(() => {
      consoleErrorSpy.mockRestore();
      consoleWarnSpy.mockRestore();
    });

    describe('Size Validator', () => {
      const MOCK_PROP = DtSelectMenu.props.size;

      describe('When provided size is in SELECT_SIZE_MODIFIERS', () => {
        it('passes custom prop validation', () => {
          expect(MOCK_PROP.validator(MOCK_PROP.default)).toBe(true);
        });
      });

      describe('when provided size is not in SELECT_SIZE_MODIFIERS', () => {
        it('fails custom prop validation', () => {
          expect(MOCK_PROP.validator(`NOT${SELECT_SIZE_MODIFIERS.md}`)).toBe(false);
        });
      });
    });

    describe('Options Validation', () => {
      const MOCK_WARNING_MESSAGE = '[Vue warn]: Options are expected to be provided via prop or slot';

      describe('When options are provided via prop', () => {
        it('should not have expected warning message', () => {
          expect(console.warn).not.toBeCalledWith(MOCK_WARNING_MESSAGE);
        });

        describe('When updated options are empty', () => {
          it('should have expected warning message', () => {
            mockProps = { options: [] };

            updateWrapper();

            expect(console.warn.mock.calls.length).toBeGreaterThan(0);
            expect(console.warn.mock.calls[0]).toContain(MOCK_WARNING_MESSAGE);
          });
        });
      });

      describe('When options are provided via slot', () => {
        it('should not have expected warning message\'', () => {
          mockProps = { options: undefined };
          mockSlots = { default: '<option value="1">Option 1</option><option value="2">Option 2</option>' };

          updateWrapper();

          expect(console.warn).not.toBeCalledWith(MOCK_WARNING_MESSAGE);
        });
      });

      describe('When options are not provided', () => {
        it('should have expected warning message', () => {
          mockProps = { options: undefined };

          updateWrapper();

          expect(console.warn.mock.calls.length).toBeGreaterThan(0);
          expect(console.warn.mock.calls[0]).toContain(MOCK_WARNING_MESSAGE);
        });
      });
    });
  });

  describe('Extendability Tests', () => {
    let MOCK_ELEMENT;
    const MOCK_CUSTOM_CLASS = 'my-custom-class';
    const MOCK_PROP_NAME = 'some';
    const MOCK_PROP_VALUE = 'prop';
    const MOCK_ROOT_CLASS = 'custom-class';

    describe('When a label class is provided', () => {
      it('should apply custom class to child', () => {
        mockProps = { description: MOCK_DESCRIPTION, labelClass: MOCK_CUSTOM_CLASS };

        updateWrapper();

        MOCK_ELEMENT = wrapper.find('[data-qa="dt-select-label"]');

        expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
      });
    });

    describe('When a description class is provided', () => {
      it('should apply custom class to child', () => {
        mockProps = { description: MOCK_DESCRIPTION, descriptionClass: MOCK_CUSTOM_CLASS };

        updateWrapper();

        MOCK_ELEMENT = wrapper.find('[data-qa="dt-select-description"]');

        expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
      });
    });

    describe('When a select class is provided', () => {
      it('should apply custom class to child', () => {
        mockProps = { description: MOCK_DESCRIPTION, selectClass: MOCK_CUSTOM_CLASS };

        updateWrapper();

        MOCK_ELEMENT = wrapper.find('[data-qa="dt-select-wrapper"]');

        expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
      });
    });

    describe('When an option class is provided', () => {
      it('should apply child class to each option', () => {
        mockProps = { optionClass: MOCK_CUSTOM_CLASS };

        updateWrapper();

        const options = select.findAll('option');

        options.forEach(option => {
          expect(option.classes(MOCK_CUSTOM_CLASS)).toBe(true);
        });
      });
    });

    describe('When label child props are provided', () => {
      it('should have provided child prop', () => {
        mockProps = { description: MOCK_DESCRIPTION, labelChildProps: { some: 'prop' } };

        updateWrapper();

        MOCK_ELEMENT = wrapper.find('[data-qa="dt-select-label"]');

        expect(MOCK_ELEMENT.attributes(MOCK_PROP_NAME)).toBe(MOCK_PROP_VALUE);
      });
    });

    describe('When description child props are provided', () => {
      it('should have provided child prop', () => {
        mockProps = { description: MOCK_DESCRIPTION, descriptionChildProps: { some: 'prop' } };

        updateWrapper();

        MOCK_ELEMENT = wrapper.find('[data-qa="dt-select-description"]');

        expect(MOCK_ELEMENT.attributes(MOCK_PROP_NAME)).toBe(MOCK_PROP_VALUE);
      });
    });

    describe('When option child props are provided', () => {
      it('should apply child props to each option', () => {
        mockProps = { optionChildProps: { some: 'prop' } };

        updateWrapper();

        const options = select.findAll('option');

        options.forEach(option => {
          expect(option.attributes(MOCK_PROP_NAME)).toBe(MOCK_PROP_VALUE);
        });
      });
    });

    describe('When attrs are provided', () => {
      it('attr should be set on element', () => {
        mockAttrs = { some: 'prop' };

        updateWrapper();

        MOCK_ELEMENT = select;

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

describe('DtSelectMenu descriptionPosition', () => {
  let wrapper;

  const mountWith = (props, options = {}) => {
    wrapper = mount(DtSelectMenu, { props: { ...baseProps, ...props }, ...options });
  };
  const control = () => wrapper.get('[data-qa="dt-select"]');
  const descriptions = () => wrapper.findAll('[data-qa="dt-select-description"]');
  const isAfterControl = () => Boolean(
    control().element.compareDocumentPosition(descriptions()[0].element) & Node.DOCUMENT_POSITION_FOLLOWING,
  );

  afterEach(() => {
    wrapper.unmount();
  });

  it.each([undefined, 'blockStart'])('renders the description before the control when %s', descriptionPosition => {
    mountWith({ description: MOCK_DESCRIPTION, descriptionPosition });

    expect(descriptions()).toHaveLength(1);
    expect(isAfterControl()).toBe(false);
    expect(descriptions()[0].classes()).not.toContain('d-description--block-end');
  });

  it('moves the description below the control, keeping its child props and links', () => {
    mountWith({
      description: MOCK_DESCRIPTION,
      descriptionPosition: 'blockEnd',
      descriptionChildProps: { some: 'prop' },
      messages: [{ message: 'Bad', type: 'critical' }],
    });
    const label = wrapper.get('[data-qa="dt-select-label"]').element.parentElement;
    const messages = wrapper.get('[data-qa="dt-select-messages"]').element;

    expect(descriptions()).toHaveLength(1);
    expect(isAfterControl()).toBe(true);
    expect(descriptions()[0].classes()).toContain('d-description--block-end');
    expect(descriptions()[0].attributes('some')).toBe('prop');
    expect(label.tagName).toBe('LABEL');
    expect(label.contains(descriptions()[0].element)).toBe(true);
    expect(descriptions()[0].attributes('id')).toBeTruthy();
    expect(wrapper.get('[data-qa="dt-select-label"]').attributes('aria-details'))
      .toBe(descriptions()[0].attributes('id'));
    expect(descriptions()[0].element.compareDocumentPosition(messages)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('keeps descriptionClass and the size styling below the control', async () => {
    mountWith({ description: MOCK_DESCRIPTION, descriptionClass: 'custom-class', size: 'xl' });
    const above = descriptions()[0].classes();

    await wrapper.setProps({ descriptionPosition: 'blockEnd' });

    expect(above).toContain('custom-class');
    expect(descriptions()[0].classes()).toEqual(expect.arrayContaining(above));
  });

  it('moves slot content below the control', () => {
    mountWith({ descriptionPosition: 'blockEnd' }, { slots: { description: '<em>Slotted help</em>' } });

    expect(isAfterControl()).toBe(true);
    expect(descriptions()[0].text()).toBe('Slotted help');
  });

  it('keeps the select focus and value when the position changes', async () => {
    mountWith({ description: MOCK_DESCRIPTION, modelValue: 2 }, { attachTo: document.body });
    const element = control().element;
    element.focus();

    for (const descriptionPosition of ['blockEnd', 'blockStart']) {
      await wrapper.setProps({ descriptionPosition });

      expect(isAfterControl()).toBe(descriptionPosition === 'blockEnd');
      expect(control().element).toBe(element);
      expect(document.activeElement).toBe(element);
      expect(element.value).toBe('2');
    }
  });

  it.each([['blockStart', true], ['blockEnd', true], ['bottom', false]])('validates %s', (value, valid) => {
    expect(DtSelectMenu.props.descriptionPosition.validator(value)).toBe(valid);
  });
});
