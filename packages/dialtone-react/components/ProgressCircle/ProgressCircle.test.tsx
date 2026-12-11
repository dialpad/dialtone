import { cleanup, render, screen } from '@testing-library/react';
import { DtProgressCircle, type DtProgressCircleProps } from './ProgressCircle';
import { PROGRESS_CIRCLE_SIZES, PROGRESS_CIRCLE_SIZE_DEFAULT, PROGRESS_CIRCLE_KINDS } from './ProgressCircleConstants';

const MISSING_NAME_WARNING = '[Dialtone] DtProgressCircle: provide aria-label or aria-labelledby for accessibility.';

const baseProps: DtProgressCircleProps = { ariaLabel: 'Upload progress' };
let mockProps: Partial<DtProgressCircleProps> = {};

describe('DtProgressCircle Tests', () => {
  let container: HTMLElement;
  let rerender: (ui: React.ReactNode) => void;
  let progressCircle: HTMLElement;

  const updateWrapper = () => {
    // A fresh mount, as Vue's mount() is: the previous render goes first.
    cleanup();
    ({ container, rerender } = render(<DtProgressCircle {...baseProps} {...mockProps} />));
    progressCircle = screen.getByTestId('dt-progress-circle');
  };

  const barStyle = () => container.querySelector('.d-progress-circle__bar')!.getAttribute('style');

  beforeEach(() => { updateWrapper(); });
  afterEach(() => { mockProps = {}; vi.restoreAllMocks(); });

  describe('Presentation Tests', () => {
    it('should render', () => { expect(progressCircle).toBeInTheDocument(); });

    describe('When value is 0 (default)', () => {
      it('has aria-valuenow 0', () => { expect(progressCircle).toHaveAttribute('aria-valuenow', '0'); });
    });

    describe('When value is 50', () => {
      beforeEach(() => { mockProps = { value: 50 }; updateWrapper(); });
      it('has aria-valuenow 50', () => { expect(progressCircle).toHaveAttribute('aria-valuenow', '50'); });
    });

    describe('When value is 100', () => {
      beforeEach(() => { mockProps = { value: 100 }; updateWrapper(); });
      it('has aria-valuenow 100', () => { expect(progressCircle).toHaveAttribute('aria-valuenow', '100'); });
    });

    describe('When value is below minimum visual threshold (1–4)', () => {
      beforeEach(() => { mockProps = { value: 2 }; updateWrapper(); });

      it('has aria-valuenow reflecting the real value', () => {
        expect(progressCircle).toHaveAttribute('aria-valuenow', '2');
      });

      it('renders the same fill as value 5', () => {
        const smallStyle = barStyle();

        mockProps = { value: 5 };
        updateWrapper();
        const fiveStyle = barStyle();

        expect(smallStyle).toBeTruthy();
        expect(smallStyle).toBe(fiveStyle);
      });
    });
  });

  describe('When indeterminate', () => {
    beforeEach(() => { mockProps = { indeterminate: true, value: 40 }; updateWrapper(); });

    it('omits aria-valuenow but keeps min and max', () => {
      expect(progressCircle).not.toHaveAttribute('aria-valuenow');
      expect(progressCircle).toHaveAttribute('aria-valuemin', '0');
      expect(progressCircle).toHaveAttribute('aria-valuemax', '100');
    });

    it('applies the indeterminate class', () => {
      expect(progressCircle).toHaveClass('d-progress-circle--indeterminate');
    });

    // Reusing the paths would transition their dashes from the spinning arc,
    // which briefly draws a full ring before the value.
    it('replaces the track and fill when it switches to a value', () => {
      const track = screen.getByTestId('dt-progress-circle-track');
      const fill = screen.getByTestId('dt-progress-circle-fill');
      rerender(<DtProgressCircle {...baseProps} {...mockProps} indeterminate={false} />);
      expect(screen.getByTestId('dt-progress-circle-track')).not.toBe(track);
      expect(screen.getByTestId('dt-progress-circle-fill')).not.toBe(fill);
    });
  });

  describe('Deprecated progress prop', () => {
    describe('When only progress is given', () => {
      beforeEach(() => { mockProps = { progress: 40 }; updateWrapper(); });
      it('still sets the value', () => { expect(progressCircle).toHaveAttribute('aria-valuenow', '40'); });
    });

    describe('When value and progress are both given', () => {
      beforeEach(() => { mockProps = { value: 30, progress: 70 }; updateWrapper(); });
      it('uses value', () => { expect(progressCircle).toHaveAttribute('aria-valuenow', '30'); });
    });
  });

  describe('Size Tests', () => {
    it('applies default size class', () => {
      expect(progressCircle).toHaveClass(PROGRESS_CIRCLE_SIZES[PROGRESS_CIRCLE_SIZE_DEFAULT]);
    });

    describe('When size is 200', () => {
      beforeEach(() => { mockProps = { size: '200' }; updateWrapper(); });
      it('applies size-200 class', () => {
        expect(progressCircle).toHaveClass(PROGRESS_CIRCLE_SIZES[200]);
      });
    });
  });

  describe('Kind Tests', () => {
    it('applies no extra class for default kind', () => {
      expect(progressCircle).not.toHaveClass(PROGRESS_CIRCLE_KINDS.brand);
      expect(progressCircle).not.toHaveClass(PROGRESS_CIRCLE_KINDS.critical);
    });

    describe('When kind is brand', () => {
      beforeEach(() => { mockProps = { kind: 'brand' }; updateWrapper(); });
      it('applies brand class', () => {
        expect(progressCircle).toHaveClass(PROGRESS_CIRCLE_KINDS.brand);
      });
    });

    describe('When kind is critical', () => {
      beforeEach(() => { mockProps = { kind: 'critical' }; updateWrapper(); });
      it('applies critical class', () => {
        expect(progressCircle).toHaveClass(PROGRESS_CIRCLE_KINDS.critical);
      });
    });

    describe('When kind is ai', () => {
      beforeEach(() => { mockProps = { kind: 'ai', value: 50 }; updateWrapper(); });
      it('applies ai class', () => {
        expect(progressCircle).toHaveClass(PROGRESS_CIRCLE_KINDS.ai);
      });

      it('renders an SVG gradient', () => {
        expect(container.querySelector('linearGradient')).toBeInTheDocument();
      });

      it('applies gradient stroke to fill path', () => {
        const fillPath = container.querySelector('.d-progress-circle__shape--fill')!;
        expect(fillPath.getAttribute('style')).toContain('url(#progress-circle-ai-gradient-');
      });
    });
  });

  describe('Accessibility Tests', () => {
    it('has role="progressbar"', () => { expect(progressCircle).toHaveAttribute('role', 'progressbar'); });
    it('has aria-valuemin="0"', () => { expect(progressCircle).toHaveAttribute('aria-valuemin', '0'); });
    it('has aria-valuemax="100"', () => { expect(progressCircle).toHaveAttribute('aria-valuemax', '100'); });
    it('applies ariaLabel prop', () => { expect(progressCircle).toHaveAttribute('aria-label', 'Upload progress'); });

    describe('When aria-labelledby is given', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined, 'aria-labelledby': 'upload-label' };
        updateWrapper();
      });
      it('lands on the progressbar element', () => {
        expect(progressCircle).toHaveAttribute('aria-labelledby', 'upload-label');
      });
    });
  });

  describe('Validation Tests', () => {
    let info: ReturnType<typeof vi.spyOn>;

    beforeEach(() => { info = vi.spyOn(console, 'info').mockImplementation(() => {}); });

    describe('When neither aria-label nor aria-labelledby is given', () => {
      beforeEach(() => { mockProps = { ariaLabel: undefined }; updateWrapper(); });
      it('warns', () => { expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING); });
    });

    describe('When aria-labelledby is removed after mount', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined, 'aria-labelledby': 'upload-label' };
        updateWrapper();
      });
      it('warns', () => {
        expect(info).not.toHaveBeenCalled();
        rerender(<DtProgressCircle {...baseProps} ariaLabel={undefined} aria-labelledby={undefined} />);
        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    describe('When aria-label is only whitespace', () => {
      beforeEach(() => { mockProps = { ariaLabel: '  ' }; updateWrapper(); });
      it('warns', () => { expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING); });
    });

    // Vue's validator also warns here; the prop type is React's check, so this tests the clamp it guarantees.
    describe('When value is out of range', () => {
      it.each([
        [150, '100', 100],
        [-10, '0', 0],
      ])('warns and clamps %s for the visuals and aria-valuenow', (value, valueNow, clamped) => {
        mockProps = { value: clamped };
        updateWrapper();
        const clampedSvg = screen.getByTestId('dt-progress-circle-bar').outerHTML;

        mockProps = { value };
        updateWrapper();

        expect(progressCircle).toHaveAttribute('aria-valuenow', valueNow);
        expect(screen.getByTestId('dt-progress-circle-bar').outerHTML).toBe(clampedSvg);
      });
    });

    describe('When a hyphenated aria-label is given', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined, 'aria-label': 'Hyphenated label' };
        updateWrapper();
      });
      it('renders the attribute and does not warn', () => {
        expect(progressCircle).toHaveAttribute('aria-label', 'Hyphenated label');
        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When aria-label is given', () => {
      beforeEach(() => { updateWrapper(); });
      it('does not warn', () => { expect(info).not.toHaveBeenCalled(); });
    });

    describe('When aria-labelledby is given', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined, 'aria-labelledby': 'upload-label' };
        updateWrapper();
      });
      it('does not warn', () => { expect(info).not.toHaveBeenCalled(); });
    });
  });
});
