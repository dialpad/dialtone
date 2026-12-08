/**
 * @values 100, 200, 300, 400
 */
export const PROGRESS_BAR_SIZES = {
  100: 'd-progress-bar--size-100',
  200: 'd-progress-bar--size-200',
  300: 'd-progress-bar--size-300',
  400: 'd-progress-bar--size-400',
} as const;

export const PROGRESS_BAR_SIZE_DEFAULT = 200;

/**
 * @values default, brand, critical, positive, warning, info, ai
 */
export const PROGRESS_BAR_KINDS = {
  default: '',
  brand: 'd-progress-bar--brand',
  critical: 'd-progress-bar--critical',
  positive: 'd-progress-bar--positive',
  warning: 'd-progress-bar--warning',
  info: 'd-progress-bar--info',
  ai: 'd-progress-bar--ai',
} as const;

export const PROGRESS_BAR_KIND_DEFAULT = 'default';

/** Vue's prop is a String or a Number, so each size is accepted as either (`200` or `'200'`). */
export type ProgressBarSize = keyof typeof PROGRESS_BAR_SIZES | `${keyof typeof PROGRESS_BAR_SIZES}`;
export type ProgressBarKind = keyof typeof PROGRESS_BAR_KINDS;
