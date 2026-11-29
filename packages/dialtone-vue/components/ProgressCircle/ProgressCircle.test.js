import { mount } from '@vue/test-utils';
import DtProgressCircle from './ProgressCircle.vue';
import { PROGRESS_CIRCLE_SIZES, PROGRESS_CIRCLE_SIZE_DEFAULT, PROGRESS_CIRCLE_KINDS } from './ProgressCircleConstants';

const MISSING_NAME_WARNING = '[Dialtone] DtProgressCircle: provide aria-label or aria-labelledby for accessibility.';

const baseProps = { ariaLabel: 'Upload progress' };
let mockProps = {};
let mockAttrs = {};

describe('DtProgressCircle Tests', () => {
  let wrapper;
  let progressCircle;

  const updateWrapper = () => {
    wrapper = mount(DtProgressCircle, {
      props: { ...baseProps, ...mockProps },
      attrs: mockAttrs,
      attachTo: document.body,
    });
    progressCircle = wrapper.find('[data-qa="dt-progress-circle"]');
  };

  beforeEach(() => { updateWrapper(); });
  afterEach(() => { mockProps = {}; mockAttrs = {}; wrapper?.unmount(); vi.restoreAllMocks(); });

  describe('Presentation Tests', () => {
    it('should render', () => { expect(progressCircle.exists()).toBe(true); });

    describe('When value is 0 (default)', () => {
      it('has aria-valuenow 0', () => { expect(progressCircle.attributes('aria-valuenow')).toBe('0'); });
    });

    describe('When value is 50', () => {
      beforeEach(() => { mockProps = { value: 50 }; updateWrapper(); });
      it('has aria-valuenow 50', () => { expect(progressCircle.attributes('aria-valuenow')).toBe('50'); });
    });

    describe('When value is 100', () => {
      beforeEach(() => { mockProps = { value: 100 }; updateWrapper(); });
      it('has aria-valuenow 100', () => { expect(progressCircle.attributes('aria-valuenow')).toBe('100'); });
    });

    describe('When value is below minimum visual threshold (1–4)', () => {
      beforeEach(() => { mockProps = { value: 2 }; updateWrapper(); });

      it('has aria-valuenow reflecting the real value', () => {
        expect(progressCircle.attributes('aria-valuenow')).toBe('2');
      });

      it('renders the same fill as value 5', () => {
        const smallStyle = wrapper.find('.d-progress-circle__bar').attributes('style');

        mockProps = { value: 5 };
        updateWrapper();
        const fiveStyle = wrapper.find('.d-progress-circle__bar').attributes('style');

        expect(smallStyle).toBe(fiveStyle);
      });
    });
  });

  describe('When indeterminate', () => {
    beforeEach(() => { mockProps = { indeterminate: true, value: 40 }; updateWrapper(); });

    it('omits aria-valuenow', () => { expect(progressCircle.attributes('aria-valuenow')).toBeUndefined(); });

    it('keeps aria-valuemin and aria-valuemax', () => {
      expect(progressCircle.attributes('aria-valuemin')).toBe('0');
      expect(progressCircle.attributes('aria-valuemax')).toBe('100');
    });

    it('applies the indeterminate class', () => {
      expect(progressCircle.classes()).toContain('d-progress-circle--indeterminate');
    });
  });

  describe('Deprecated progress prop', () => {
    const DEPRECATION_WARNING = '[Dialtone] DtProgressCircle: progress is deprecated; use value.';
    let info;

    beforeEach(() => { info = vi.spyOn(console, 'info').mockImplementation(() => {}); });

    describe('When only progress is given', () => {
      beforeEach(() => { mockProps = { progress: 40 }; updateWrapper(); });

      it('still sets the value', () => { expect(progressCircle.attributes('aria-valuenow')).toBe('40'); });

      it('warns once, even when it is removed and given again', async () => {
        await wrapper.setProps({ progress: undefined });
        await wrapper.setProps({ progress: 60 });
        expect(info.mock.calls.filter(([m]) => m === DEPRECATION_WARNING)).toHaveLength(1);
      });
    });

    describe('When value and progress are both given', () => {
      beforeEach(() => { mockProps = { value: 30, progress: 70 }; updateWrapper(); });
      it('uses value', () => { expect(progressCircle.attributes('aria-valuenow')).toBe('30'); });
    });

    describe('When only value is given', () => {
      beforeEach(() => { mockProps = { value: 40 }; updateWrapper(); });
      it('does not warn', () => { expect(info).not.toHaveBeenCalledWith(DEPRECATION_WARNING); });
    });
  });

  describe('Size Tests', () => {
    it('applies default size class', () => {
      expect(progressCircle.classes()).toContain(PROGRESS_CIRCLE_SIZES[PROGRESS_CIRCLE_SIZE_DEFAULT]);
    });

    describe('When size is 200', () => {
      beforeEach(() => { mockProps = { size: '200' }; updateWrapper(); });
      it('applies size-200 class', () => {
        expect(progressCircle.classes()).toContain(PROGRESS_CIRCLE_SIZES[200]);
      });
    });
  });

  describe('Kind Tests', () => {
    it('applies no extra class for default kind', () => {
      expect(progressCircle.classes()).not.toContain(PROGRESS_CIRCLE_KINDS.brand);
      expect(progressCircle.classes()).not.toContain(PROGRESS_CIRCLE_KINDS.critical);
    });

    describe('When kind is brand', () => {
      beforeEach(() => { mockProps = { kind: 'brand' }; updateWrapper(); });
      it('applies brand class', () => {
        expect(progressCircle.classes()).toContain(PROGRESS_CIRCLE_KINDS.brand);
      });
    });

    describe('When kind is critical', () => {
      beforeEach(() => { mockProps = { kind: 'critical' }; updateWrapper(); });
      it('applies critical class', () => {
        expect(progressCircle.classes()).toContain(PROGRESS_CIRCLE_KINDS.critical);
      });
    });

    describe('When kind is ai', () => {
      beforeEach(() => { mockProps = { kind: 'ai', value: 50 }; updateWrapper(); });
      it('applies ai class', () => {
        expect(progressCircle.classes()).toContain(PROGRESS_CIRCLE_KINDS.ai);
      });

      it('renders an SVG gradient', () => {
        expect(wrapper.find('linearGradient').exists()).toBe(true);
      });

      it('applies gradient stroke to fill path', () => {
        const fillPath = wrapper.find('.d-progress-circle__shape--fill');
        expect(fillPath.attributes('style')).toContain('url(#progress-circle-ai-gradient-');
      });
    });
  });

  describe('Accessibility Tests', () => {
    it('has role="progressbar"', () => { expect(progressCircle.attributes('role')).toBe('progressbar'); });
    it('has aria-valuemin="0"', () => { expect(progressCircle.attributes('aria-valuemin')).toBe('0'); });
    it('has aria-valuemax="100"', () => { expect(progressCircle.attributes('aria-valuemax')).toBe('100'); });
    it('applies ariaLabel prop', () => { expect(progressCircle.attributes('aria-label')).toBe('Upload progress'); });

    describe('When aria-labelledby is given', () => {
      beforeEach(() => { mockProps = { ariaLabel: undefined }; mockAttrs = { 'aria-labelledby': 'upload-label' }; updateWrapper(); });
      it('lands on the progressbar element', () => {
        expect(progressCircle.attributes('aria-labelledby')).toBe('upload-label');
      });
    });
  });

  describe('Validation Tests', () => {
    let info;

    beforeEach(() => { info = vi.spyOn(console, 'info').mockImplementation(() => {}); });

    describe('When neither aria-label nor aria-labelledby is given', () => {
      beforeEach(() => { mockProps = { ariaLabel: undefined }; updateWrapper(); });
      it('warns', () => { expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING); });
    });

    describe('When aria-label is only whitespace', () => {
      beforeEach(() => { mockProps = { ariaLabel: '  ' }; updateWrapper(); });
      it('warns', () => { expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING); });
    });

    describe('When value is out of range', () => {
      it.each([
        [150, '100', 100],
        [-10, '0', 0],
      ])('warns and clamps %s for the visuals and aria-valuenow', (value, valueNow, clamped) => {
        mockProps = { value: clamped };
        updateWrapper();
        const clampedSvg = wrapper.find('.d-progress-circle__bar').html();

        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockProps = { value };
        updateWrapper();

        expect(warn.mock.calls.flat().join(' ')).toContain('Invalid prop: custom validator check failed for prop "value"');
        expect(progressCircle.attributes('aria-valuenow')).toBe(valueNow);
        expect(wrapper.find('.d-progress-circle__bar').html()).toBe(clampedSvg);
      });
    });

    describe('When aria-label is given', () => {
      beforeEach(() => { updateWrapper(); });
      it('does not warn', () => { expect(info).not.toHaveBeenCalled(); });
    });

    describe('When aria-labelledby is given', () => {
      beforeEach(() => { mockProps = { ariaLabel: undefined }; mockAttrs = { 'aria-labelledby': 'upload-label' }; updateWrapper(); });
      it('does not warn', () => { expect(info).not.toHaveBeenCalled(); });
    });
  });
});
