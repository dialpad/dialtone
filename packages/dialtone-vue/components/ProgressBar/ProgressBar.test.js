import { mount } from '@vue/test-utils';
import DtProgressBar from './ProgressBar.vue';

const MISSING_NAME_WARNING = '[Dialtone] DtProgressBar: provide aria-label or aria-labelledby for accessibility.';

const baseProps = { ariaLabel: 'Upload progress' };

let mockProps = {};
let mockAttrs = {};

describe('DtProgressBar Tests', () => {
  let wrapper;
  let bar;

  const updateWrapper = () => {
    wrapper = mount(DtProgressBar, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...mockAttrs },
    });
    bar = wrapper.find('[data-qa="dt-progress-bar"]');
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockAttrs = {};
    vi.restoreAllMocks();
  });

  describe('Presentation Tests', () => {
    describe('When value is between 0 and the bar thickness', () => {
      beforeEach(() => {
        mockProps = { value: 1.5 };
        updateWrapper();
      });

      it('sets the value and the minimum-fill class', () => {
        expect(bar.element.style.getPropertyValue('--progress-bar-value')).toBe('1.5%');
        expect(bar.classes()).toContain('d-progress-bar--has-value');
      });

      it('reports the real value', () => {
        expect(bar.attributes('aria-valuenow')).toBe('1.5');
      });
    });

    describe('When value is just below 100', () => {
      beforeEach(() => {
        mockProps = { value: 99.5 };
        updateWrapper();
      });

      it('keeps a thickness-wide piece of track rather than filling it', () => {
        expect(bar.classes()).toContain('d-progress-bar--has-value');
        expect(bar.classes()).not.toContain('d-progress-bar--complete');
      });
    });

    describe('When value is 100', () => {
      beforeEach(() => {
        mockProps = { value: 100 };
        updateWrapper();
      });

      it('fills the whole track', () => {
        expect(bar.classes()).toContain('d-progress-bar--complete');
      });
    });

    describe('When value is 0', () => {
      it('renders no fill', () => {
        expect(bar.element.style.getPropertyValue('--progress-bar-value')).toBe('');
        expect(bar.classes()).not.toContain('d-progress-bar--has-value');
      });
    });

    describe('When indeterminate', () => {
      beforeEach(() => {
        mockProps = { value: 100, indeterminate: true };
        updateWrapper();
      });

      it('leaves the value to the indeterminate class', () => {
        expect(bar.classes()).toContain('d-progress-bar--indeterminate');
        expect(bar.classes()).not.toContain('d-progress-bar--has-value');
        expect(bar.classes()).not.toContain('d-progress-bar--complete');
        expect(bar.element.style.getPropertyValue('--progress-bar-value')).toBe('');
      });
    });

    describe('When size is not set', () => {
      it('uses size 200', () => {
        expect(bar.classes()).toContain('d-progress-bar--size-200');
      });
    });

    describe('When size is set', () => {
      it.each([100, 200, 300, 400])('applies the class for size %s', (size) => {
        mockProps = { size };
        updateWrapper();

        expect(bar.classes()).toContain(`d-progress-bar--size-${size}`);
      });
    });

    describe('When kind is set', () => {
      beforeEach(() => {
        mockProps = { kind: 'warning' };
        updateWrapper();
      });

      it('applies the kind class', () => {
        expect(bar.classes()).toContain('d-progress-bar--warning');
      });
    });

    describe('When rounded is not set', () => {
      it('keeps the rounded ends', () => {
        expect(bar.classes()).not.toContain('d-progress-bar--not-rounded');
      });
    });

    describe('When rounded is false', () => {
      beforeEach(() => {
        mockProps = { rounded: false };
        updateWrapper();
      });

      it('applies the not-rounded class', () => {
        expect(bar.classes()).toContain('d-progress-bar--not-rounded');
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('When determinate', () => {
      beforeEach(() => {
        mockProps = { value: 40 };
        updateWrapper();
      });

      it('exposes a named progressbar with min 0, max 100 and the current value', () => {
        expect(bar.attributes()).toMatchObject({
          role: 'progressbar',
          'aria-label': 'Upload progress',
          'aria-valuemin': '0',
          'aria-valuemax': '100',
          'aria-valuenow': '40',
        });
      });
    });

    describe('When indeterminate', () => {
      beforeEach(() => {
        mockProps = { value: 40, indeterminate: true };
        updateWrapper();
      });

      it('omits aria-valuenow but keeps min and max', () => {
        expect(bar.attributes('aria-valuenow')).toBeUndefined();
        expect(bar.attributes('aria-valuemin')).toBe('0');
        expect(bar.attributes('aria-valuemax')).toBe('100');
      });
    });
  });

  describe('Validation Tests', () => {
    let info;

    beforeEach(() => {
      info = vi.spyOn(console, 'info').mockImplementation(() => {});
    });

    describe('When neither aria-label nor aria-labelledby is given', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined };
        updateWrapper();
      });

      it('warns', () => {
        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    describe('When aria-labelledby names the bar', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined };
        mockAttrs = { 'aria-labelledby': 'upload-label' };
        updateWrapper();
      });

      it('does not warn', () => {
        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When aria-labelledby is removed after mount', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined };
        mockAttrs = { 'aria-labelledby': 'upload-label' };
        updateWrapper();
      });

      it('warns', async () => {
        await wrapper.setProps({ 'aria-labelledby': undefined });
        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    describe('When aria-label is only whitespace', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: '  ' };
        updateWrapper();
      });

      it('warns', () => {
        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    describe('When aria-labelledby is only whitespace', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined };
        mockAttrs = { 'aria-labelledby': ' ' };
        updateWrapper();
      });

      it('warns', () => {
        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    describe('When aria-label is not a string', () => {
      beforeEach(() => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockProps = { ariaLabel: false };
        updateWrapper();
      });

      it('still mounts', () => {
        expect(bar.attributes('role')).toBe('progressbar');
      });
    });

    describe('When value is outside 0 to 100', () => {
      it.each([
        [150, '100', '100%'],
        [-10, '0', ''],
      ])('warns and clamps %s for the fill and aria-valuenow', (value, valueNow, fill) => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockProps = { value };
        updateWrapper();

        expect(warn.mock.calls.flat().join(' ')).toContain('Invalid prop: custom validator check failed for prop "value"');
        expect(bar.attributes('aria-valuenow')).toBe(valueNow);
        expect(bar.element.style.getPropertyValue('--progress-bar-value')).toBe(fill);
      });
    });

    describe('When size is not a supported value', () => {
      it('warns', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockProps = { size: 500 };
        updateWrapper();

        expect(warn.mock.calls.flat().join(' ')).toContain('Invalid prop: custom validator check failed for prop "size"');
      });
    });

    describe('When aria-label is given', () => {
      beforeEach(() => {
        updateWrapper();
      });

      it('does not warn', () => {
        expect(info).not.toHaveBeenCalled();
      });
    });
  });
});
