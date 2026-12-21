import { mount } from '@vue/test-utils';
import { h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { DtCheckbox } from '../Checkbox';
import DtCheckboxGroup from './CheckboxGroup.vue';

const REQUIRED_MESSAGE = 'Choose at least one option.';

// Native validity needs the inputs in a document.
const mountGroup = (props = {}, checkboxProps = {}) => mount(DtCheckboxGroup, {
  attachTo: document.body,
  props: { name: 'fruit', legend: 'Fruit', modelValue: [], ...props },
  slots: {
    default: () => [
      h(DtCheckbox, { value: 'apple', label: 'Apple', ...checkboxProps }),
      h(DtCheckbox, { value: 'banana', label: 'Banana' }),
    ],
  },
});

describe('DtCheckboxGroup required', () => {
  let wrapper;

  afterEach(() => wrapper?.unmount());

  describe('When required with nothing checked', () => {
    beforeEach(() => { wrapper = mountGroup({ required: true }); });

    it('is invalid on the first checkbox with the required message', () => {
      const [first, second] = wrapper.findAll('input').map(input => input.element);
      expect(first.validity.customError).toBe(true);
      expect(first.validationMessage).toBe(REQUIRED_MESSAGE);
      expect(second.validity.valid).toBe(true);
    });

    it('is valid after one checkbox is checked', async () => {
      const inputs = wrapper.findAll('input');
      await inputs[1].setValue(true);
      expect(inputs.every(input => input.element.validity.valid)).toBe(true);
    });

    it('is invalid again after the last checkbox is unchecked', async () => {
      const inputs = wrapper.findAll('input');
      await inputs[1].setValue(true);
      await inputs[1].setValue(false);
      expect(inputs[0].element.validationMessage).toBe(REQUIRED_MESSAGE);
    });

    it('does not set aria-required on the fieldset', () => {
      expect(wrapper.find('fieldset').attributes('aria-required')).toBeUndefined();
    });
  });

  describe('When required with a value already checked', () => {
    it('is valid', async () => {
      wrapper = mountGroup({ required: true, modelValue: ['banana'] });
      await nextTick();
      expect(wrapper.findAll('input').every(input => input.element.validity.valid)).toBe(true);
    });
  });

  describe('When the first checkbox is disabled', () => {
    it('anchors the message on the first enabled checkbox', async () => {
      wrapper = mountGroup({ required: true }, { disabled: true });
      await nextTick();
      const [first, second] = wrapper.findAll('input').map(input => input.element);
      expect(first.validity.valid).toBe(true);
      expect(second.validationMessage).toBe(REQUIRED_MESSAGE);
    });
  });

  describe('When rendered on the server', () => {
    it('renders without a DOM to validate', async () => {
      const unhandled = vi.fn();
      process.on('unhandledRejection', unhandled);
      const html = await renderToString(h(DtCheckboxGroup, { name: 'fruit', legend: 'Fruit', required: true }));
      await nextTick();
      process.off('unhandledRejection', unhandled);
      expect(html).toContain('<fieldset');
      expect(unhandled).not.toHaveBeenCalled();
    });
  });

  describe('When required is toggled after mount', () => {
    it('adds then clears the message', async () => {
      wrapper = mountGroup();
      await wrapper.setProps({ required: true });
      await nextTick();
      expect(wrapper.find('input').element.validationMessage).toBe(REQUIRED_MESSAGE);
      await wrapper.setProps({ required: false });
      await nextTick();
      expect(wrapper.find('input').element.validity.valid).toBe(true);
    });
  });

  describe('When not required', () => {
    beforeEach(() => { wrapper = mountGroup(); });

    it('renders no required or aria-required', () => {
      expect(wrapper.find('input').attributes('required')).toBeUndefined();
      expect(wrapper.find('fieldset').attributes('aria-required')).toBeUndefined();
    });

    it('is valid with nothing checked', () => {
      expect(wrapper.findAll('input').every(input => input.element.validity.valid)).toBe(true);
    });

    it('leaves an app\'s own custom validity alone', async () => {
      wrapper.find('input').element.setCustomValidity('App message');
      await wrapper.findAll('input')[1].setValue(true);
      expect(wrapper.find('input').element.validationMessage).toBe('App message');
    });
  });
});
