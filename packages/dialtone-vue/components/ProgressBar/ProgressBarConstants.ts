/**
 * @values 200, 300, 400, 450, 500
 */
export const PROGRESS_BAR_SIZES = {
  200: 'd-progress-bar--size-200',
  300: 'd-progress-bar--size-300',
  400: 'd-progress-bar--size-400',
  450: 'd-progress-bar--size-450',
  500: 'd-progress-bar--size-500',
} as const;

export const PROGRESS_BAR_SIZE_DEFAULT = 300;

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
