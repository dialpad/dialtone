import DtcControlNumber from './control_number.vue';

import { expect } from 'vitest';
import {
  mountClearableControl,
  REMOVE_BUTTON_SELECTOR as clearButtonSelector,
} from '@/src/lib/test/utils_test';

const inputSelector = 'input';

const inputValue = 5;
const defaultValue = DtcControlNumber.props.value.default;

describe('control_number.vue test', function () {
  let wrapper;
  let inputWrapper;

  const _mountWrapper = (props = {}) => {
    wrapper?.unmount();
    wrapper = mountClearableControl(DtcControlNumber, props);
    _setChildWrappers();
  };

  const _setChildWrappers = () => {
    inputWrapper = wrapper.find(inputSelector);
  };

  beforeEach(function () {
    _mountWrapper();
  });

  afterEach(function () {
    wrapper?.unmount();
  });

  describe('When a value is provided', function () {
    beforeEach(async function () {
      await wrapper.setProps({
        value: inputValue,
      });
      _setChildWrappers();
    });

    it('Should set the native input to value', function () {
      expect(inputWrapper.element.value).toBe(String(inputValue));
    });
  });

  describe('When a value is not provided', function () {
    beforeEach(function () {
      _mountWrapper();
    });

    it('Should set the native input to control default', function () {
      expect(inputWrapper.element.value).toBe(String(defaultValue));
    });
  });

  describe('When stepping the value', function () {
    const increase = () => wrapper.find('button[aria-label^="Increase"]').trigger('click');
    const decrease = () => wrapper.find('button[aria-label^="Decrease"]').trigger('click');

    it('Should emit the next and previous numbers', async function () {
      _mountWrapper({ value: inputValue });

      await increase();
      await wrapper.setProps({ value: inputValue + 1 });
      await decrease();

      expect(wrapper.emitted('update:value')).toEqual([[inputValue + 1], [inputValue]]);
    });

    it('Should stay open when stepping an added, empty value', async function () {
      _mountWrapper({ value: null });
      await wrapper.find('[aria-label^="Add value"]').trigger('click');

      await increase();

      expect(wrapper.emitted('update:value')).toEqual([[1]]);
      expect(wrapper.find(inputSelector).exists()).toBe(true);
    });
  });

  describe('When naming the field', function () {
    it('Should name the input "Number" only when there is no label', function () {
      expect(inputWrapper.attributes('aria-label')).toBe('Number');

      _mountWrapper({ label: 'group' });

      expect(inputWrapper.attributes('aria-label')).toBeUndefined();
    });
  });

  describe('When clearing the value', function () {
    it('Should disable the clear button for required values', function () {
      _mountWrapper({
        required: true,
        value: inputValue,
      });

      const clearButton = wrapper.find(clearButtonSelector);
      expect(clearButton.attributes('disabled')).toBeDefined();
      expect(clearButton.classes()).not.toContain('d-o0');
    });
  });
});
