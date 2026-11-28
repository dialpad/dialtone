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
    describe('When progress is between 0 and the bar thickness', () => {
      beforeEach(() => {
        mockProps = { progress: 1.5 };
        updateWrapper();
      });

      it('fills at least as wide as the bar is thick', () => {
        expect(bar.element.style.getPropertyValue('--progress-bar-value'))
          .toBe('max(var(--progress-bar-thickness, var(--dt-size-border-300)), 1.5%)');
      });

      it('reports the real value', () => {
        expect(bar.attributes('aria-valuenow')).toBe('1.5');
      });
    });

    describe('When progress is 0', () => {
      it('renders no fill', () => {
        expect(bar.element.style.getPropertyValue('--progress-bar-value')).toBe('0%');
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('When determinate', () => {
      beforeEach(() => {
        mockProps = { progress: 40 };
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
        mockProps = { progress: 40, indeterminate: true };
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
