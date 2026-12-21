import { mount } from '@vue/test-utils';
import { h, nextTick } from 'vue';
import { DtRadio } from '../Radio';
import DtRadioGroup from './RadioGroup.vue';

// Native validity needs the inputs in a document.
const mountGroup = (props = {}, radioProps = {}) => mount(DtRadioGroup, {
  attachTo: document.body,
  props: { name: 'fruit', legend: 'Fruit', modelValue: '', ...props },
  slots: {
    default: () => [
      h(DtRadio, { value: 'pear', label: 'Pear', ...radioProps }),
      h(DtRadio, { value: 'kiwi', label: 'Kiwi' }),
    ],
  },
});

describe('DtRadioGroup required', () => {
  let wrapper;

  afterEach(() => wrapper?.unmount());

  describe('When required with nothing selected', () => {
    beforeEach(() => { wrapper = mountGroup({ required: true }); });

    it('puts native required on every radio of the group', () => {
      const inputs = wrapper.findAll('input[type="radio"]');
      expect(inputs.map(input => input.element.required)).toEqual([true, true]);
    });

    it('is invalid', () => {
      expect(wrapper.find('input').element.validity.valueMissing).toBe(true);
    });

    it('is valid once a radio is chosen', async () => {
      await wrapper.setProps({ modelValue: 'kiwi' });
      expect(wrapper.find('input').element.validity.valid).toBe(true);
    });

    it('does not set aria-required on the fieldset', () => {
      expect(wrapper.find('fieldset').attributes('aria-required')).toBeUndefined();
    });
  });

  describe('When required is toggled after mount', () => {
    it('adds then removes native required', async () => {
      wrapper = mountGroup();
      await wrapper.setProps({ required: true });
      expect(wrapper.find('input').element.required).toBe(true);
      await wrapper.setProps({ required: false });
      expect(wrapper.find('input').element.required).toBe(false);
    });
  });

  describe('When a radio sets its own required attribute', () => {
    it('lets a required group win, as ChoiceCard does', () => {
      wrapper = mountGroup({ required: true }, { required: false });
      expect(wrapper.find('input').element.required).toBe(true);
    });

    it('keeps the radio\'s own value in a group that is not required', () => {
      wrapper = mountGroup({}, { required: true });
      expect(wrapper.findAll('input').map(input => input.element.required)).toEqual([true, false]);
    });
  });

  describe('When every radio that is checked is disabled', () => {
    it('still reports invalid, as ChoiceCard does', async () => {
      wrapper = mountGroup({ required: true, modelValue: 'pear' }, { disabled: true });
      await nextTick();
      const inputs = wrapper.findAll('input');
      expect(inputs.some(input => !input.element.validity.valid)).toBe(true);
    });
  });

  describe('When not required', () => {
    beforeEach(() => { wrapper = mountGroup(); });

    it('renders no required attribute or aria-required', () => {
      expect(wrapper.find('input').attributes('required')).toBeUndefined();
      expect(wrapper.find('fieldset').attributes('aria-required')).toBeUndefined();
    });

    it('is valid with nothing selected', () => {
      expect(wrapper.find('input').element.validity.valid).toBe(true);
    });

    it('leaves an app\'s own custom validity alone', async () => {
      wrapper.find('input').element.setCustomValidity('App message');
      await wrapper.setProps({ modelValue: 'kiwi' });
      expect(wrapper.find('input').element.validationMessage).toBe('App message');
    });
  });
});
