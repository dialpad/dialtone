export const MULTI_SELECT_SIZES = {
  // Chip has no 'lg' and 'xl' size. So we don't support that in multi-select.
  EXTRA_SMALL: 'xs',
  SMALL: 'sm',
  DEFAULT: 'md',
};

// Chip sizes 100 to 700 are numeric; multi-select only uses the three smallest.
export const CHIP_SIZES = {
  // Numeric (preferred)
  100: 100,
  200: 100,
  300: 200,
  // T-shirt aliases (deprecated)
  xs: 100,
  sm: 100,
  md: 200,
};

/**
 * @deprecated No longer used. Chips and the text share one flex row, so no
 * offset is needed. Kept only so the public export does not disappear; it will
 * be removed in the next major.
 */
export const CHIP_TOP_POSITION = {
  // Numeric (preferred)
  100: 1.4,
  200: 0.4,
  300: 0.2,
  // T-shirt aliases (deprecated)
  xs: 1.4,
  sm: -0.1,
  md: -0.3,
};

export default {
  MULTI_SELECT_SIZES,
  CHIP_SIZES,
  CHIP_TOP_POSITION,
};
