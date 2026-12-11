import { useId, type ComponentPropsWithRef, type CSSProperties } from 'react';
import { cx } from '../../common/cx';
import { useAccessibleNameWarning } from '../../common/use-accessible-name-warning';
import {
  PROGRESS_CIRCLE_KINDS,
  PROGRESS_CIRCLE_KIND_DEFAULT,
  PROGRESS_CIRCLE_SIZES,
  PROGRESS_CIRCLE_SIZE_DEFAULT,
  type ProgressCircleKind,
  type ProgressCircleSize,
} from './ProgressCircleConstants';

interface DtProgressCircleOwnProps {
  /**
   * Accessible label read by screen readers. Use aria-labelledby instead when a visible label exists.
   * When both are given, aria-labelledby wins.
   */
  ariaLabel?: string;

  /**
   * Current progress value (0–100). Out-of-range values are clamped.
   * Ignored while indeterminate.
   */
  value?: number;

  /**
   * Current progress value (0–100).
   * @deprecated Use value
   */
  progress?: number;

  /**
   * Shows a spinning arc instead of a value, and omits aria-valuenow.
   * @values true, false
   */
  indeterminate?: boolean;

  /**
   * The size of the progress indicator, aligning to Dialtone icon sizes.
   * @values 100, 200, 300, 400, 500, 600, 700, 800
   * @default 500
   */
  size?: ProgressCircleSize;

  /**
   * The color variant of the progress indicator.
   * @values default, brand, critical, positive, warning, info, ai
   * @default 'default'
   */
  kind?: ProgressCircleKind;
}

// `aria-label` stays in the div's own props: Vue reads a hyphenated `aria-label` as the `ariaLabel` prop, so either
// spelling labels the circle.
export type DtProgressCircleProps =
  DtProgressCircleOwnProps &
  Omit<ComponentPropsWithRef<'div'>, keyof DtProgressCircleOwnProps>;

const STROKE_WIDTH = 3.25;
const CIRCLE_RADIUS = 12 - (STROKE_WIDTH / 2);
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;
// A fill shorter than this still shows as this much, so a small value stays visible.
const MIN_VISUAL_PROGRESS = 5;
// Share of the circumference the indeterminate arc covers.
const INDETERMINATE_ARC = 0.25;

// Draws a full circle as two arcs so getTotalLength() returns the circumference.
const CIRCLE_PATH = (() => {
  const r = CIRCLE_RADIUS;
  const top = 12 - r;
  const bottom = 12 + r;
  return `M 12 ${top} A ${r} ${r} 0 0 1 12 ${bottom} A ${r} ${r} 0 0 1 12 ${top} Z`;
})();

// stroke-dasharray/offset control how much of the circle is visually "filled".
function getCssVars (value: number, indeterminate: boolean): CSSProperties {
  const C = CIRCLE_CIRCUMFERENCE;

  // A fixed arc over a full track; the stylesheet spins it. The arc start centres the arc on 12 o'clock and shows only
  // when nothing animates rotate: under reduced motion.
  if (indeterminate) {
    return {
      '--stroke-dasharray': `${C * INDETERMINATE_ARC} ${C}`,
      '--fill-dashoffset': 0,
      '--fill-rotate': '0deg',
      '--track-dasharray': 'none',
      '--track-dashoffset': 0,
      '--progress-circle-arc-start': `${-INDETERMINATE_ARC * 180}deg`,
    } as CSSProperties;
  }

  const visualProgress = (value > 0 && value < MIN_VISUAL_PROGRESS) ? MIN_VISUAL_PROGRESS : value;
  const fillLength = C * visualProgress / 100;
  const sw = STROKE_WIDTH;
  const capArc = sw / 2;

  // When both arcs are visible, round linecaps extend capArc past each endpoint.
  // Shorten each arc by capArc at both ends (total sw per arc) so the caps meet
  // exactly at each junction without overlapping. Rotate the fill forward by
  // capArc so its start cap lands at 12 o'clock.
  const both = value > 0 && value < 100;
  const adj = both ? sw : 0;

  return {
    // Full-circle arcs use 'none' to avoid round-cap overlap at the path seam.
    '--stroke-dasharray': value === 100 ? 'none' : C,
    '--fill-dashoffset': C - Math.max(0, fillLength - adj),
    '--fill-rotate': `${both ? (capArc / C * 360) : 0}deg`,
    '--track-dasharray': value === 0 ? 'none' : `${Math.max(0, C - fillLength - adj)} ${C}`,
    '--track-dashoffset': -(fillLength + (both ? capArc : 0)),
  } as CSSProperties;
}

/**
 * Circular SVG progress indicator for determinate or indeterminate progress.
 * Accepts `aria-labelledby` and `aria-valuetext` as attributes.
 * @see https://dialtone.dialpad.com/components/progress-circle.html
 */
export function DtProgressCircle ({
  ariaLabel,
  value,
  progress,
  indeterminate = false,
  size = PROGRESS_CIRCLE_SIZE_DEFAULT,
  kind = PROGRESS_CIRCLE_KIND_DEFAULT,
  className,
  'aria-label': ariaLabelAttribute,
  ...rest
}: DtProgressCircleProps) {
  // Out-of-range values clamp for the visuals and aria-valuenow, like DtProgressBar. NaN falls back to 0.
  // value wins over the deprecated progress.
  const clampedValue = Math.min(Math.max(value ?? progress ?? 0, 0), 100) || 0;
  const isAi = kind === 'ai';
  // Unique per-instance to avoid collisions when multiple progress circles coexist.
  const aiGradientId = `progress-circle-ai-gradient-${useId()}`;
  // SVG stroke doesn't support CSS gradients, so the "ai" kind uses an inline
  // SVG <linearGradient> referenced via url(#id) instead of a CSS variable.
  // A custom property rather than an inline stroke, so the forced-colors rule can still win.
  const fillStrokeStyle = (isAi ? { '--progress-circle-ai-stroke': `url(#${aiGradientId})` } : {}) as CSSProperties;
  const sizeClass = PROGRESS_CIRCLE_SIZES[`${size}` as `${keyof typeof PROGRESS_CIRCLE_SIZES}`];
  const kindClass = PROGRESS_CIRCLE_KINDS[kind];
  const showTrack = indeterminate || clampedValue <= 95;
  const showFill = indeterminate || clampedValue > 0;
  // Vue reads a hyphenated `aria-label` attribute as the `ariaLabel` prop, so either spelling labels it.
  const label = ariaLabel ?? ariaLabelAttribute;

  useAccessibleNameWarning('DtProgressCircle', label, rest['aria-labelledby']);

  return (
    <div
      className={cx(
        'd-progress-circle',
        sizeClass,
        kindClass,
        { 'd-progress-circle--indeterminate': indeterminate },
        className,
      )}
      role="progressbar"
      aria-label={label}
      tabIndex={-1}
      aria-valuenow={indeterminate ? undefined : clampedValue}
      aria-valuemin={0}
      aria-valuemax={100}
      data-qa="dt-progress-circle"
      {...rest}
    >
      <svg
        // Keyed so that leaving indeterminate replaces the paths: reusing them would transition their dashes from
        // the spinning arc, which briefly draws a full ring before the value.
        key={String(indeterminate)}
        className="d-progress-circle__bar"
        data-qa="dt-progress-circle-bar"
        style={getCssVars(clampedValue, indeterminate)}
        viewBox="0 0 24 24"
      >
        {isAi && (
          <defs>
            <linearGradient
              id={aiGradientId}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              {/* This emulates the AI gradient, for which each color isn't directly mappable to a CSS variable */}
              <stop offset="0%" stopColor="var(--dt-color-brand-gold)" />
              <stop offset="33%" stopColor="var(--dt-color-brand-red)" />
              <stop offset="66%" stopColor="var(--dt-color-brand-magenta)" />
              <stop offset="100%" stopColor="var(--dt-color-brand-purple)" />
            </linearGradient>
          </defs>
        )}
        {showTrack && (
          <path
            d={CIRCLE_PATH}
            className="d-progress-circle__shape d-progress-circle__shape--track"
            data-qa="dt-progress-circle-track"
            fill="none"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
          />
        )}
        {showFill && (
          <path
            d={CIRCLE_PATH}
            className="d-progress-circle__shape d-progress-circle__shape--fill"
            data-qa="dt-progress-circle-fill"
            fill="none"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            style={fillStrokeStyle}
          />
        )}
      </svg>
    </div>
  );
}
