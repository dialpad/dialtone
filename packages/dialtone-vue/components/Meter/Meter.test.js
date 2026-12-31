import { mount } from '@vue/test-utils';
import DtMeter from './Meter.vue';

const MISSING_NAME_WARNING = '[Dialtone] DtMeter: provide aria-label or aria-labelledby for accessibility.';

const baseProps = { ariaLabel: 'Microphone level', value: 40 };

let mockProps = {};
let mockAttrs = {};

describe('DtMeter Tests', () => {
  let wrapper;
  let info;
  let warn;

  const updateWrapper = () => {
    wrapper = mount(DtMeter, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...mockAttrs },
    });
  };

  const pieces = () => wrapper.findAll('[data-qa^="dt-meter-segment"]').length;
  const lit = () => wrapper.findAll('[data-qa="dt-meter-segment-lit"]').length;
  const fill = () => wrapper.element.style.getPropertyValue('--meter-value');

  beforeEach(() => {
    info = vi.spyOn(console, 'info').mockImplementation(() => {});
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    mockProps = {};
    mockAttrs = {};
    vi.restoreAllMocks();
  });

  describe('Presentation Tests', () => {
    it('draws one solid bar filled to the value within the range', () => {
      mockProps = { min: 20, max: 60, value: 30 };
      updateWrapper();

      expect(wrapper.find('[data-qa="dt-meter-track"]').exists()).toBe(true);
      expect(pieces()).toBe(0);
      expect(fill()).toBe('25%');
    });

    it('draws separate pieces instead of the bar when segments is set', () => {
      mockProps = { segments: 5 };
      updateWrapper();

      expect(pieces()).toBe(5);
      expect(wrapper.find('[data-qa="dt-meter-track"]').exists()).toBe(false);
    });

    it.each([
      [0, 0],
      [1, 1],
      [54, 5],
      [55, 6],
      [99, 9],
      [100, 10],
    ])('lights the right number of 10 pieces at %s of 100', (value, expected) => {
      mockProps = { value, segments: 10 };
      updateWrapper();

      expect(lit()).toBe(expected);
    });

    it('counts the lit pieces from min, not from zero', () => {
      mockProps = { min: 50, max: 100, value: 50, segments: 4 };
      updateWrapper();

      expect(lit()).toBe(0);
    });

    it.each([
      [0, false, false],
      [1, true, false],
      [99, true, false],
      [100, true, true],
    ])('marks the solid bar as filled or complete at %s of 100', (value, hasValue, complete) => {
      mockProps = { value };
      updateWrapper();

      expect(wrapper.classes('d-meter--has-value')).toBe(hasValue);
      expect(wrapper.classes('d-meter--complete')).toBe(complete);
    });

    it('applies the kind and size classes', () => {
      mockProps = { kind: 'warning', size: 400 };
      updateWrapper();

      expect(wrapper.classes()).toEqual(expect.arrayContaining(['d-meter--warning', 'd-meter--size-400']));
    });

    it.each([1, 2.5, Infinity])('draws the solid bar for %s segments', (segments) => {
      mockProps = { segments };
      updateWrapper();

      expect(pieces()).toBe(0);
      expect(fill()).toBe('40%');
    });

    it('follows a new value', async () => {
      mockProps = { value: 0, segments: 4 };
      updateWrapper();

      await wrapper.setProps({ value: 75 });

      expect(lit()).toBe(3);
      expect(wrapper.attributes('aria-valuenow')).toBe('75');
    });
  });

  describe('Accessibility Tests', () => {
    it('exposes one named meter with the real value and passes aria-valuetext through', () => {
      mockProps = { min: 0, max: 9, value: 6, segments: 9 };
      mockAttrs = { 'aria-valuetext': 'Good' };
      updateWrapper();

      expect(wrapper.attributes()).toMatchObject({
        role: 'meter',
        'aria-label': 'Microphone level',
        'aria-valuemin': '0',
        'aria-valuemax': '9',
        'aria-valuenow': '6',
        'aria-valuetext': 'Good',
      });
      // The pieces are decoration, so nothing inside has its own role or value.
      expect(wrapper.element.querySelectorAll('[role], [aria-label], [aria-valuenow]')).toHaveLength(0);
    });
  });

  describe('Validation Tests', () => {
    it.each([
      [150, '100', '100%'],
      [-10, '0', ''],
      [NaN, '0', ''],
      [undefined, '0', ''],
      [Infinity, '100', '100%'],
    ])('warns and clamps a value of %s', (value, valueNow, expectedFill) => {
      mockProps = { value };
      updateWrapper();

      expect(warn.mock.calls.flat().join(' ')).toContain(`DtMeter: value ${value} is outside 0 to 100`);
      expect(wrapper.attributes('aria-valuenow')).toBe(valueNow);
      expect(fill()).toBe(expectedFill);
    });

    it.each([
      ['max equals min', { min: 0, max: 0 }, '0'],
      ['max is below min', { min: 10, max: 5 }, '10'],
      ['min is NaN', { min: NaN, max: 100 }, '0'],
      ['min is infinite', { min: -Infinity, max: 100 }, '0'],
      ['max is NaN', { min: 0, max: NaN }, '0'],
      ['max is infinite', { min: 20, max: Infinity }, '20'],
    ])('warns and shows an empty meter with finite numbers when %s', (_, range, limit) => {
      mockProps = { ...range, value: 40, segments: 4 };
      updateWrapper();

      expect(warn.mock.calls.flat().join(' ')).toContain('max must be greater than min');
      expect(lit()).toBe(0);
      expect(wrapper.attributes()).toMatchObject({
        'aria-valuemin': limit,
        'aria-valuemax': limit,
        'aria-valuenow': limit,
      });
    });

    it('shows an empty meter for a null value when 0 is above min', () => {
      mockProps = { value: null, min: -10, max: 10, segments: 4 };
      updateWrapper();

      expect(lit()).toBe(0);
      expect(wrapper.attributes('aria-valuenow')).toBe('-10');
    });

    it('does not warn for a value inside the range', () => {
      updateWrapper();

      expect(warn).not.toHaveBeenCalled();
      expect(info).not.toHaveBeenCalled();
    });

    it('warns when neither aria-label nor aria-labelledby is given', () => {
      mockProps = { ariaLabel: undefined };
      updateWrapper();

      expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
    });

    it('accepts aria-labelledby as the name', () => {
      mockProps = { ariaLabel: undefined };
      mockAttrs = { 'aria-labelledby': 'level-label' };
      updateWrapper();

      expect(info).not.toHaveBeenCalled();
    });
  });
});
