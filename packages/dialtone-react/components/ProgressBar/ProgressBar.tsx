import type { ComponentPropsWithRef, CSSProperties } from 'react';
import { cx } from '../../common/cx';
import { useAccessibleNameWarning } from '../../common/use-accessible-name-warning';
import {
  PROGRESS_BAR_KIND_DEFAULT,
  PROGRESS_BAR_SIZE_DEFAULT,
  PROGRESS_BAR_KINDS,
  PROGRESS_BAR_SIZES,
  type ProgressBarKind,
  type ProgressBarSize,
} from './ProgressBarConstants';

interface DtProgressBarOwnProps {
  /**
   * Accessible label read by screen readers. Use aria-labelledby instead when a visible label exists.
   */
  ariaLabel?: string;

  /**
   * Current progress value (0–100). Out-of-range values are clamped for the fill and aria-valuenow.
   * Ignored while indeterminate.
   */
  value?: number;

  /**
   * Shows a looping segment instead of a value, and omits aria-valuenow.
   * @values true, false
   */
  indeterminate?: boolean;

  /**
   * Whether the bar's ends are rounded.
   * @values true, false
   */
  rounded?: boolean;

  /**
   * Thickness of the bar
   * @values 100, 200, 300, 400
   * @default 200
   */
  size?: ProgressBarSize;

  /**
   * The color variant of the progress bar.
   * @values default, brand, critical, positive, warning, info, ai
   * @default 'default'
   */
  kind?: ProgressBarKind;
}

// `aria-label` stays in the div's own props: Vue reads a hyphenated `aria-label` as the `ariaLabel` prop, so either
// spelling labels the bar.
export type DtProgressBarProps =
  DtProgressBarOwnProps &
  Omit<ComponentPropsWithRef<'div'>, keyof DtProgressBarOwnProps>;

/**
 * Horizontal progress indicator for determinate or indeterminate progress.
 * Fills the inline size of its container. Space it with the parent's gap or
 * padding, not margins: a margin adds to its full width and makes it overflow.
 * Accepts `aria-labelledby` and `aria-valuetext` as attributes.
 * @see https://dialtone.dialpad.com/components/progress-bar.html
 */
export function DtProgressBar ({
  ariaLabel,
  value = 0,
  indeterminate = false,
  rounded = true,
  size = PROGRESS_BAR_SIZE_DEFAULT,
  kind = PROGRESS_BAR_KIND_DEFAULT,
  className,
  style,
  'aria-label': ariaLabelAttribute,
  ...rest
}: DtProgressBarProps) {
  // NaN falls back to 0.
  const clampedValue = Math.min(Math.max(value, 0), 100) || 0;

  // --has-value keeps a tiny value at a round dot and leaves a dot of track below
  // 100; --complete fills the track. Both live in the stylesheet, and
  // aria-valuenow keeps the real value. The fill always spans the track; the
  // stylesheet clips it to the value, to nothing without one, or to the segment.
  const hasValue = !indeterminate && clampedValue > 0;
  const valueStyle = hasValue ? { '--progress-bar-value': `${clampedValue}%` } as CSSProperties : undefined;
  // Vue reads a hyphenated `aria-label` attribute as the `ariaLabel` prop, so either spelling labels it.
  const label = ariaLabel ?? ariaLabelAttribute;

  useAccessibleNameWarning('DtProgressBar', label, rest['aria-labelledby']);

  return (
    <div
      className={cx(
        'd-progress-bar',
        PROGRESS_BAR_SIZES[`${size}` as `${keyof typeof PROGRESS_BAR_SIZES}`],
        PROGRESS_BAR_KINDS[kind],
        {
          'd-progress-bar--indeterminate': indeterminate,
          'd-progress-bar--has-value': hasValue,
          'd-progress-bar--complete': hasValue && clampedValue === 100,
          'd-progress-bar--not-rounded': !rounded,
        },
        className,
      )}
      style={valueStyle || style ? { ...valueStyle, ...style } : undefined}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      data-qa="dt-progress-bar"
      {...rest}
      aria-valuenow={indeterminate ? undefined : clampedValue}
    >
      <div className="d-progress-bar__track">
        <div className="d-progress-bar__fill" />
      </div>
    </div>
  );
}
