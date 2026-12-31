/**
 * This file contains the constants that we use to dynamically generate dialtone utility classes.
 *
 * Put here the unique values that are needed to generate utility classes

 * This data shouldn't duplicate values under `/docs/_data/` folder
 */

// @TODO: Move OKLCH_EXCLUDED_COLORS to common/utils to share and sync it with dialtone-tokens/postcss/common.js
const BLUR_STOPS = [0, 1, 25, 50, 75, 100, 200, 250, 400, 600, 800, 1200, 1600];

module.exports = {
  OKLCH_EXCLUDED_COLORS: ['--dt-color-surface-ai', '--dt-color-gradient-gold-red-magenta-purple', '--dt-color-gradient-magenta-purple', '--dt-color-gradient-orange-red-magenta-purple', '--dt-badge-color-background-ai', '--dt-color-border-ai'],
  OPACITIES: [
    100,
    99,
    95,
    90,
    85,
    75,
    50,
    25,
    10,
    0,
  ],
  FLEX_COLUMNS: 12,
  // RADIUS_STOPS: drives border-radius utility generation.
  // Each entry pairs a logical token stop with its legacy t-shirt pixel suffix
  // so the generator can emit co-selected rules like `.d-bar-350, .d-bar6 { ... }`.
  // Stops `pill` and `circle` use themselves as the legacy suffix (self-aliased).
  RADIUS_STOPS: [
    { stop: '0',      legacyPx: '0' },
    { stop: '100',    legacyPx: '1' },
    { stop: '200',    legacyPx: '2' },
    { stop: '300',    legacyPx: '4' },
    { stop: '350',    legacyPx: '6' },
    { stop: '400',    legacyPx: '8' },
    { stop: '450',    legacyPx: '12' },
    { stop: '500',    legacyPx: '16' },
    { stop: '550',    legacyPx: '24' },
    { stop: '600',    legacyPx: '32' },
    { stop: 'pill',   legacyPx: 'pill' },
    { stop: 'circle', legacyPx: 'circle' },
  ],
  GAP_SPACES: {
    0: '0',
    1: '100',
    2: '200',
    4: '300',
    6: '350',
    8: '400',
    12: '450',
    16: '500',
    20: '525',
    24: '550',
    32: '600',
    48: '650',
    64: '700',
  },
  // Gap spaces using new spacing tokens
  GAP_SPACES_SPACING: {
    0: '0',
    1: '1',
    2: '25',
    4: '50',
    6: '75',
    8: '100',
    10: '125',
    12: '150',
    14: '175',
    16: '200',
    20: '250',
    24: '300',
    32: '400',
    48: '600',
    64: '800',
  },
  LAYOUT_SIZES: {
    0: '0',
    1: '100',
    2: '200',
    4: '300',
    6: '350',
    8: '400',
    12: '450',
    16: '500',
    20: '525',
    24: '550',
    32: '600',
    48: '650',
    64: '700',
    72: '720',
    84: '730',
    96: '750',
    102: '760',
    n1: '100-negative',
    n2: '200-negative',
    n4: '300-negative',
    n6: '350-negative',
    n8: '400-negative',
    n12: '450-negative',
    n16: '500-negative',
    n24: '550-negative',
    n32: '600-negative',
    n48: '650-negative',
    n64: '700-negative',
    n72: '720-negative',
    n84: '730-negative',
    n96: '750-negative',
    n102: '760-negative',
  },
  // Position sizes using new spacing tokens (0-64px) - EXACT MATCHES ONLY
  POSITION_SIZES_SPACING: {
    0: '0',
    1: '1',
    2: '25',
    4: '50',
    6: '75',
    8: '100',
    10: '125',
    12: '150',
    14: '175',
    16: '200',
    20: '250',
    24: '300',
    32: '400',
    48: '600',
    64: '800',
    n1: '1-negative',
    n2: '25-negative',
    n4: '50-negative',
    n6: '75-negative',
    n8: '100-negative',
    n10: '125-negative',
    n12: '150-negative',
    n14: '175-negative',
    n16: '200-negative',
    n24: '300-negative',
    n32: '400-negative',
    n48: '600-negative',
    n64: '800-negative',
  },
  // Position sizes using layout tokens (64px+) - EXACT MATCHES ONLY
  // Note: Negative layout utilities removed - not used in practice
  POSITION_SIZES_LAYOUT: {
    96: '150',
  },
  // Position sizes that don't have exact spacing/layout matches - use size tokens
  // TODO: Migrate these once spacing/layout tokens are expanded
  // Note: Negative position utilities for 72px+ removed - not used in practice
  POSITION_SIZES_DEPRECATED: {
    72: '720',
    84: '730',
    102: '760',
  },
  PADDING_SIZES: {
    0: '0',
    1: '100',
    2: '200',
    4: '300',
    6: '350',
    8: '400',
    12: '450',
    16: '500',
    20: '525',
    24: '550',
    32: '600',
    48: '650',
    64: '700',
    96: '750',
    128: '800',
  },
  // Padding sizes using new spacing tokens (0-64px)
  PADDING_SIZES_SPACING: {
    0: '0',
    1: '1',
    2: '25',
    4: '50',
    6: '75',
    8: '100',
    10: '125',
    12: '150',
    14: '175',
    16: '200',
    20: '250',
    24: '300',
    32: '400',
    48: '600',
    64: '800',
  },
  // Padding sizes using layout tokens (64px+)
  PADDING_SIZES_LAYOUT: {
    96: '150',
    128: '200',
  },
  MARGIN_SIZES: {
    0: '0',
    1: '100',
    2: '200',
    4: '300',
    6: '350',
    8: '400',
    12: '450',
    16: '500',
    20: '525',
    24: '550',
    32: '600',
    48: '650',
    64: '700',
    96: '750',
    128: '800',
    n1: '100-negative',
    n2: '200-negative',
    n4: '300-negative',
    n6: '350-negative',
    n8: '400-negative',
    n12: '450-negative',
    n16: '500-negative',
    n24: '550-negative',
    n32: '600-negative',
    n48: '650-negative',
    n64: '700-negative',
    n96: '750-negative',
    n128: '800-negative',
  },
  // Margin sizes using new spacing tokens (0-64px)
  MARGIN_SIZES_SPACING: {
    0: '0',
    1: '1',
    2: '25',
    4: '50',
    6: '75',
    8: '100',
    10: '125',
    12: '150',
    14: '175',
    16: '200',
    20: '250',
    24: '300',
    32: '400',
    48: '600',
    64: '800',
    n1: '1-negative',
    n2: '25-negative',
    n4: '50-negative',
    n6: '75-negative',
    n8: '100-negative',
    n10: '125-negative',
    n12: '150-negative',
    n14: '175-negative',
    n16: '200-negative',
    n24: '300-negative',
    n32: '400-negative',
    n48: '600-negative',
    n64: '800-negative',
  },
  // Margin sizes using layout tokens (64px+)
  // Note: Negative layout utilities removed - not used in practice
  MARGIN_SIZES_LAYOUT: {
    96: '150',
    128: '200',
  },
  // Token-stop-based utility class constants
  // These drive the new d-h-{stop}, d-w-{stop}, d-size-{stop}, d-m-{stop}, d-p-{stop} classes
  // where the class name = the token stop number

  // Bare integers (25, 50, …) are scale-indexed on the 64px base: value_in_px = stop × 64 / 100.
  // '*px' strings are pixel-indexed off-scale exceptions (dt-layout-1px … dt-layout-24px).
  LAYOUT_STOPS: [
    '1px', '2px', '8px', 25, '20px', '24px', 50, 75, 100, 125, 150, 175, 200,
    250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 950,
    1000, 1050, 1100, 1150, 1200, 1250, 1300, 1350, 1400, 1450, 1500, 1550, 1600,
  ],

  // Filter effects are applied in the order listed here.
  FILTER_EFFECTS: [
    {
      name: 'blur',
      properties: ['filter', 'backdrop-filter'],
      variants: BLUR_STOPS.map(stop => [`blur-${stop}`, `blur(var(--dt-blur-${stop}))`]),
    },
  ],

  // All spacing token stops (0–800, base-8 scale)
  SPACING_STOPS: [
    0, 1, 25, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400,
    450, 500, 525, 550, 600, 650, 700, 750, 800,
  ],

  REGEX_OPTIONS: {
    COLORS: [
      'White',
      'Black',
      'Purple',
      'Blue',
      'Magenta',
      'Gold',
      'Green',
      'Red',
      'Tan',
    ].join('|'),
    HOVER_FOCUS_PREFIXES: /\.(h|f|v)\\:/g,
    BACKGROUND_GRADIENTS: [
      'none',
      'unset',
    ].join('|'),
    BORDER_COLORS: [
      'default',
      'subtle',
      'moderate',
      'bold',
      'focus',
      'critical',
      'success',
      'warning',
      'brand',
      'ai',
      'accent',
      'transparent',
      'current',
      'unset',
    ].join('|'),
    BORDER_COLOR_VARIATIONS: [
      'inverted',
      'subtle',
      'strong',
      'subtle-inverted',
      'strong-inverted',
    ].join('|'),
    BOX_SHADOWS: [
      'sm',
      'md',
      'lg',
      'xl',
      'card',
      'none',
      'unset',
    ].join('|'),
    TEXT_DECORATION: [
      'dotted',
      'line-through',
      'none',
      'underline',
      'unset',
    ].join('|'),
    OPACITY_VARIATIONS: '\\d{1,3}',
  },
  WIDTH_HEIGHTS: {
    0: '0',
    1: '100',
    2: '200',
    4: '300',
    6: '350',
    8: '400',
    12: '450',
    16: '500',
    20: '525',
    24: '550',
    32: '600',
    42: '625',
    48: '650',
    64: '700',
    72: '720',
    84: '730',
    96: '750',
    102: '760',
    114: '775',
    128: '800',
    164: '825',
    216: '875',
    264: '905',
    332: '925',
    384: '950',
    464: '975',
    512: '1000',
    628: '1020',
    764: '1040',
    828: '1060',
    912: '1080',
    1024: '1100',
    1140: '1115',
    1268: '1120',
    1340: '1130',
  },
  // Small sizes (0-42px) — deprecated backward-compat, to be removed in next major
  // These sizes use calc() from layout base in the generator
  WIDTH_HEIGHTS_SPACING: {
    0: '0',
    1: '1',
    2: '25',
    4: '50',
    6: '75',
    8: '100',
    12: '150',
    20: '250',
    24: '300',
    42: '525',
  },
  // Layout sizes (16px+) using layout tokens
  // Maps pixel value to layout token number (base-64 scale with quarter + half stops)
  WIDTH_HEIGHTS_LAYOUT: {
    16: '25',
    32: '50',
    48: '75',
    64: '100',
    80: '125',
    96: '150',
    112: '175',
    128: '200',
    160: '250',
    192: '300',
    224: '350',
    256: '400',
    288: '450',
    320: '500',
    352: '550',
    384: '600',
    416: '650',
    448: '700',
    480: '750',
    512: '800',
    544: '850',
    576: '900',
    608: '950',
    640: '1000',
    672: '1050',
    704: '1100',
    736: '1150',
    768: '1200',
    800: '1250',
    832: '1300',
    864: '1350',
    896: '1400',
    928: '1450',
    960: '1500',
    992: '1550',
    1024: '1600',
  },
  // Deprecated classes - old pixel values without layout token matches
  // These use OLD size tokens and will be removed in Dialtone v11
  // These classes maintain backwards compatibility for values that don't
  // align with the new spacing/layout token system
  WIDTH_HEIGHTS_DEPRECATED: {
    72: '720',     // 72px → --dt-size-720
    84: '730',     // 84px → --dt-size-730
    102: '760',    // 102px → --dt-size-760
    114: '775',    // 114px → --dt-size-775
    164: '825',    // 164px → --dt-size-825
    216: '875',    // 216px → --dt-size-875
    264: '905',    // 264px → --dt-size-905
    332: '925',    // 332px → --dt-size-925
    464: '975',    // 464px → --dt-size-975
    628: '1020',   // 628px → --dt-size-1020
    764: '1040',   // 764px → --dt-size-1040
    828: '1060',   // 828px → --dt-size-1060
    912: '1080',   // 912px → --dt-size-1080
    1140: '1115',  // 1140px → --dt-size-1115
    1268: '1120',  // 1268px → --dt-size-1120
    1340: '1130',  // 1340px → --dt-size-1130
  },
};

// Minimum column widths for d-g-cols-fit-* and d-g-cols-fill-*: 64px to 512px.
module.exports.GRID_AUTO_COLUMN_STOPS = module.exports.LAYOUT_STOPS
  .filter(stop => typeof stop === 'number' && stop >= 100 && stop <= 800);
