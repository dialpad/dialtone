import { cleanup, render, screen } from '@testing-library/react';
import { DtProgressBar, type DtProgressBarProps } from './ProgressBar';

const MISSING_NAME_WARNING = '[Dialtone] DtProgressBar: provide aria-label or aria-labelledby for accessibility.';

const baseProps: DtProgressBarProps = { ariaLabel: 'Upload progress' };

let mockProps: Partial<DtProgressBarProps> = {};

describe('DtProgressBar Tests', () => {
  let rerender: (ui: React.ReactNode) => void;
  let bar: HTMLElement;

  const updateWrapper = () => {
    // A fresh mount, as Vue's mount() is: the previous render goes first.
    cleanup();
    ({ rerender } = render(<DtProgressBar {...baseProps} {...mockProps} />));
    bar = screen.getByTestId('dt-progress-bar');
  };

  const fillValue = () => bar.style.getPropertyValue('--progress-bar-value');

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    vi.restoreAllMocks();
  });

  describe('Presentation Tests', () => {
    describe('When value is between 0 and the bar thickness', () => {
      beforeEach(() => {
        mockProps = { value: 1.5 };
        updateWrapper();
      });

      it('sets the value and the minimum-fill class', () => {
        expect(fillValue()).toBe('1.5%');
        expect(bar).toHaveClass('d-progress-bar--has-value');
      });

      it('reports the real value', () => {
        expect(bar).toHaveAttribute('aria-valuenow', '1.5');
      });
    });

    describe('When value is just below 100', () => {
      beforeEach(() => {
        mockProps = { value: 99.5 };
        updateWrapper();
      });

      it('keeps a thickness-wide piece of track rather than filling it', () => {
        expect(bar).toHaveClass('d-progress-bar--has-value');
        expect(bar).not.toHaveClass('d-progress-bar--complete');
      });
    });

    describe('When value is 100', () => {
      beforeEach(() => {
        mockProps = { value: 100 };
        updateWrapper();
      });

      it('fills the whole track', () => {
        expect(bar).toHaveClass('d-progress-bar--complete');
      });
    });

    describe('When value is 0', () => {
      it('renders no fill', () => {
        expect(fillValue()).toBe('');
        expect(bar).not.toHaveClass('d-progress-bar--has-value');
      });
    });

    describe('When indeterminate', () => {
      beforeEach(() => {
        mockProps = { value: 100, indeterminate: true };
        updateWrapper();
      });

      it('leaves the value to the indeterminate class', () => {
        expect(bar).toHaveClass('d-progress-bar--indeterminate');
        expect(bar).not.toHaveClass('d-progress-bar--has-value');
        expect(bar).not.toHaveClass('d-progress-bar--complete');
        expect(fillValue()).toBe('');
      });
    });

    describe('When size is not set', () => {
      it('uses size 200', () => {
        expect(bar).toHaveClass('d-progress-bar--size-200');
      });
    });

    describe('When size is set', () => {
      it.each([100, 200, 300, 400] as const)('applies the class for size %s', (size) => {
        mockProps = { size };
        updateWrapper();

        expect(bar).toHaveClass(`d-progress-bar--size-${size}`);
      });
    });

    describe('When kind is set', () => {
      beforeEach(() => {
        mockProps = { kind: 'warning' };
        updateWrapper();
      });

      it('applies the kind class', () => {
        expect(bar).toHaveClass('d-progress-bar--warning');
      });
    });

    describe('When rounded is not set', () => {
      it('keeps the rounded ends', () => {
        expect(bar).not.toHaveClass('d-progress-bar--not-rounded');
      });
    });

    describe('When rounded is false', () => {
      beforeEach(() => {
        mockProps = { rounded: false };
        updateWrapper();
      });

      it('applies the not-rounded class', () => {
        expect(bar).toHaveClass('d-progress-bar--not-rounded');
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
        expect(screen.getByRole('progressbar', { name: 'Upload progress' })).toBe(bar);
        expect(bar).toHaveAttribute('aria-valuemin', '0');
        expect(bar).toHaveAttribute('aria-valuemax', '100');
        expect(bar).toHaveAttribute('aria-valuenow', '40');
      });
    });

    describe('When indeterminate', () => {
      beforeEach(() => {
        mockProps = { value: 40, indeterminate: true };
        updateWrapper();
      });

      it('omits aria-valuenow but keeps min and max', () => {
        expect(bar).not.toHaveAttribute('aria-valuenow');
        expect(bar).toHaveAttribute('aria-valuemin', '0');
        expect(bar).toHaveAttribute('aria-valuemax', '100');
      });
    });
  });

  describe('Validation Tests', () => {
    let info: ReturnType<typeof vi.spyOn>;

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
        mockProps = { ariaLabel: undefined, 'aria-labelledby': 'upload-label' };
        updateWrapper();
      });

      it('does not warn', () => {
        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When aria-labelledby is removed after mount', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined, 'aria-labelledby': 'upload-label' };
        updateWrapper();
      });

      it('warns', () => {
        expect(info).not.toHaveBeenCalled();
        rerender(<DtProgressBar ariaLabel={undefined} aria-labelledby={undefined} />);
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
        mockProps = { ariaLabel: undefined, 'aria-labelledby': ' ' };
        updateWrapper();
      });

      it('warns', () => {
        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    // The type is the validator: a non-string label is a type error, and it still mounts.
    describe('When aria-label is not a string', () => {
      beforeEach(() => {
        // @ts-expect-error ariaLabel is typed as a string
        mockProps = { ariaLabel: false };
        updateWrapper();
      });

      it('still mounts', () => {
        expect(bar).toHaveAttribute('role', 'progressbar');
      });
    });

    // Vue's validator also warns here; the prop type is React's check, so this tests the clamp it guarantees.
    describe('When value is outside 0 to 100', () => {
      it.each([
        [150, '100', '100%'],
        [-10, '0', ''],
      ])('clamps %s for the fill and aria-valuenow', (value, valueNow, fill) => {
        mockProps = { value };
        updateWrapper();

        expect(bar).toHaveAttribute('aria-valuenow', valueNow);
        expect(fillValue()).toBe(fill);
      });
    });

    // The type is the validator: an unsupported size is a type error, and it renders without a size class.
    describe('When size is not a supported value', () => {
      it('renders without a size class', () => {
        // @ts-expect-error 500 isn't one of the bar's sizes
        mockProps = { size: 500 };
        updateWrapper();

        expect(bar).toHaveClass('d-progress-bar');
        expect(bar.className).not.toMatch(/d-progress-bar--size-/);
      });
    });

    describe('When a hyphenated aria-label is given', () => {
      beforeEach(() => {
        mockProps = { ariaLabel: undefined, 'aria-label': 'Hyphenated label' };
        updateWrapper();
      });

      it('renders the attribute and does not warn', () => {
        expect(bar).toHaveAttribute('aria-label', 'Hyphenated label');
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
