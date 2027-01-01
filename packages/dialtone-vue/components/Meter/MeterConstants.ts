/**
 * @values 100, 200, 300, 400
 */
export const METER_SIZES = {
  100: 'd-meter--size-100',
  200: 'd-meter--size-200',
  300: 'd-meter--size-300',
  400: 'd-meter--size-400',
} as const;

export const METER_SIZE_DEFAULT = 200;

/**
 * @values default, brand, critical, positive, warning, info
 */
export const METER_KINDS = {
  default: '',
  brand: 'd-meter--brand',
  critical: 'd-meter--critical',
  positive: 'd-meter--positive',
  warning: 'd-meter--warning',
  info: 'd-meter--info',
} as const;

export const METER_KIND_DEFAULT = 'default';
