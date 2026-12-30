import { mount } from '@vue/test-utils';
import { defineComponent, nextTick } from 'vue';
import { INPUT_TYPES } from './InputConstants';
import DtInput from './Input.vue';
import { stepValue } from './modules/input_step';

// The field is an input or a textarea, and each button is a DtButton inside a step group
const FIELD = '[data-qa="dt-input-input"]';
const STEP_GROUP = '[data-qa^="dt-input-step-"]';
const STEP = `${STEP_GROUP} [data-qa="dt-button"]`;
const LABEL = '[data-qa="dt-input-label-wrapper"]';
// The field's row has no hook of its own; the field sits directly in it
const row = (root) => [...root.find(FIELD).element.parentElement.children];
// Fluent wraps interpolated values in bidi isolation marks
const fsi = (text) => `\u2068${text}\u2069`;

const numberInput = (attrs = {}, value = '') => {
  const input = document.createElement('input');
  input.type = 'number';
  Object.entries(attrs).forEach(([name, attr]) => input.setAttribute(name, attr));
  input.value = value;
  document.body.appendChild(input);
  return input;
};

let wrapper;
let events;

// A real parent, so v-model round-trips the way an app's does
const mountField = ({ attrs = '', data = {}, template, slots = '', attachTo = document.body } = {}) => {
  events = [];
  const Parent = defineComponent({
    name: 'TestParent',
    components: { DtInput },
    data: () => ({ value: '3', buttons: true, type: 'number', ...data }),
    methods: {
      log (name, value) {
        const input = this.$el.querySelector?.(FIELD) ?? document.querySelector(FIELD);
        events.push(`${name}:${value ?? input.value}`);
      },
    },

    template: template ?? `<dt-input
      v-model="value" :type="type" label="Seats" :step-buttons="buttons" ${attrs}
      @input="log('input')" @update:model-value="log('model', $event)" @change="log('change', $event.target.value)"
    >${slots}</dt-input>`,
  });
  wrapper = mount(Parent, { attachTo });
  // Vue ignores a parent listener for an event stamped at the instant it was attached
  vi.advanceTimersByTime(1);
  return wrapper;
};

const input = () => wrapper.find(FIELD).element;
const buttons = () => wrapper.findAll(STEP).map((button) => button.element);
const decrease = () => buttons()[0];
const increase = () => buttons()[1];

const pointer = (target, type, init = {}) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, ...init });
  Object.defineProperty(event, 'pointerType', { value: init.pointerType ?? 'mouse' });
  Object.defineProperty(event, 'pointerId', { value: init.pointerId ?? 1 });
  target.dispatchEvent(event);
  return event;
};
// As browsers do: a mouse press also sends mousedown, unless it was cancelled or the button is disabled
const press = (button, init) => {
  const event = pointer(button, 'pointerdown', init);
  if (event.pointerType === 'mouse' && !event.defaultPrevented && !button.disabled) pointer(button, 'mousedown', init);
  return event;
};
const release = (target = window, init) => pointer(target, 'pointerup', { buttons: 0, ...init });
const click = async (button) => {
  press(button);
  release(button);
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  await nextTick();
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  vi.clearAllTimers();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('stepValue', () => {
  it.each([
    [{ min: '0', max: '5', step: '2' }, '4', 1, '4'],
    [{ step: 'any', max: '4' }, '3.5', 1, '4'],
    [{ step: 'any', min: '0' }, '0.4', -1, '0'],
    [{ step: 'any', max: '10' }, '50', 1, '50'],
    [{ step: 'any' }, '1.4', -1, '0.4'],
    [{ step: 'any' }, '1e-7', 1, '1.0000001'],
    // A bound that isn't a number is no bound, and adds no precision of its own
    [{ step: 'any', min: 'false' }, '1.4', 1, '2.4'],
    [{ min: '5' }, '', -1, '5'],
    // The limit is off the step grid, so the highest reachable value is used
    [{ min: '-9', max: '-2', step: '2' }, '', 1, '-3'],
    [{ min: '5', max: '3' }, '', -1, ''],
  ])('with %o, steps %o by %i to %o', (attrs, from, direction, to) => {
    const element = numberInput(attrs, from);

    expect(stepValue(element, direction)).toBe(to !== from);
    expect(element.value).toBe(to);
  });

  it('leaves a readonly field alone', () => {
    const element = numberInput({ readonly: '' }, '3');

    expect(stepValue(element, 1)).toBe(false);
    expect(element.value).toBe('3');
  });

  it('leaves a field disabled by its fieldset alone', () => {
    const element = numberInput({}, '3');
    const fieldset = document.createElement('fieldset');
    fieldset.disabled = true;
    document.body.appendChild(fieldset).appendChild(element);

    expect(stepValue(element, 1)).toBe(false);
  });
});

describe('DtInput stepButtons', () => {
  describe('When the buttons do not apply', () => {
    const generated = (element) => ({
      buttons: element.querySelectorAll('[data-qa="dt-button"]').length,
      step: element.querySelectorAll(STEP_GROUP).length,
      labelFor: element.querySelector(LABEL).getAttribute('for'),
      inputId: element.querySelector(FIELD).getAttribute('id'),
      labelledby: element.querySelector(FIELD).getAttribute('aria-labelledby'),
    });
    const untouched = { buttons: 0, step: 0, labelFor: null, inputId: null, labelledby: null };

    it.each(Object.values(INPUT_TYPES))('renders a %s field without them when the prop is unset', (type) => {
      wrapper = mount(DtInput, { props: { type, label: 'Seats', modelValue: '' } });

      expect(generated(wrapper.element)).toEqual(untouched);
    });

    it('logs no Vue warning when the prop is unset', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      wrapper = mount(DtInput, { props: { label: 'Seats', modelValue: '1' } });
      await wrapper.setProps({ modelValue: '2' });

      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    it('leaves the markup and events of an unset number field alone', () => {
      mountField({ data: { buttons: false } });

      expect([...input().attributes].map(({ name }) => name).sort())
        .toEqual(['autocomplete', 'class', 'data-qa', 'name', 'type', 'value']);
      expect(row(wrapper).map((child) => child.dataset.qa))
        .toEqual(['dt-input-left-icon-wrapper', 'dt-input-input', 'dt-input-right-icon-wrapper']);
      input().dispatchEvent(new Event('change', { bubbles: true }));
      input().dispatchEvent(new Event('change', { bubbles: true }));
      expect(events).toEqual(['change:3', 'change:3']);
    });

    it.each(['text', 'textarea'])('ignores the prop on a %s field', (type) => {
      wrapper = mount(DtInput, { props: { type, label: 'Seats', modelValue: '', stepButtons: true } });

      expect(generated(wrapper.element)).toEqual(untouched);
    });

    it.each(['false', 'start'])('renders no buttons for %o', (stepButtons) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      wrapper = mount(DtInput, { props: { type: 'number', label: 'Seats', modelValue: '', stepButtons } });

      expect(generated(wrapper.element)).toEqual(untouched);
    });

    it('keeps a consumer id and aria-labelledby', () => {
      wrapper = mount(DtInput, { props: { type: 'text', label: 'Seats' }, attrs: { id: 'mine', 'aria-labelledby': 'x' } });

      expect(wrapper.find(FIELD).attributes()).toMatchObject({ id: 'mine', 'aria-labelledby': 'x' });
    });
  });

  describe('Validator', () => {
    it.each([
      [true, true], [false, true], ['end', true], ['split', true], ['start', false], ['true', false],
    ])('accepts %o: %s', (value, expected) => {
      expect(DtInput.props.stepButtons.validator(value)).toBe(expected);
    });
  });

  describe('Layout', () => {
    const order = () => row(wrapper).map((child) => child.dataset.qa);

    it.each([
      ['step-buttons', [
        'dt-input-left-icon-wrapper', 'dt-input-input', 'dt-input-right-icon-wrapper', 'dt-input-step-end']],
      ['step-buttons="end"', [
        'dt-input-left-icon-wrapper', 'dt-input-input', 'dt-input-right-icon-wrapper', 'dt-input-step-end']],
      ['step-buttons="split"', ['dt-input-step-start',
        'dt-input-left-icon-wrapper', 'dt-input-input', 'dt-input-right-icon-wrapper', 'dt-input-step-end']],
    ])('places the buttons for %s outside the icon slots', (attribute, expected) => {
      mountField({ template: `<dt-input type="number" label="Seats" ${attribute}><template #startIcon>a</template></dt-input>` });

      expect(order()).toEqual(expected);
      expect(buttons()).toHaveLength(2);
      expect(wrapper.find('[data-qa="dt-input-left-icon-wrapper"]').text()).toBe('a');
    });

    it.each(['end', 'split'])('keeps the label on the field in the %s position', (position) => {
      mountField({ data: { buttons: position } });

      expect(wrapper.find(LABEL).element.control).toBe(input());
    });

    it('keeps buttons out of the Tab order and out of form submission', () => {
      mountField();

      buttons().forEach((button) => {
        expect(button.getAttribute('tabindex')).toBe('-1');
        expect(button.getAttribute('type')).toBe('button');
      });
    });
  });

  describe('Names', () => {
    const names = () => buttons().map((button) => button.getAttribute('aria-label'));

    it('includes the label', () => {
      mountField();

      expect(names()).toEqual([`Decrease ${fsi('Seats')}`, `Increase ${fsi('Seats')}`]);
    });

    it('prefers a consumer aria-label', () => {
      mountField({ attrs: 'aria-label="Guests"' });

      expect(names()).toEqual([`Decrease ${fsi('Guests')}`, `Increase ${fsi('Guests')}`]);
    });

    it('names the field with its label and description, not the buttons', () => {
      mountField({ attrs: 'description="Per room"' });

      const ids = input().getAttribute('aria-labelledby').split(' ');

      expect(ids.map((id) => document.getElementById(id).textContent.trim())).toEqual(['Seats', 'Per room']);
    });

    it('points the buttons and the field at a label slot', () => {
      mountField({ slots: '<template #label><b>Rooms</b></template>' });

      const labelId = input().getAttribute('aria-labelledby');
      expect(document.getElementById(labelId).textContent).toBe('Rooms');
      expect(increase().getAttribute('aria-labelledby')).toBe(`${increase().id} ${labelId}`);
      expect(names()).toEqual(['Decrease', 'Increase']);
    });

    it.each([
      ['before', '<label for="seats">Seats</label><dt-input id="seats" type="number" step-buttons />'],
      ['after', '<dt-input id="seats" type="number" step-buttons /><label for="seats">Seats</label>'],
    ])('names the buttons from an external label %s the field', async (name, template) => {
      mountField({ template: `<div>${template}</div>` });
      await nextTick();
      await nextTick();

      expect(wrapper.find(LABEL).element.control).toBeNull();
      expect(input().hasAttribute('aria-labelledby')).toBe(false);
      expect(names()).toEqual([`Decrease ${fsi('Seats')}`, `Increase ${fsi('Seats')}`]);
    });

    it.each(['undefined', '\'\''])('keeps its own references when a wrapper forwards %s', (empty) => {
      const text = (attr) => document.getElementById(input().getAttribute(attr))?.textContent.trim();
      const forwarded = `:aria-label="${empty}" :aria-labelledby="${empty}" :aria-describedby="${empty}"`;

      mountField({ attrs: forwarded });
      expect(text('aria-labelledby')).toBe('Seats');
      wrapper.unmount();

      mountField({ attrs: `${forwarded} :show-label="false" description="Per room"` });
      expect(input().getAttribute('aria-label')).toBe('Seats');
      expect(text('aria-describedby')).toBe('Per room');
    });

    it.each(['aria-label="Guests"', 'aria-labelledby="guests"'])('keeps its description on a field named by %s', (name) => {
      mountField({ template: `<dt-input ${name} description="Per room" type="number" step-buttons />` });

      expect(wrapper.find(LABEL).element.control).toBe(input());
    });

    it.each(['undefined', '\'\''])('keeps the label on the field with :id="%s"', (id) => {
      mountField({ attrs: `:id="${id}"` });

      expect(input().id).not.toBe('');
      expect(wrapper.find(LABEL).element.control).toBe(input());
    });
  });

  describe('Disabled states', () => {
    const disabled = () => buttons().map((button) => button.disabled);

    it.each([
      ['0', [true, false]],
      ['10', [false, true]],
      ['', [false, false]],
    ])('with value %o and 0 to 10, disables %o', async (value, expected) => {
      mountField({ attrs: 'min="0" max="10"', data: { value } });
      await nextTick();

      expect(disabled()).toEqual(expected);
    });

    it.each(['disabled', 'readonly'])('disables both on a %s field', async (attr) => {
      mountField({ attrs: attr });
      await nextTick();

      expect(disabled()).toEqual([true, true]);
    });

    it('follows typing, model changes and clearing', async () => {
      mountField({
        attrs: 'max="10"', slots: '<template #endIcon="{ clear }"><i data-qa="clear" @click="clear">x</i></template>',
      });

      input().value = '10';
      input().dispatchEvent(new Event('input'));
      await nextTick();
      expect(disabled()).toEqual([false, true]);

      wrapper.vm.value = '4';
      await nextTick();
      await nextTick();
      expect(disabled()).toEqual([false, false]);

    });

    it('re-enables plus when an uncontrolled field is cleared', async () => {
      mountField({
        template: `<dt-input type="number" label="Seats" max="10" step-buttons>
          <template #endIcon="{ clear }"><i data-qa="clear" @click="clear">x</i></template>
        </dt-input>`,
      });
      input().value = '10';
      input().dispatchEvent(new Event('input'));
      await nextTick();
      expect(disabled()).toEqual([false, true]);

      await wrapper.find('[data-qa="clear"]').trigger('click');
      await nextTick();

      expect(disabled()).toEqual([false, false]);
    });
  });

  describe('Pressing', () => {
    it('steps once for a click, with input, model and change in that order', async () => {
      mountField();

      await click(increase());

      expect(events).toEqual(['input:4', 'model:4', 'change:4']);
      expect(document.activeElement).toBe(input());
    });

    it('cancels mousedown, not pointerdown, so click-outside listeners still hear the press', () => {
      mountField();
      const heard = vi.fn();
      document.addEventListener('mousedown', heard, { once: true });

      const down = press(increase());

      expect(down.defaultPrevented).toBe(false);
      expect(heard).toHaveBeenCalledTimes(1);
      expect(heard.mock.calls[0][0].defaultPrevented).toBe(true);
    });

    // A disabled button sends no mouse events, so pointerdown is the only chance to keep focus
    it('cancels a mouse press on a disabled button and focuses the field', async () => {
      mountField({ attrs: 'max="3"' });
      await nextTick();

      expect(press(increase()).defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(input());
    });

    it.each([
      ['a window blur', () => window.dispatchEvent(new Event('blur'))],
      ['a lost release', () => pointer(window, 'pointermove', { buttons: 0 })],
      ['the prop turning off and on', async () => {
        wrapper.vm.buttons = false;
        await nextTick();
        wrapper.vm.buttons = true;
        await nextTick();
      }],
    ])('accepts a click with no pointer after %s interrupts a press', async (name, interrupt) => {
      mountField();
      press(increase());

      await interrupt();
      increase().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));

      expect(input().value).toBe('5');
    });

    // Releasing one of two held buttons sends a move and no pointerup
    it('ends a mouse press when the primary button lifts while another is held', async () => {
      mountField();
      press(increase());

      pointer(window, 'pointermove', { buttons: 4 });
      increase().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      await vi.advanceTimersByTimeAsync(1000);

      expect(input().value).toBe('4');
      expect(vi.getTimerCount()).toBe(0);
    });

    it('does not start on a mousedown with no pointerdown of its own', async () => {
      mountField();
      await click(increase());

      pointer(increase(), 'mousedown');
      await vi.advanceTimersByTimeAsync(1000);

      expect(input().value).toBe('4');
    });

    it('stops repeating after a listener blocks the page', async () => {
      mountField();
      // What alert() does: time passes inside the listener, and the release is lost
      input().addEventListener('input', () => vi.setSystemTime(Date.now() + 1000), { once: true });

      press(increase());
      await vi.advanceTimersByTimeAsync(2000);

      expect(input().value).toBe('4');
    });

    // A repeat can also run late while the button is still held, and that release still sends a click
    it('does not step again when the button is released after a late repeat', async () => {
      mountField();
      input().addEventListener('input', () => vi.setSystemTime(Date.now() + 1000), { once: true });
      press(increase());
      await vi.advanceTimersByTimeAsync(2000);

      release();
      increase().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));

      expect(input().value).toBe('4');
      expect(events.filter((event) => event.startsWith('change'))).toEqual(['change:4']);
    });

    it('keeps repeating through a long touch press that opens the context menu', async () => {
      mountField();
      press(increase(), { pointerType: 'touch' });
      await vi.advanceTimersByTimeAsync(400);

      increase().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      await vi.advanceTimersByTimeAsync(60);

      expect(input().value).toBe('5');
    });

    it('steps once for a click with no pointer press behind it', async () => {
      mountField();

      increase().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
      await nextTick();

      expect(events).toEqual(['input:4', 'model:4', 'change:4']);
    });

    it('does not step for the click that follows a release elsewhere', async () => {
      mountField();

      press(increase(), { pointerType: 'touch' });
      pointer(window, 'pointercancel', { pointerType: 'touch' });
      increase().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));

      expect(events).toEqual([]);
    });

    it('repeats after 400ms, every 60ms, and fires change once on release', async () => {
      mountField();
      const values = [];

      press(increase());
      for (const wait of [0, 399, 1, 59, 1, 60]) {
        await vi.advanceTimersByTimeAsync(wait);
        values.push(input().value);
      }
      release();

      expect(values).toEqual(['4', '4', '5', '5', '6', '7']);
      expect(events.filter((event) => event.startsWith('change'))).toEqual(['change:7']);
      expect(wrapper.vm.value).toBe('7');
    });

    const stops = {
      release: () => release(),
      cancel: () => pointer(window, 'pointercancel'),
      leave: () => pointer(increase(), 'pointerleave'),
      'window blur': () => window.dispatchEvent(new Event('blur')),
      'context menu': () => increase().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })),
      'a move with no button held': () => pointer(window, 'pointermove', { buttons: 0 }),
      'the field turning read-only': () => input().setAttribute('readonly', ''),
    };

    it.each(Object.keys(stops))('stops repeating on %s', async (name) => {
      mountField();
      press(increase());
      await vi.advanceTimersByTimeAsync(400);

      stops[name]();
      await vi.advanceTimersByTimeAsync(1000);

      expect(input().value).toBe('5');
      expect(vi.getTimerCount()).toBe(0);
    });

    it('stops at the limit', async () => {
      mountField({ attrs: 'max="5"' });

      press(increase());
      await vi.advanceTimersByTimeAsync(2000);

      expect(input().value).toBe('5');
      expect(vi.getTimerCount()).toBe(0);
      expect(events.filter((event) => event.startsWith('input'))).toHaveLength(2);
    });

    it.each([
      ['step-buttons turns off', { buttons: false }],
      ['the position changes', { buttons: 'split' }],
      ['the input is replaced by a textarea', { type: 'textarea' }],
    ])('ends the press with one change when %s', async (name, change) => {
      mountField();
      press(increase());

      Object.assign(wrapper.vm, change);
      await nextTick();
      await nextTick();
      await vi.advanceTimersByTimeAsync(1000);

      expect(events.filter((event) => event.startsWith('change'))).toEqual(['change:4']);
      // The model, since a textarea swapped in after mount shows no value with or without buttons
      expect(wrapper.vm.value).toBe('4');
      expect(vi.getTimerCount()).toBe(0);
    });

    it('emits nothing after it unmounts', async () => {
      mountField();
      press(increase());
      events.length = 0;

      wrapper.unmount();
      wrapper = undefined;
      await vi.advanceTimersByTimeAsync(1000);
      release();

      expect(events).toEqual([]);
      expect(vi.getTimerCount()).toBe(0);
    });

    // Alt+Tab and back with the button held: the release and its click arrive long after the blur
    it('adds no second step or change for a release after a window blur', async () => {
      mountField();
      press(increase());
      window.dispatchEvent(new Event('blur'));
      await vi.advanceTimersByTimeAsync(1000);

      release();
      const click = (detail) => increase().dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
      click(1);

      expect(events).toEqual(['input:4', 'model:4', 'change:4']);

      // Only that click is ignored
      await vi.advanceTimersByTimeAsync(1000);
      click(1);
      expect(events.at(-1)).toBe('change:5');
    });

    // The release never arrives, so nothing ignores the next click
    it('ignores no later click once another press follows a window blur with a lost release', async () => {
      mountField();
      press(increase());
      window.dispatchEvent(new Event('blur'));
      press(increase());
      release();
      await vi.advanceTimersByTimeAsync(1000);

      increase().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));

      expect(events.at(-1)).toBe('change:6');
    });

    it('leaves a second press as the only one running', async () => {
      mountField();
      press(increase(), { pointerId: 1 });
      press(decrease(), { pointerId: 2 });

      await vi.advanceTimersByTimeAsync(460);

      expect(input().value).toBe('1');
    });

    it.each([
      ['right button', { button: 2 }],
      ['ctrl click', { ctrlKey: true }],
    ])('ignores a %s', (name, init) => {
      mountField();

      press(increase(), init);

      expect(input().value).toBe('3');
    });
  });

  describe('Touch', () => {
    const touch = { pointerType: 'touch' };
    const over = (button) => vi.spyOn(button, 'getBoundingClientRect')
      .mockReturnValue({ left: 0, right: 20, top: 0, bottom: 20 });
    const inside = { ...touch, clientX: 10, clientY: 10 };

    it('steps on release without focusing the field', () => {
      mountField();
      over(increase());

      press(increase(), inside);
      expect(input().value).toBe('3');
      release(window, inside);
      // The mouse event a tap sends after it
      pointer(increase(), 'mousedown');

      expect(input().value).toBe('4');
      expect(document.activeElement).not.toBe(input());
      expect(events.filter((event) => event.startsWith('change'))).toEqual(['change:4']);
    });

    it.each([
      ['a scroll', () => pointer(window, 'pointercancel', touch)],
      ['a finger sliding off', async () => {
        pointer(window, 'pointermove', { ...touch, clientX: 10, clientY: 90 });
        await vi.advanceTimersByTimeAsync(1000);
        release(window, { ...touch, clientX: 10, clientY: 90 });
      }],
    ])('leaves the value alone for %s', async (name, gesture) => {
      mountField();
      over(increase());
      press(increase(), inside);

      await gesture();
      await vi.advanceTimersByTimeAsync(1000);

      expect(input().value).toBe('3');
      expect(events).toEqual([]);
    });
  });

  // A second finger lands on the other button, or the same one, before the first lifts
  describe('Overlapping taps', () => {
    const first = { pointerType: 'touch', pointerId: 1, clientX: 10, clientY: 10 };
    const second = { ...first, pointerId: 2 };
    const changes = () => events.filter((event) => event.startsWith('change'));
    const mountButtons = () => {
      mountField();
      buttons().forEach((button) => vi.spyOn(button, 'getBoundingClientRect')
        .mockReturnValue({ left: 0, right: 20, top: 0, bottom: 20 }));
    };
    // A touch pointer also leaves its button once it lifts
    const lift = (button, finger) => {
      release(window, finger);
      pointer(button, 'pointerleave', finger);
    };

    it('stops quietly when the first tap\'s input event removes the field', () => {
      mountButtons();
      const [minus, plus] = buttons();
      const errorHandler = vi.fn();
      wrapper.vm.$.appContext.config.errorHandler = errorHandler;
      input().addEventListener('input', () => {
        wrapper.unmount();
        wrapper = undefined;
      });

      press(minus, first);
      press(plus, second);

      expect(wrapper).toBeUndefined();
      expect(errorHandler).not.toHaveBeenCalled();
    });

    it.each([
      ['the other button', increase, ['change:2', 'change:3']],
      ['the same button', decrease, ['change:2', 'change:1']],
    ])('counts both taps on %s', (name, other, expected) => {
      mountButtons();
      press(decrease(), first);
      press(other(), second);

      lift(decrease(), first);
      lift(other(), second);

      expect(changes()).toEqual(expected);
    });

    it.each([
      ['scrolled', () => pointer(window, 'pointercancel', first)],
      ['slid off', () => pointer(window, 'pointermove', { ...first, clientY: 90 })],
    ])('does not count the first tap when that finger has already %s', (name, gesture) => {
      mountButtons();
      press(decrease(), first);
      gesture();
      press(increase(), second);

      lift(increase(), second);

      expect(changes()).toEqual(['change:4']);
    });
  });

  describe('Keeping the value', () => {
    const lengthValidation = `:current-length="2" :validate="{ length: { description: 'Two', max: 2, warn: 1, message: 'Long' } }"`;

    it('keeps a step on an uncontrolled field when focusing it re-renders', async () => {
      mountField({ template: `<dt-input type="number" label="Seats" step-buttons ${lengthValidation} />` });
      input().value = '4';

      press(increase());
      await nextTick();
      release();
      await nextTick();

      expect(input().value).toBe('5');
    });

    it('keeps an uncontrolled value, with its change, when the prop turns off mid-press', async () => {
      mountField({
        data: { value: undefined },
        template: `<dt-input type="number" label="Seats" :step-buttons="buttons" @change="log('change')" />`,
      });
      input().value = '3';
      press(increase());

      wrapper.vm.buttons = false;
      await nextTick();
      await nextTick();

      expect(input().value).toBe('4');
      expect(events).toEqual(['change:4']);
    });

    // A file input throws when given any value but ''
    it('drops an uncontrolled value when the type turns to file', async () => {
      mountField({ data: { value: undefined }, template: '<dt-input :type="type" step-buttons />' });
      await click(increase());

      wrapper.vm.type = 'file';
      await nextTick();
      await nextTick();

      expect(input().type).toBe('file');
      expect(input().value).toBe('');
      expect(buttons()).toHaveLength(0);
    });

    it('still follows a controlled value set from outside', async () => {
      mountField();
      await click(increase());

      wrapper.vm.value = '8';
      await nextTick();

      expect(input().value).toBe('8');
    });

    it('updates the model when a composition was left open', async () => {
      mountField();
      input().dispatchEvent(new Event('compositionstart'));

      await click(increase());

      expect(wrapper.vm.value).toBe('4');
    });
  });

  describe('A typed edit followed by a press', () => {
    const type = async (value) => {
      input().focus();
      input().value = value;
      input().dispatchEvent(new Event('input', { bubbles: true }));
      await nextTick();
    };
    // What Chromium and Firefox do on blur for the edit they still consider pending
    const nativeCommit = () => input().dispatchEvent(new Event('change', { bubbles: true }));
    const changes = () => events.filter((event) => event.startsWith('change'));

    it('drops the native change for the value already reported', async () => {
      mountField();
      await type('5');
      await click(increase());
      await click(increase());

      nativeCommit();

      expect(changes()).toEqual(['change:6', 'change:7']);
    });

    it('lets the next typed edit commit, even back to the same value', async () => {
      mountField();
      await type('5');
      await click(increase());

      await type('9');
      await type('6');
      nativeCommit();

      expect(changes()).toEqual(['change:6', 'change:6']);
    });

    it('fires change for a press after the parent sets a value', async () => {
      mountField();
      await type('5');
      await click(increase());

      wrapper.vm.value = '35';
      await nextTick();
      await click(increase());

      expect(changes()).toEqual(['change:6', 'change:36']);
    });

    it('works inside a shadow root', async () => {
      const host = document.body.appendChild(document.createElement('div'));
      const target = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
      const atHost = vi.fn();
      host.addEventListener('input', atHost);
      mountField({ attachTo: target, attrs: 'max="6"' });
      await type('5');
      atHost.mockClear();

      await click(increase());
      nativeCommit();

      expect(atHost).toHaveBeenCalledTimes(1);
      expect(changes()).toEqual(['change:6']);
      expect(increase().disabled).toBe(true);
    });

    it.each(['the document', 'a shadow root'])('re-enables the buttons after a form reset in %s', async (root) => {
      const target = document.body.appendChild(document.createElement('div'));
      const attachTo = root === 'a shadow root'
        ? target.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'))
        : target;
      mountField({ attachTo, template: '<form><dt-input type="number" label="Seats" max="3" value="2" step-buttons /></form>' });
      await click(increase());

      wrapper.element.reset();
      await vi.advanceTimersByTimeAsync(0);
      await nextTick();

      expect(input().value).toBe('2');
      expect(increase().disabled).toBe(false);
    });
  });
});
