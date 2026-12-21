import { mount } from '@vue/test-utils';
import { flushPromises } from '@/common/utils';
import { h, nextTick, reactive, Suspense } from 'vue';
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

  describe('When a listener reads the form during the selection event', () => {
    it('sees the validity of the selection being emitted', async () => {
      const form = document.createElement('form');
      document.body.appendChild(form);
      const seen = [];
      wrapper = mount(DtCheckboxGroup, {
        attachTo: form,
        props: {
          name: 'fruit',
          legend: 'Fruit',
          modelValue: [],
          required: true,
          'onUpdate:modelValue': () => seen.push(form.checkValidity()),
        },
        slots: { default: () => [h(DtCheckbox, { value: 'apple', label: 'Apple' })] },
      });
      const input = wrapper.find('input');
      await input.setValue(true);
      await input.setValue(false);
      expect(seen).toEqual([true, false]);
      form.remove();
    });
  });

  describe('When a checkbox of another group sits in the slot', () => {
    it('does not count as an answer', async () => {
      wrapper = mount(DtCheckboxGroup, {
        attachTo: document.body,
        props: { name: 'fruit', legend: 'Fruit', modelValue: [], required: true },
        slots: {
          default: () => [
            h(DtCheckbox, { value: 'apple', label: 'Apple' }),
            h(DtCheckbox, { value: 'news', label: 'Newsletter', name: 'other', checked: true }),
          ],
        },
      });
      await flushPromises();
      expect(wrapper.find('input').element.validationMessage).toBe(REQUIRED_MESSAGE);
    });
  });

  describe('When groups are nested', () => {
    it('keeps an inner required group invalid while an optional outer group is checked', async () => {
      wrapper = mount(DtCheckboxGroup, {
        attachTo: document.body,
        props: { name: 'outer', legend: 'Outer', modelValue: ['x'] },
        slots: {
          default: () => [
            h(DtCheckbox, { value: 'x', label: 'Outer choice' }),
            h(DtCheckboxGroup, { name: 'inner', legend: 'Inner', required: true, modelValue: [] }, {
              default: () => [h(DtCheckbox, { value: 'a', label: 'Inner A' })],
            }),
          ],
        },
      });
      await nextTick();
      await wrapper.setProps({ modelValue: [] });
      await flushPromises();
      const inner = wrapper.findAll('input').find(input => input.element.value === 'a');
      expect(inner.element.validationMessage).toBe(REQUIRED_MESSAGE);
    });
  });

  describe('When options come and go without the group re-rendering', () => {
    const Options = {
      data: () => ({ values: ['apple', 'banana'] }),
      render () {
        return this.values.map(value => h(DtCheckbox, { key: value, value, label: value }));
      },
    };

    it('moves the message to the new first enabled checkbox', async () => {
      wrapper = mount(DtCheckboxGroup, {
        attachTo: document.body,
        props: { name: 'fruit', legend: 'Fruit', modelValue: [], required: true },
        slots: { default: () => [h(Options, { ref: 'options' })] },
      });
      await nextTick();
      wrapper.findComponent(Options).vm.values = ['banana'];
      await flushPromises();
      const inputs = wrapper.findAll('input');
      expect(inputs).toHaveLength(1);
      expect(inputs[0].element.validationMessage).toBe(REQUIRED_MESSAGE);
    });
  });

  describe('When a checkbox is disabled after mount', () => {
    it('moves the message to the next enabled checkbox', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      wrapper.find('input').element.disabled = true;
      await flushPromises();
      expect(wrapper.findAll('input')[1].element.validationMessage).toBe(REQUIRED_MESSAGE);
    });
  });

  describe('When the group name changes after mount', () => {
    it('still validates the checkboxes it provided the original name to', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      await wrapper.setProps({ name: 'renamed' });
      await flushPromises();
      expect(wrapper.find('input').element.validationMessage).toBe(REQUIRED_MESSAGE);
      await wrapper.findAll('input')[1].setValue(true);
      expect(wrapper.findAll('input').every(input => input.element.validity.valid)).toBe(true);
    });
  });

  describe('When the group is renamed and then stops being required', () => {
    it('clears the message it wrote', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      await wrapper.setProps({ name: 'renamed' });
      await wrapper.setProps({ required: false });
      await flushPromises();
      expect(wrapper.findAll('input').every(input => input.element.validity.valid)).toBe(true);
    });
  });

  describe('When the input holding the message leaves the group and returns after it stops being required', () => {
    it('leaves no message behind on that input', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      const anchor = wrapper.find('input').element;
      const detached = anchor.closest('div');
      const parent = detached.parentNode;
      const next = detached.nextSibling;
      detached.remove();
      await flushPromises();
      await wrapper.setProps({ required: false });
      parent.insertBefore(detached, next);
      await flushPromises();
      expect(anchor.validity.valid).toBe(true);
    });
  });

  describe('When the group unmounts while holding the message', () => {
    it('leaves no message on an input the app keeps', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      const anchor = wrapper.find('input').element;
      document.body.appendChild(anchor);
      wrapper.unmount();
      wrapper = null;
      await flushPromises();
      expect(anchor.validity.valid).toBe(true);
      anchor.remove();
    });
  });

  describe('When a checkbox is renamed by the child that renders it', () => {
    const Renamable = {
      data: () => ({ name: 'fruit' }),
      render () {
        return h(DtCheckbox, { value: 'apple', label: 'Apple', name: this.name });
      },
    };

    it('stops counting as an answer to this group', async () => {
      wrapper = mount(DtCheckboxGroup, {
        attachTo: document.body,
        props: { name: 'fruit', legend: 'Fruit', modelValue: ['apple'], required: true },
        slots: { default: () => [h(Renamable)] },
      });
      await flushPromises();
      expect(wrapper.find('input').element.validity.valid).toBe(true);
      wrapper.findComponent(Renamable).vm.name = 'other';
      await flushPromises();
      wrapper.findComponent(Renamable).vm.name = 'fruit';
      await flushPromises();
      expect(wrapper.find('input').element.validity.valid).toBe(true);
    });

    it('stops carrying the message once it leaves this group', async () => {
      wrapper = mount(DtCheckboxGroup, {
        attachTo: document.body,
        props: { name: 'fruit', legend: 'Fruit', modelValue: [], required: true },
        slots: { default: () => [h(Renamable)] },
      });
      await flushPromises();
      expect(wrapper.find('input').element.validationMessage).toBe(REQUIRED_MESSAGE);
      wrapper.findComponent(Renamable).vm.name = 'other';
      await flushPromises();
      expect(wrapper.find('input').element.validity.valid).toBe(true);
    });
  });

  describe('When disabled fieldsets nest inside the group', () => {
    it('keeps an input barred by the outer one out of the answer even when the inner legend exempts it', async () => {
      wrapper = mount(DtCheckboxGroup, {
        attachTo: document.body,
        props: { name: 'fruit', legend: 'Fruit', modelValue: [], required: true },
        slots: {
          default: () => [
            h('fieldset', { disabled: true }, [
              h('fieldset', { disabled: true }, [
                h('legend', [h(DtCheckbox, { value: 'apple', label: 'Apple' })]),
              ]),
            ]),
            h(DtCheckbox, { value: 'banana', label: 'Banana' }),
          ],
        },
      });
      await flushPromises();
      const [barred, outside] = wrapper.findAll('input').map(input => input.element);
      expect(barred.validity.customError).toBe(false);
      expect(outside.validationMessage).toBe(REQUIRED_MESSAGE);
    });
  });

  describe('When the form is reset', () => {
    it('clears the message when the browser restores a checked input', async () => {
      const form = document.createElement('form');
      document.body.appendChild(form);
      wrapper = mount(DtCheckboxGroup, {
        attachTo: form,
        props: { name: 'fruit', legend: 'Fruit', modelValue: ['apple'], required: true },
        slots: { default: () => [h(DtCheckbox, { value: 'apple', label: 'Apple' })] },
      });
      const input = wrapper.find('input');
      await input.setValue(false);
      expect(input.element.validationMessage).toBe(REQUIRED_MESSAGE);
      // A reset puts back the input's default checkedness and fires no change event.
      input.element.defaultChecked = true;
      form.reset();
      await new Promise(resolve => setTimeout(resolve));
      expect(input.element.checked).toBe(true);
      expect(input.element.validity.valid).toBe(true);
      wrapper.unmount();
      form.remove();
      wrapper = null;
    });
  });

  describe('When the group is not required', () => {
    it('observes nothing, so groups that never opt in are unchanged', async () => {
      const Observer = vi.spyOn(globalThis, 'MutationObserver');
      wrapper = mountGroup();
      await wrapper.setProps({ modelValue: ['apple'] });
      wrapper.unmount();
      wrapper = null;
      expect(Observer).not.toHaveBeenCalled();
      Observer.mockRestore();
    });

    it('starts observing when required is turned on later', async () => {
      wrapper = mountGroup();
      await wrapper.setProps({ required: true });
      await flushPromises();
      wrapper.find('input').element.disabled = true;
      await flushPromises();
      expect(wrapper.findAll('input')[1].element.validationMessage).toBe(REQUIRED_MESSAGE);
    });
  });

  describe('When a pending Suspense branch holding the group is discarded', () => {
    it('unmounts without throwing, though the group never mounted', () => {
      const Pending = { async setup () { await new Promise(() => {}); } };
      wrapper = mount({
        render: () => h(Suspense, null, {
          default: () => h('div', [
            h(DtCheckboxGroup, { name: 'fruit', legend: 'Fruit', required: true }),
            h(Pending),
          ]),
        }),
      });
      expect(() => wrapper.unmount()).not.toThrow();
      wrapper = null;
    });
  });

  describe('When an inner section is disabled but its first legend holds a checkbox', () => {
    it('still counts a checkbox in that legend', async () => {
      wrapper = mount(DtCheckboxGroup, {
        attachTo: document.body,
        props: { name: 'fruit', legend: 'Fruit', modelValue: [], required: true },
        slots: {
          default: () => [
            h('fieldset', { disabled: true }, [
              h('legend', [h(DtCheckbox, { value: 'apple', label: 'Apple' })]),
              h(DtCheckbox, { value: 'banana', label: 'Banana' }),
            ]),
          ],
        },
      });
      await flushPromises();
      const [inLegend, inSection] = wrapper.findAll('input').map(input => input.element);
      expect(inLegend.validationMessage).toBe(REQUIRED_MESSAGE);
      expect(inSection.validity.customError).toBe(false);
    });
  });

  describe('When the bound array is edited in place', () => {
    it('is valid after a single tick, with the DOM already patched', async () => {
      const values = reactive([]);
      wrapper = mountGroup({ required: true, modelValue: values });
      await nextTick();
      values.push('banana');
      await nextTick();
      expect(wrapper.findAll('input')[1].element.checked).toBe(true);
      expect(wrapper.findAll('input').every(input => input.element.validity.valid)).toBe(true);
    });
  });

  describe('When part of the slot sits in a disabled fieldset', () => {
    const mountWithDisabledSection = () => mount(DtCheckboxGroup, {
      attachTo: document.body,
      props: { name: 'fruit', legend: 'Fruit', modelValue: [], required: true },
      slots: {
        default: () => [
          h('fieldset', { disabled: true }, [h(DtCheckbox, { value: 'apple', label: 'Apple' })]),
          h(DtCheckbox, { value: 'banana', label: 'Banana' }),
        ],
      },
    });

    it('puts the message on the first checkbox that can be submitted', async () => {
      wrapper = mountWithDisabledSection();
      await flushPromises();
      const [inSection, outside] = wrapper.findAll('input').map(input => input.element);
      expect(inSection.validity.customError).toBe(false);
      expect(outside.validationMessage).toBe(REQUIRED_MESSAGE);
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

  describe('When an app replaces the group\'s message with its own', () => {
    it('keeps the app message after the group stops being required', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      const first = wrapper.find('input').element;
      first.setCustomValidity('App message');
      await wrapper.setProps({ required: false });
      await flushPromises();
      expect(first.validationMessage).toBe('App message');
    });

    it('keeps the app message when the group re-checks while still required', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      const [first, second] = wrapper.findAll('input');
      first.element.setCustomValidity('App message');
      await second.setValue(true);
      await flushPromises();
      expect(first.element.validationMessage).toBe('App message');
    });

    it('keeps the app message when the group unmounts', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      const first = wrapper.find('input').element;
      document.body.appendChild(first);
      first.setCustomValidity('App message');
      wrapper.unmount();
      wrapper = null;
      await flushPromises();
      expect(first.validationMessage).toBe('App message');
      first.remove();
    });
  });

  describe('When the input holding the group\'s message is barred from validation', () => {
    // A disabled input reports an empty validationMessage while its custom error stays set, so the group has to
    // release by what it recorded writing rather than by reading the message back.
    it('does not leave its message behind when the input is disabled, answered elsewhere and re-enabled', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      const [first, second] = wrapper.findAll('input');
      first.element.disabled = true;
      await flushPromises();
      await second.setValue(true);
      await flushPromises();
      first.element.disabled = false;
      await flushPromises();
      expect(first.element.validity.valid).toBe(true);
    });

    it('does not leave its message behind when a disabled fieldset bars the input', async () => {
      wrapper = mount(DtCheckboxGroup, {
        attachTo: document.body,
        props: { name: 'fruit', legend: 'Fruit', modelValue: [], required: true },
        slots: {
          default: () => [
            h('fieldset', { 'data-qa': 'section' }, [h(DtCheckbox, { value: 'apple', label: 'Apple' })]),
            h(DtCheckbox, { value: 'banana', label: 'Banana' }),
          ],
        },
      });
      await nextTick();
      const section = wrapper.find('[data-qa="section"]').element;
      const [first, second] = wrapper.findAll('input');
      section.disabled = true;
      await flushPromises();
      await second.setValue(true);
      await flushPromises();
      section.disabled = false;
      await flushPromises();
      expect(first.element.validity.valid).toBe(true);
    });

    it('does not leave its message behind when a disabled fieldset outside the group bars the input', async () => {
      const outer = document.createElement('fieldset');
      document.body.appendChild(outer);
      wrapper = mount(DtCheckboxGroup, {
        attachTo: outer,
        props: { name: 'fruit', legend: 'Fruit', modelValue: [], required: true },
        slots: {
          default: () => [
            h(DtCheckbox, { value: 'apple', label: 'Apple' }),
            h(DtCheckbox, { value: 'banana', label: 'Banana' }),
          ],
        },
      });
      await nextTick();
      const [first, second] = wrapper.findAll('input');
      outer.disabled = true;
      // A pass that runs while the whole section is disabled, with the same candidate, must not drop the record.
      await wrapper.setProps({ legend: 'Fruits' });
      await flushPromises();
      outer.disabled = false;
      await flushPromises();
      await second.setValue(true);
      await flushPromises();
      expect(first.element.validity.valid).toBe(true);
      wrapper.unmount();
      wrapper = null;
      outer.remove();
    });

    it('keeps an app message that replaced the group\'s before the input was disabled', async () => {
      wrapper = mountGroup({ required: true });
      await nextTick();
      const [first, second] = wrapper.findAll('input');
      first.element.setCustomValidity('App message');
      // A pass while the message is still readable shows the group no longer owns it.
      await second.setValue(true);
      await second.setValue(false);
      await flushPromises();
      first.element.disabled = true;
      await flushPromises();
      first.element.disabled = false;
      await flushPromises();
      expect(first.element.validationMessage).toBe('App message');
    });
  });

  describe('When not required', () => {
    beforeEach(() => { wrapper = mountGroup(); });

    it('never scans its inputs for validity', async () => {
      const second = wrapper.findAll('input')[1];
      const scan = vi.spyOn(wrapper.element, 'querySelectorAll');
      await second.setValue(true);
      await flushPromises();
      expect(scan).not.toHaveBeenCalled();
    });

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
