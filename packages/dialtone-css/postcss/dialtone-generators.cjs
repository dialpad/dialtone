/* eslint-disable max-lines */
/* eslint-disable max-len */

const TokensBaseLight = require('@dialpad/dialtone-tokens/dist/tokens-base-light.json');
const TokensDpLight = require('@dialpad/dialtone-tokens/dist/tokens-dp-light.json');

const { Rule, AtRule } = require('postcss');

// TODO: Move these constants to the _data directory
const {
  RADIUS_STOPS,
  FLEX_COLUMNS,
  OPACITIES,
  REGEX_OPTIONS,
  MARGIN_SIZES_SPACING,
  MARGIN_SIZES_LAYOUT,
  PADDING_SIZES_SPACING,
  PADDING_SIZES_LAYOUT,
  GAP_SPACES_SPACING,
  POSITION_SIZES_SPACING,
  POSITION_SIZES_LAYOUT,
  POSITION_SIZES_DEPRECATED,
  WIDTH_HEIGHTS_SPACING,
  WIDTH_HEIGHTS_LAYOUT,
  WIDTH_HEIGHTS_DEPRECATED,
  LAYOUT_STOPS,
  GRID_AUTO_COLUMN_STOPS,
  SPACING_STOPS,
  OKLCH_EXCLUDED_COLORS,
} = require('./constants.cjs');
const {
  appendHoverFocusSelectors,
  processColors,
} = require('./helpers.cjs');
// This constant determines the order in which classes are going to be added to the root CSS
const generatedRules = {
  fontColor: [],
  borderColor: [],
  backgroundColor: [],
  dividerColor: [],
  backgroundGradientFromColor: [],
  backgroundGradientToColor: [],
  fontOpacity: [],
  borderOpacity: [],
  dividerOpacity: [],
  backgroundOpacity: [],
  backgroundGradientFromOpacity: [],
  backgroundGradientToOpacity: [],
  flexColumn: [],
  flexColumnEveryChild: [],
  flexColumnNthChild: [],
  flexDirectionColumn: [],
  // Border radius cascade order: all → pairs → single-corners, so singles win over pairs
  // and pairs win over all. Within pairs: clockwise from top (block-start, inline-end,
  // block-end, inline-start). Within singles: clockwise from top-left.
  radiusAll: [],
  radiusBbsr: [],
  radiusBier: [],
  radiusBber: [],
  radiusBisr: [],
  radiusBssr: [],
  radiusBser: [],
  radiusBeer: [],
  radiusBesr: [],
  gap: [],
  rowGap: [],
  columnGap: [],
  gapEveryChild: [],
  columnGapEveryChild: [],
  gridColumns: [],
  gridColumnStart: [],
  gridColumnEnd: [],
  gridColumnSpan: [],
  gridRows: [],
  gridRowStart: [],
  gridRowEnd: [],
  gridRowSpan: [],
  gridGap: [],
  gridColumnGap: [],
  gridRowGap: [],
  positionAll: [],
  positionHorizontal: [],
  positionVertical: [],
  positionTop: [],
  positionRight: [],
  positionBottom: [],
  positionLeft: [],
  fixedHeight: [],
  maxHeight: [],
  minHeight: [],
  fixedWidth: [],
  minWidth: [],
  maxWidth: [],
  marginAll: [],
  marginHorizontal: [],
  marginVertical: [],
  marginTop: [],
  marginRight: [],
  marginBottom: [],
  marginLeft: [],
  paddingAll: [],
  paddingHorizontal: [],
  paddingVertical: [],
  paddingTop: [],
  paddingRight: [],
  paddingBottom: [],
  paddingLeft: [],
  // Token-stop-based classes (d-h-{stop}, d-w-{stop}, d-size-{stop})
  // Multi-axis shorthand (tokenSize) must precede single-axis so d-h-*/d-w-* win over d-size-*.
  // Except d-{prefix}-0: it sits beside d-{prefix}0 in the legacy groups, and must stay if those are removed.
  tokenSize: [],
  tokenFixedHeight: [],
  tokenMaxHeight: [],
  tokenMinHeight: [],
  tokenFixedWidth: [],
  tokenMinWidth: [],
  tokenMaxWidth: [],
  // Token-stop-based margin classes (d-m-{stop}, d-mt-{stop}/d-mbs-{stop}, etc.)
  // Multi-direction shorthands (All, Horizontal, Vertical) must precede single-side so
  // d-mt-*/d-mbs-* win over d-my-*, etc.
  tokenMarginAll: [],
  tokenMarginHorizontal: [],
  tokenMarginVertical: [],
  tokenMarginTop: [],
  tokenMarginRight: [],
  tokenMarginBottom: [],
  tokenMarginLeft: [],
  // Token-stop-based padding classes (d-p-{stop}, d-pt-{stop}/d-pbs-{stop}, etc.)
  tokenPaddingAll: [],
  tokenPaddingHorizontal: [],
  tokenPaddingVertical: [],
  tokenPaddingTop: [],
  tokenPaddingRight: [],
  tokenPaddingBottom: [],
  tokenPaddingLeft: [],
  // Token-stop-based gap classes (d-g-{stop}, d-rg-{stop}, d-cg-{stop})
  tokenGap: [],
  tokenRowGap: [],
  tokenColumnGap: [],
  // Token-stop-based position classes (d-t-{stop}, d-r-{stop}, etc.)
  tokenPositionAll: [],
  tokenPositionHorizontal: [],
  tokenPositionVertical: [],
  tokenPositionTop: [],
  tokenPositionRight: [],
  tokenPositionBottom: [],
  tokenPositionLeft: [],
  // Flex basis classes (d-fl-basis-{stop}). This layer is appended after the Less
  // utilities, so these win over the d-fl* shorthand classes, which reset the basis.
  tokenFlexBasis: [],
};

// :where() keeps each state at one class of specificity, so source order decides.
const ENABLED = ':not(:disabled, [aria-disabled="true"])';
const STATE_SELECTORS = {
  default: '',
  hover: `:where(:hover${ENABLED})`,
  active: `:where(:active${ENABLED})`,
};

//    Utility classes generation      //

/**
 * Generate color utility classes.
 *  - Font Color
 *  - Border Color
 *  - Background Color
 *  - Divider Color
 *  - Gradient Colors
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function colorUtilities (clonedSource, declaration) {
  const foregroundColorsRegex = /dtColorForeground.+/i;
  const surfaceColorsRegex = /dtColorSurface.+/i;
  const borderColorsRegex = /dtColorBorder.+/i;
  const baseColorsRegex = /dtColor(?!(Foreground|Surface|Border|Brand|Gradient|Link|Chart)).+/i;
  const chartColorsRegex = /dtColorChart.+/i;
  // Anchored so the shell base, logo and presence tokens get no class.
  const shellForegroundColorsRegex = /^dtShell(Action|Mention)?ColorForeground.+/;
  const shellSurfaceColorsRegex = /^dtShell(ActionColorBackground|(Mention)?ColorSurface).+/;
  const shellBorderColorsRegex = /^dtShellColorBorder.+/;

  const tokens = { ...TokensBaseLight, ...TokensDpLight };

  const baseColors = Object.entries(tokens).filter(([key]) => baseColorsRegex.test(key)).reduce(processColors, []);
  const foregroundColors = Object.entries(tokens).filter(([key]) => foregroundColorsRegex.test(key)).reduce(processColors, []);
  const surfaceColors = Object.entries(tokens).filter(([key]) => surfaceColorsRegex.test(key)).reduce(processColors, []);
  const borderColors = Object.entries(tokens).filter(([key]) => borderColorsRegex.test(key)).reduce(processColors, []);
  const chartColors = Object.entries(tokens).filter(([key]) => chartColorsRegex.test(key)).reduce(processColors, []);
  const shellForegroundColors = Object.entries(tokens).filter(([key]) => shellForegroundColorsRegex.test(key)).reduce(processColors, []);
  const shellSurfaceColors = Object.entries(tokens).filter(([key]) => shellSurfaceColorsRegex.test(key)).reduce(processColors, []);
  const shellBorderColors = Object.entries(tokens).filter(([key]) => shellBorderColorsRegex.test(key)).reduce(processColors, []);

  function _generateColorNodes (token, prop, opacityVar) {
    return [
      declaration.clone({
        prop,
        // Use relative color syntax with `alpha` keyword as fallback.
        // When no opacity utility is applied, `var(opacityVar)` is undefined so `alpha`
        // preserves the source color's original alpha channel.
        // When an opacity utility (e.g. .d-fco50) is applied, it sets the opacity var
        // which overrides the alpha channel.
        value: OKLCH_EXCLUDED_COLORS.includes(token)
          ? `var(${token}) !important`
          : `oklch(from var(${token}) l c h / var(${opacityVar}, alpha)) !important`,
      }),
    ];
  }
  function _generateForegroundColors (token, colorName) {
    generatedRules.fontColor.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-fc-${colorName}`),
      nodes: _generateColorNodes(token, 'color', '--fco'),
    }));
  }
  function _generateSurfaceColors (token, colorName) {
    generatedRules.backgroundColor.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-bgc-${colorName}`),
      nodes: _generateColorNodes(token, 'background-color', '--bgo'),
    }));
  }
  function _generateBorderColors (token, colorName) {
    generatedRules.borderColor.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-bc-${colorName}`),
      nodes: _generateColorNodes(token, 'border-color', '--bco'),
    }));
  }
  function _generateDividerColors (token, colorName) {
    generatedRules.dividerColor.push(new Rule({
      source: clonedSource,
      selector: `.d-divide-${colorName} > * + *`,
      nodes: _generateColorNodes(token, 'border-color', '--dco'),
    }));
  }

  /**
   * Turn each set of -default, -hover and -active action colors into one class that changes with the pointer.
   * An action color with no set drops -default from its name too.
   * The order lets an action class win over a plain shell class, and -selected win over its set.
   */
  function _generateShellColors (colors, prefix, prop, opacityVar, rules, generateColor) {
    const names = new Set(colors.map(({ colorName }) => colorName));
    const baseName = colorName => colorName.replace(/^(shell-action-.+)-(default|hover|active)$/, '$1');
    const isPlain = ({ colorName }) => !/^shell-(action|mention)-/.test(colorName);
    const isStateful = ({ colorName }) => baseName(colorName) !== colorName &&
      Object.keys(STATE_SELECTORS).every(state => names.has(`${baseName(colorName)}-${state}`));

    colors.filter(isPlain).forEach(({ token, colorName }) => generateColor(token, colorName));
    // State by state, so every :active rule comes after every :hover rule.
    Object.entries(STATE_SELECTORS).forEach(([state, stateSelector]) => {
      colors
        .filter(color => isStateful(color) && color.colorName.endsWith(`-${state}`))
        .forEach(({ token, colorName }) => rules.push(new Rule({
          source: clonedSource,
          selector: `.${prefix}-${baseName(colorName)}${stateSelector}`,
          nodes: _generateColorNodes(token, prop, opacityVar),
        })));
    });
    colors
      .filter(color => !isPlain(color) && !isStateful(color))
      .forEach(({ token, colorName }) => generateColor(token, colorName.replace(/^(shell-action-.+)-default$/, '$1')));
  }

  baseColors.forEach(({ token, colorName }) => {
    _generateForegroundColors(token, colorName);
    _generateBorderColors(token, colorName);
    _generateSurfaceColors(token, colorName);
    _generateDividerColors(token, colorName);
    generatedRules.backgroundGradientFromColor.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-bgg-from-${colorName}`),
      nodes: [
        ..._generateColorNodes(token, '--bgg-from', '--bgg-from-opacity'),
        declaration.clone({
          prop: '--bgg-to',
          value: OKLCH_EXCLUDED_COLORS.includes(token)
            ? `var(${token}) !important`
            : `oklch(from var(${token}) l c h / 0%) !important`,
        }),
      ],
    }));
    generatedRules.backgroundGradientToColor.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-bgg-to-${colorName}`),
      nodes: _generateColorNodes(token, '--bgg-to', '--bgg-to-opacity'),
    }));
  });
  foregroundColors.forEach(({ token, colorName }) => {
    _generateForegroundColors(token, colorName);
  });
  surfaceColors.forEach(({ token, colorName }) => {
    // Exclude as it is a gradient color and it is being generated manually
    if (token === '--dt-color-surface-ai') return;

    _generateSurfaceColors(token, colorName);
  });
  borderColors.forEach(({ token, colorName }) => {
    // Exclude as it is a gradient color and it is being generated manually
    if (token === '--dt-color-border-ai') return;

    _generateBorderColors(token, colorName);
    _generateDividerColors(token, colorName);
  });
  chartColors.forEach(({ token, colorName }) => {
    _generateBorderColors(token, colorName);
    _generateSurfaceColors(token, colorName);
  });
  _generateShellColors(shellForegroundColors, 'd-fc', 'color', '--fco', generatedRules.fontColor, _generateForegroundColors);
  _generateShellColors(shellSurfaceColors, 'd-bgc', 'background-color', '--bgo', generatedRules.backgroundColor, _generateSurfaceColors);
  shellBorderColors.forEach(({ token, colorName }) => {
    _generateBorderColors(token, colorName);
    _generateDividerColors(token, colorName);
  });
}

/**
 * Generate opacity utility classes required.
 *  - Font Opacity
 *  - Border Opacity
 *  - Divider Opacity
 *  - Background Opacity
 *  - Background Gradient Opacity Starting Stop
 *  - Background Gradient Opacity Ending Stop
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function opacityUtilities (clonedSource, declaration) {
  OPACITIES.forEach(opacity => {
    generatedRules.fontOpacity.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-fco${opacity}`),
      nodes: [
        declaration.clone({ prop: '--fco', value: `${opacity}% !important` }),
      ],
    }));
    generatedRules.borderOpacity.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-bco${opacity}`),
      nodes: [
        declaration.clone({ prop: '--bco', value: `${opacity}% !important` }),
      ],
    }));
    generatedRules.dividerOpacity.push(new Rule({
      source: clonedSource,
      selector: `.d-dco-${opacity}`,
      nodes: [
        declaration.clone({ prop: '--dco', value: `${opacity}% !important` }),
      ],
    }));
    generatedRules.backgroundOpacity.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-bgo${opacity}`),
      nodes: [
        declaration.clone({ prop: '--bgo', value: `${opacity}% !important` }),
      ],
    }));
    generatedRules.backgroundGradientFromOpacity.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-bgg-from-o${opacity}`),
      nodes: [
        declaration.clone({ prop: '--bgg-from-opacity', value: `${opacity}% !important` }),
      ],
    }));
    generatedRules.backgroundGradientToOpacity.push(new Rule({
      source: clonedSource,
      selector: appendHoverFocusSelectors(`.d-bgg-to-o${opacity}`),
      nodes: [
        declaration.clone({ prop: '--bgg-to-opacity', value: `${opacity}% !important` }),
      ],
    }));
  });
}

/**
 * Generate flex column utility classes.
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function flexColumnsUtilities (clonedSource, declaration) {
  for (let i = 1; i <= FLEX_COLUMNS; i++) {
    // TODO: Update d-fl-col* implementation on our next migration. https://dialpad.atlassian.net/browse/DLT-1763
    generatedRules.flexColumn.push(new Rule({
      source: clonedSource,
      selector: `.d-fl-col${i}`,
      nodes: [
        declaration.clone({ prop: 'display', value: 'flex' }),
      ],
    }));
    generatedRules.flexColumnEveryChild.push(new Rule({
      source: clonedSource,
      selector: `.d-fl-col${i} > *`,
      nodes: [
        declaration.clone({ prop: '--fl-gap', value: 'var(--dt-spacing-0)' }),
        declaration.clone({ prop: '--fl-basis', value: `calc(100% / ${i})` }),
        declaration.clone({ prop: 'display', value: 'inline-flex' }),
        declaration.clone({ prop: 'margin', value: 'var(--fl-gap)' }),
        declaration.clone({ prop: 'flex', value: '1 calc(var(--fl-basis) - (var(--fl-gap) * 2))' }),
      ],
    }));
    generatedRules.flexColumnNthChild.push(new Rule({
      source: clonedSource,
      selector: `.d-fl-col${i} > *:nth-child(-n + ${i})`,
      nodes: [
        declaration.clone({ prop: 'margin-block-start', value: 'var(--dt-spacing-0)' }),
      ],
    }));
    generatedRules.flexDirectionColumn.push(new Rule({
      source: clonedSource,
      selector: `.d-fl-col${i}.d-fd-column > *`,
      nodes: [
        declaration.clone({ prop: 'margin', value: 'var(--fl-gap) 0' }),
      ],
    }));
  }
}

// Radius scope definitions, ordered by cascade priority.
// `legacyPrefix: null` means the scope is net-new with no legacy equivalent class.
const RADIUS_SCOPES = [
  { bucket: 'radiusAll',  logicalPrefix: 'bar',  legacyPrefix: 'bar',  properties: ['border-radius'] },
  { bucket: 'radiusBbsr', logicalPrefix: 'bbsr', legacyPrefix: 'btr',  properties: ['border-start-start-radius', 'border-start-end-radius'] },
  { bucket: 'radiusBier', logicalPrefix: 'bier', legacyPrefix: 'brr',  properties: ['border-start-end-radius', 'border-end-end-radius'] },
  { bucket: 'radiusBber', logicalPrefix: 'bber', legacyPrefix: 'bbr',  properties: ['border-end-start-radius', 'border-end-end-radius'] },
  { bucket: 'radiusBisr', logicalPrefix: 'bisr', legacyPrefix: 'blr',  properties: ['border-start-start-radius', 'border-end-start-radius'] },
  { bucket: 'radiusBssr', logicalPrefix: 'bssr', legacyPrefix: null,   properties: ['border-start-start-radius'] },
  { bucket: 'radiusBser', logicalPrefix: 'bser', legacyPrefix: null,   properties: ['border-start-end-radius'] },
  { bucket: 'radiusBeer', logicalPrefix: 'beer', legacyPrefix: null,   properties: ['border-end-end-radius'] },
  { bucket: 'radiusBesr', logicalPrefix: 'besr', legacyPrefix: null,   properties: ['border-end-start-radius'] },
];

/**
 * Generate border-radius utility classes. 9 scopes × 12 stops = 108 token-indexed logical
 * rules, plus `.d-bar-unset`. Legacy t-shirt-named classes (`.d-bar6`, `.d-btr6`, `.d-btr-pill`)
 * are co-selected on the same rule as their logical replacement.
 *
 * Class roots are first-letter compression of the CSS property:
 *   bar  = border-all-radius           (all four corners)
 *   bbsr = border-block-start-radius   } synthetic side-pairs (2 longhands each)
 *   bber = border-block-end-radius     }
 *   bisr = border-inline-start-radius  }
 *   bier = border-inline-end-radius    }
 *   bssr = border-start-start-radius   } single logical corners (no legacy equivalent)
 *   bser = border-start-end-radius     }
 *   besr = border-end-start-radius     }
 *   beer = border-end-end-radius       }
 *
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function borderUtilities (clonedSource, declaration) {
  RADIUS_STOPS.forEach(({ stop, legacyPx }) => {
    const value = `var(--dt-size-radius-${stop}) !important`;
    // Legacy numeric uses concat form (.d-bar6); keyword uses hyphenated form (.d-bar-pill).
    const legacyInfix = legacyPx === 'pill' || legacyPx === 'circle' ? '-' : '';

    RADIUS_SCOPES.forEach(({ bucket, logicalPrefix, legacyPrefix, properties }) => {
      const logicalSelector = `.d-${logicalPrefix}-${stop}`;
      let selector = logicalSelector;

      if (legacyPrefix) {
        const legacySelector = `.d-${legacyPrefix}${legacyInfix}${legacyPx}`;
        // Skip redundant co-selection when logical === legacy (all-corners pill/circle).
        if (legacySelector !== logicalSelector) {
          selector = `${logicalSelector}, ${legacySelector}`;
        }
      }

      const nodes = properties.map(prop => declaration.clone({ prop, value }));
      generatedRules[bucket].push(new Rule({ source: clonedSource, selector, nodes }));
    });
  });

  // `.d-bar-unset` reset — emitted last in the all-corners bucket.
  generatedRules.radiusAll.push(new Rule({
    source: clonedSource,
    selector: '.d-bar-unset',
    nodes: [declaration.clone({ prop: 'border-radius', value: 'unset !important' })],
  }));
}

/**
 * Generate Grid column and row utility classes.
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function gridUtilities (clonedSource, declaration) {
  for (let i = 1; i <= FLEX_COLUMNS; i++) {
    generatedRules.gridColumns.push(new Rule({
      source: clonedSource,
      selector: `.d-g-cols${i}`,
      nodes: [
        declaration.clone({ prop: 'grid-template-columns', value: `[full-start] repeat(${i}, [col-start] var(--col-width, minmax(0,1fr)) [col-end]) [full-end] !important` }),
      ],
    }));
    generatedRules.gridColumnStart.push(new Rule({
      source: clonedSource,
      selector: `.d-gcs${i}`,
      nodes: [
        declaration.clone({ prop: 'grid-column-start', value: `${i} !important` }),
      ],
    }));
    generatedRules.gridColumnEnd.push(new Rule({
      source: clonedSource,
      selector: `.d-gce${i}`,
      nodes: [
        declaration.clone({ prop: 'grid-column-end', value: `${i} !important` }),
      ],
    }));
    generatedRules.gridColumnSpan.push(new Rule({
      source: clonedSource,
      selector: `.d-gc${i}`,
      nodes: [
        declaration.clone({ prop: 'grid-column', value: `span ${i} / span ${i} !important` }),
      ],
    }));
    generatedRules.gridRows.push(new Rule({
      source: clonedSource,
      selector: `.d-g-rows${i}`,
      nodes: [
        declaration.clone({ prop: 'grid-template-rows', value: `[full-start] repeat(${i}, [col-start] minmax(0,1fr) [col-end]) [full-end] !important` }),
      ],
    }));
    generatedRules.gridRowStart.push(new Rule({
      source: clonedSource,
      selector: `.d-grs${i}`,
      nodes: [
        declaration.clone({ prop: 'grid-row-start', value: `${i} !important` }),
      ],
    }));
    generatedRules.gridRowEnd.push(new Rule({
      source: clonedSource,
      selector: `.d-gre${i}`,
      nodes: [
        declaration.clone({ prop: 'grid-row-end', value: `${i} !important` }),
      ],
    }));
    generatedRules.gridRowSpan.push(new Rule({
      source: clonedSource,
      selector: `.d-gr${i}`,
      nodes: [
        declaration.clone({ prop: 'grid-row', value: `span ${i} / span ${i} !important` }),
      ],
    }));
  }

  // As many columns as fit. The min() keeps a container narrower than the stop from overflowing.
  ['fit', 'fill'].forEach(mode => {
    GRID_AUTO_COLUMN_STOPS.forEach(stop => {
      generatedRules.gridColumns.push(new Rule({
        source: clonedSource,
        selector: `.d-g-cols-${mode}-${stop}`,
        nodes: [
          declaration.clone({ prop: 'grid-template-columns', value: `repeat(auto-${mode}, minmax(min(100%, var(--dt-layout-${stop})), 1fr)) !important` }),
        ],
      }));
    });
  });
}

/**
 * Generate gap utility classes.
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function gapUtilities (clonedSource, declaration) {
  // Helper to generate gap rules for a given stop and token
  function generateGapRules (stop, tokenVar) {
    generatedRules.gap.push(new Rule({
      source: clonedSource,
      selector: `.d-g${stop}`,
      nodes: [
        declaration.clone({ prop: 'gap', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.rowGap.push(new Rule({
      source: clonedSource,
      selector: `.d-rg${stop}`,
      nodes: [
        declaration.clone({ prop: 'row-gap', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.columnGap.push(new Rule({
      source: clonedSource,
      selector: `.d-cg${stop}`,
      nodes: [
        declaration.clone({ prop: 'column-gap', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.gapEveryChild.push(new Rule({
      source: clonedSource,
      selector: `.d-g${stop} > *`,
      nodes: [
        declaration.clone({ prop: '--fl-gap', value: tokenVar }),
        declaration.clone({ prop: 'margin', value: 'unset' }),
      ],
    }));
    generatedRules.columnGapEveryChild.push(new Rule({
      source: clonedSource,
      selector: `.d-cg${stop} > *`,
      nodes: [
        declaration.clone({ prop: '--fl-gap', value: tokenVar }),
        declaration.clone({ prop: 'margin', value: 'unset' }),
      ],
    }));

    // TODO: Deprecated classes, remove on our next migration. https://dialpad.atlassian.net/browse/DLT-1763
    generatedRules.gridGap.push(new Rule({
      source: clonedSource,
      selector: `.d-gg${stop}`,
      nodes: [
        declaration.clone({ prop: 'grid-gap', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.gridRowGap.push(new Rule({
      source: clonedSource,
      selector: `.d-grg${stop}`,
      nodes: [
        declaration.clone({ prop: 'grid-row-gap', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.gridColumnGap.push(new Rule({
      source: clonedSource,
      selector: `.d-gcg${stop}`,
      nodes: [
        declaration.clone({ prop: 'grid-column-gap', value: `${tokenVar} !important` }),
      ],
    }));
  }

  // All gap values have exact spacing token matches (0-64px)
  Object.keys(GAP_SPACES_SPACING).forEach(stop => {
    const tokenVar = `var(--dt-spacing-${GAP_SPACES_SPACING[stop]})`;
    generateGapRules(stop, tokenVar);
  });
}

/**
 * Generate Layout utility classes (position: top, right, bottom, left, inset).
 * Uses three-tier token approach:
 * - Tier 1 (0-64px): Use --dt-spacing-* tokens
 * - Tier 2 (64px+ exact match): Use --dt-layout-* tokens
 * - Tier 3 (no exact match): Use --dt-size-* tokens (deprecated)
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function layoutUtilities (clonedSource, declaration) {
  // Helper to generate position rules for a given size and token
  function generatePositionRules (size, tokenVar) {
    generatedRules.positionTop.push(new Rule({
      source: clonedSource,
      selector: `.d-t${size}`,
      nodes: [
        declaration.clone({ prop: 'inset-block-start', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.positionRight.push(new Rule({
      source: clonedSource,
      selector: `.d-r${size}`,
      nodes: [
        declaration.clone({ prop: 'inset-inline-end', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.positionBottom.push(new Rule({
      source: clonedSource,
      selector: `.d-b${size}`,
      nodes: [
        declaration.clone({ prop: 'inset-block-end', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.positionLeft.push(new Rule({
      source: clonedSource,
      selector: `.d-l${size}`,
      nodes: [
        declaration.clone({ prop: 'inset-inline-start', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.positionVertical.push(new Rule({
      source: clonedSource,
      selector: `.d-y${size}`,
      nodes: [
        declaration.clone({ prop: 'inset-block', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.positionHorizontal.push(new Rule({
      source: clonedSource,
      selector: `.d-x${size}`,
      nodes: [
        declaration.clone({ prop: 'inset-inline', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.positionAll.push(new Rule({
      source: clonedSource,
      selector: `.d-all${size}`,
      nodes: [
        declaration.clone({ prop: 'inset', value: `${tokenVar} !important` }),
      ],
    }));
  }

  // Tier 1: Spacing tokens (0-64px) - exact matches
  Object.keys(POSITION_SIZES_SPACING).forEach(size => {
    const tokenVar = `var(--dt-spacing-${POSITION_SIZES_SPACING[size]})`;
    generatePositionRules(size, tokenVar);
  });

  // Tier 2: Layout tokens (64px+) - exact matches
  Object.keys(POSITION_SIZES_LAYOUT).forEach(size => {
    const tokenVar = `var(--dt-layout-${POSITION_SIZES_LAYOUT[size]})`;
    generatePositionRules(size, tokenVar);
  });

  // Tier 3: Size tokens - values without exact spacing/layout matches
  Object.keys(POSITION_SIZES_DEPRECATED).forEach(size => {
    const tokenVar = `var(--dt-size-${POSITION_SIZES_DEPRECATED[size]})`;
    generatePositionRules(size, tokenVar);
  });
}

/**
 * Generate Sizing utility classes using a three-tier token approach:
 * - Tier 1 (0-42px): Use calc() from --dt-layout-base (backward-compat, deprecated)
 * - Tier 2 (16px+): Use --dt-layout-* tokens (base-64 scale)
 * - Tier 3 (no layout match): Use --dt-size-* tokens (legacy, deprecated)
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function sizingUtilities (clonedSource, declaration) {
  // Helper to generate all sizing rules for a given size and token
  function generateSizingRules (size, tokenVar) {
    generatedRules.fixedHeight.push(new Rule({
      source: clonedSource,
      selector: `.d-h${size}`,
      nodes: [
        declaration.clone({ prop: 'block-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.minHeight.push(new Rule({
      source: clonedSource,
      selector: `.d-hmn${size}`,
      nodes: [
        declaration.clone({ prop: 'min-block-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.maxHeight.push(new Rule({
      source: clonedSource,
      selector: `.d-hmx${size}`,
      nodes: [
        declaration.clone({ prop: 'max-block-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.fixedWidth.push(new Rule({
      source: clonedSource,
      selector: `.d-w${size}`,
      nodes: [
        declaration.clone({ prop: 'inline-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.minWidth.push(new Rule({
      source: clonedSource,
      selector: `.d-wmn${size}`,
      nodes: [
        declaration.clone({ prop: 'min-inline-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.maxWidth.push(new Rule({
      source: clonedSource,
      selector: `.d-wmx${size}`,
      nodes: [
        declaration.clone({ prop: 'max-inline-size', value: `${tokenVar} !important` }),
      ],
    }));
  }

  // Tier 1: Small sizes (0-42px) — backward-compat, uses calc from layout base
  Object.keys(WIDTH_HEIGHTS_SPACING).forEach(size => {
    const tokenVar = size === '0' ? '0' : `calc(var(--dt-layout-base) * ${size} / 64)`;
    generateSizingRules(size, tokenVar);
    // d-h-0 and siblings replace d-h0. Emitted beside it, not with the other token stops, so renaming
    // never changes which rule wins. Unlike d-h-25, d-h-0 therefore loses to d-size-{stop}.
    if (size === '0') generateSizingRules('-0', tokenVar);
  });

  // Tier 2: Layout sizes (16px+) with layout tokens
  Object.keys(WIDTH_HEIGHTS_LAYOUT).forEach(size => {
    const tokenVar = `var(--dt-layout-${WIDTH_HEIGHTS_LAYOUT[size]})`;
    generateSizingRules(size, tokenVar);
  });

  // Tier 3: Deprecated sizes (no layout match) with old size tokens
  // These classes are kept for backwards compatibility but will be removed in v11
  Object.keys(WIDTH_HEIGHTS_DEPRECATED).forEach(size => {
    const tokenVar = `var(--dt-size-${WIDTH_HEIGHTS_DEPRECATED[size]})`;
    generateSizingRules(size, tokenVar);
  });
}

/**
 * Generate Margin utility classes.
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function marginUtilities (clonedSource, declaration) {
  // Helper to generate margin rules for a given size and token
  function generateMarginRules (size, tokenVar) {
    generatedRules.marginTop.push(new Rule({
      source: clonedSource,
      selector: `.d-mt${size}`,
      nodes: [
        declaration.clone({ prop: 'margin-block-start', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.marginRight.push(new Rule({
      source: clonedSource,
      selector: `.d-mr${size}`,
      nodes: [
        declaration.clone({ prop: 'margin-inline-end', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.marginBottom.push(new Rule({
      source: clonedSource,
      selector: `.d-mb${size}`,
      nodes: [
        declaration.clone({ prop: 'margin-block-end', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.marginLeft.push(new Rule({
      source: clonedSource,
      selector: `.d-ml${size}`,
      nodes: [
        declaration.clone({ prop: 'margin-inline-start', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.marginHorizontal.push(new Rule({
      source: clonedSource,
      selector: `.d-mx${size}`,
      nodes: [
        declaration.clone({ prop: 'margin-inline', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.marginVertical.push(new Rule({
      source: clonedSource,
      selector: `.d-my${size}`,
      nodes: [
        declaration.clone({ prop: 'margin-block', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.marginAll.push(new Rule({
      source: clonedSource,
      selector: `.d-m${size}`,
      nodes: [
        declaration.clone({ prop: 'margin', value: `${tokenVar} !important` }),
      ],
    }));
  }

  // Tier 1: Spacing tokens (0-64px) - exact matches
  Object.keys(MARGIN_SIZES_SPACING).forEach(size => {
    const tokenVar = `var(--dt-spacing-${MARGIN_SIZES_SPACING[size]})`;
    generateMarginRules(size, tokenVar);
  });

  // Tier 2: Layout tokens (64px+) - exact matches
  Object.keys(MARGIN_SIZES_LAYOUT).forEach(size => {
    const tokenVar = `var(--dt-layout-${MARGIN_SIZES_LAYOUT[size]})`;
    generateMarginRules(size, tokenVar);
  });
}

/**
 * Generate Padding utility classes.
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function paddingUtilities (clonedSource, declaration) {
  // Helper to generate padding rules for a given size and token
  function generatePaddingRules (size, tokenVar) {
    generatedRules.paddingTop.push(new Rule({
      source: clonedSource,
      selector: `.d-pt${size}`,
      nodes: [
        declaration.clone({ prop: 'padding-block-start', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.paddingRight.push(new Rule({
      source: clonedSource,
      selector: `.d-pr${size}`,
      nodes: [
        declaration.clone({ prop: 'padding-inline-end', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.paddingBottom.push(new Rule({
      source: clonedSource,
      selector: `.d-pb${size}`,
      nodes: [
        declaration.clone({ prop: 'padding-block-end', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.paddingLeft.push(new Rule({
      source: clonedSource,
      selector: `.d-pl${size}`,
      nodes: [
        declaration.clone({ prop: 'padding-inline-start', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.paddingHorizontal.push(new Rule({
      source: clonedSource,
      selector: `.d-px${size}`,
      nodes: [
        declaration.clone({ prop: 'padding-inline', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.paddingVertical.push(new Rule({
      source: clonedSource,
      selector: `.d-py${size}`,
      nodes: [
        declaration.clone({ prop: 'padding-block', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.paddingAll.push(new Rule({
      source: clonedSource,
      selector: `.d-p${size}`,
      nodes: [
        declaration.clone({ prop: 'padding', value: `${tokenVar} !important` }),
      ],
    }));
  }

  // Tier 1: Spacing tokens (0-64px) - exact matches
  Object.keys(PADDING_SIZES_SPACING).forEach(size => {
    const tokenVar = `var(--dt-spacing-${PADDING_SIZES_SPACING[size]})`;
    generatePaddingRules(size, tokenVar);
  });

  // Tier 2: Layout tokens (64px+) - exact matches
  Object.keys(PADDING_SIZES_LAYOUT).forEach(size => {
    const tokenVar = `var(--dt-layout-${PADDING_SIZES_LAYOUT[size]})`;
    generatePaddingRules(size, tokenVar);
  });
}

/**
 * Generate token-stop-based sizing utility classes.
 * These use the layout token stop as the class name (d-h-25 = var(--dt-layout-25) = 16px).
 * Hyphen between prefix and stop distinguishes from pixel-based classes (d-h25 = 25px).
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function tokenSizingUtilities (clonedSource, declaration) {
  LAYOUT_STOPS.forEach(stop => {
    const tokenVar = `var(--dt-layout-${stop})`;

    generatedRules.tokenFixedHeight.push(new Rule({
      source: clonedSource,
      selector: `.d-h-${stop}`,
      nodes: [
        declaration.clone({ prop: 'block-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.tokenMinHeight.push(new Rule({
      source: clonedSource,
      selector: `.d-hmn-${stop}`,
      nodes: [
        declaration.clone({ prop: 'min-block-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.tokenMaxHeight.push(new Rule({
      source: clonedSource,
      selector: `.d-hmx-${stop}`,
      nodes: [
        declaration.clone({ prop: 'max-block-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.tokenFixedWidth.push(new Rule({
      source: clonedSource,
      selector: `.d-w-${stop}`,
      nodes: [
        declaration.clone({ prop: 'inline-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.tokenMinWidth.push(new Rule({
      source: clonedSource,
      selector: `.d-wmn-${stop}`,
      nodes: [
        declaration.clone({ prop: 'min-inline-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.tokenMaxWidth.push(new Rule({
      source: clonedSource,
      selector: `.d-wmx-${stop}`,
      nodes: [
        declaration.clone({ prop: 'max-inline-size', value: `${tokenVar} !important` }),
      ],
    }));
    generatedRules.tokenSize.push(new Rule({
      source: clonedSource,
      selector: `.d-size-${stop}`,
      nodes: [
        declaration.clone({ prop: 'inline-size', value: `${tokenVar} !important` }),
        declaration.clone({ prop: 'block-size', value: `${tokenVar} !important` }),
      ],
    }));
  });
}

/**
 * Generate flex-basis utility classes on the layout scale, plus auto and 0.
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function tokenFlexBasisUtilities (clonedSource, declaration) {
  const values = [
    ['auto', 'auto'],
    [0, '0'],
    ...LAYOUT_STOPS.map(stop => [stop, `var(--dt-layout-${stop})`]),
  ];

  values.forEach(([name, value]) => {
    generatedRules.tokenFlexBasis.push(new Rule({
      source: clonedSource,
      selector: `.d-fl-basis-${name}`,
      nodes: [
        declaration.clone({ prop: 'flex-basis', value: `${value} !important` }),
      ],
    }));
  });
}

/**
 * Generate token-stop-based margin utility classes with logical property aliases.
 * Physical and logical names are comma-grouped (d-mt-100, d-mbs-100 share one rule).
 * Negative margins use d-mt-n{stop} / d-mbs-n{stop} notation.
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function tokenMarginUtilities (clonedSource, declaration) {
  function generateTokenMarginRules (classStop, tokenVar) {
    generatedRules.tokenMarginAll.push(new Rule({
      source: clonedSource,
      selector: `.d-m-${classStop}`,
      nodes: [declaration.clone({ prop: 'margin', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenMarginTop.push(new Rule({
      source: clonedSource,
      selector: `.d-mt-${classStop}, .d-mbs-${classStop}`,
      nodes: [declaration.clone({ prop: 'margin-block-start', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenMarginRight.push(new Rule({
      source: clonedSource,
      selector: `.d-mr-${classStop}, .d-mie-${classStop}`,
      nodes: [declaration.clone({ prop: 'margin-inline-end', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenMarginBottom.push(new Rule({
      source: clonedSource,
      selector: `.d-mb-${classStop}, .d-mbe-${classStop}`,
      nodes: [declaration.clone({ prop: 'margin-block-end', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenMarginLeft.push(new Rule({
      source: clonedSource,
      selector: `.d-ml-${classStop}, .d-mis-${classStop}`,
      nodes: [declaration.clone({ prop: 'margin-inline-start', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenMarginHorizontal.push(new Rule({
      source: clonedSource,
      selector: `.d-mx-${classStop}`,
      nodes: [declaration.clone({ prop: 'margin-inline', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenMarginVertical.push(new Rule({
      source: clonedSource,
      selector: `.d-my-${classStop}`,
      nodes: [declaration.clone({ prop: 'margin-block', value: `${tokenVar} !important` })],
    }));
  }

  SPACING_STOPS.forEach(stop => {
    generateTokenMarginRules(stop, `var(--dt-spacing-${stop})`);
    if (stop !== 0) {
      generateTokenMarginRules(`n${stop}`, `var(--dt-spacing-${stop}-negative)`);
    }
  });
}

/**
 * Generate token-stop-based padding utility classes with logical property aliases.
 * Physical and logical names are comma-grouped (d-pt-100, d-pbs-100 share one rule).
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function tokenPaddingUtilities (clonedSource, declaration) {
  function generateTokenPaddingRules (classStop, tokenVar) {
    generatedRules.tokenPaddingAll.push(new Rule({
      source: clonedSource,
      selector: `.d-p-${classStop}`,
      nodes: [declaration.clone({ prop: 'padding', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPaddingTop.push(new Rule({
      source: clonedSource,
      selector: `.d-pt-${classStop}, .d-pbs-${classStop}`,
      nodes: [declaration.clone({ prop: 'padding-block-start', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPaddingRight.push(new Rule({
      source: clonedSource,
      selector: `.d-pr-${classStop}, .d-pie-${classStop}`,
      nodes: [declaration.clone({ prop: 'padding-inline-end', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPaddingBottom.push(new Rule({
      source: clonedSource,
      selector: `.d-pb-${classStop}, .d-pbe-${classStop}`,
      nodes: [declaration.clone({ prop: 'padding-block-end', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPaddingLeft.push(new Rule({
      source: clonedSource,
      selector: `.d-pl-${classStop}, .d-pis-${classStop}`,
      nodes: [declaration.clone({ prop: 'padding-inline-start', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPaddingHorizontal.push(new Rule({
      source: clonedSource,
      selector: `.d-px-${classStop}`,
      nodes: [declaration.clone({ prop: 'padding-inline', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPaddingVertical.push(new Rule({
      source: clonedSource,
      selector: `.d-py-${classStop}`,
      nodes: [declaration.clone({ prop: 'padding-block', value: `${tokenVar} !important` })],
    }));
  }

  SPACING_STOPS.forEach(stop => {
    generateTokenPaddingRules(stop, `var(--dt-spacing-${stop})`);
  });
}

/**
 * Generate token-stop-based gap utility classes.
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function tokenGapUtilities (clonedSource, declaration) {
  function generateTokenGapRules (stop, tokenVar) {
    generatedRules.tokenGap.push(new Rule({
      source: clonedSource,
      selector: `.d-g-${stop}`,
      nodes: [declaration.clone({ prop: 'gap', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenRowGap.push(new Rule({
      source: clonedSource,
      selector: `.d-rg-${stop}`,
      nodes: [declaration.clone({ prop: 'row-gap', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenColumnGap.push(new Rule({
      source: clonedSource,
      selector: `.d-cg-${stop}`,
      nodes: [declaration.clone({ prop: 'column-gap', value: `${tokenVar} !important` })],
    }));
  }

  SPACING_STOPS.forEach(stop => {
    generateTokenGapRules(stop, `var(--dt-spacing-${stop})`);
  });
}

/**
 * Generate token-stop-based position (inset) utility classes.
 * Negative variants use d-t-n{stop} notation.
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 */
function tokenPositionUtilities (clonedSource, declaration) {
  function generateTokenPositionRules (classStop, tokenVar) {
    generatedRules.tokenPositionTop.push(new Rule({
      source: clonedSource,
      selector: `.d-t-${classStop}, .d-ibs-${classStop}`,
      nodes: [declaration.clone({ prop: 'inset-block-start', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPositionRight.push(new Rule({
      source: clonedSource,
      selector: `.d-r-${classStop}, .d-iie-${classStop}`,
      nodes: [declaration.clone({ prop: 'inset-inline-end', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPositionBottom.push(new Rule({
      source: clonedSource,
      selector: `.d-b-${classStop}, .d-ibe-${classStop}`,
      nodes: [declaration.clone({ prop: 'inset-block-end', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPositionLeft.push(new Rule({
      source: clonedSource,
      selector: `.d-l-${classStop}, .d-iis-${classStop}`,
      nodes: [declaration.clone({ prop: 'inset-inline-start', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPositionVertical.push(new Rule({
      source: clonedSource,
      selector: `.d-y-${classStop}`,
      nodes: [declaration.clone({ prop: 'inset-block', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPositionHorizontal.push(new Rule({
      source: clonedSource,
      selector: `.d-x-${classStop}`,
      nodes: [declaration.clone({ prop: 'inset-inline', value: `${tokenVar} !important` })],
    }));
    generatedRules.tokenPositionAll.push(new Rule({
      source: clonedSource,
      selector: `.d-all-${classStop}`,
      nodes: [declaration.clone({ prop: 'inset', value: `${tokenVar} !important` })],
    }));
  }

  SPACING_STOPS.forEach(stop => {
    generateTokenPositionRules(stop, `var(--dt-spacing-${stop})`);
    if (stop !== 0) {
      generateTokenPositionRules(`n${stop}`, `var(--dt-spacing-${stop}-negative)`);
    }
  });
}

/**
 *
 * @param { Source } clonedSource
 * @param { Declaration } declaration
 * @private
 */
function _generateUtilities (clonedSource, declaration) {
  colorUtilities(clonedSource, declaration);
  opacityUtilities(clonedSource, declaration);
  flexColumnsUtilities(clonedSource, declaration);
  borderUtilities(clonedSource, declaration);
  gridUtilities(clonedSource, declaration);
  gapUtilities(clonedSource, declaration);
  layoutUtilities(clonedSource, declaration);
  sizingUtilities(clonedSource, declaration);
  marginUtilities(clonedSource, declaration);
  paddingUtilities(clonedSource, declaration);
  tokenSizingUtilities(clonedSource, declaration);
  tokenFlexBasisUtilities(clonedSource, declaration);
  tokenMarginUtilities(clonedSource, declaration);
  tokenPaddingUtilities(clonedSource, declaration);
  tokenGapUtilities(clonedSource, declaration);
  tokenPositionUtilities(clonedSource, declaration);
}

//        Selector variations         //

/**
 * Generate :hover, :focus, :focus-within and :focus-visible selectors
 * and modifies the rule selector for provided utility classes.
 * @param { Rule } rule
 * @private
 */
function _generateHoverFocusVariations (rule) {
  const backgroundGradientRegex = new RegExp(`\\.d-bgg-(${REGEX_OPTIONS.BACKGROUND_GRADIENTS})`);
  const fontColorRegex = /\.d-fc-(current|transparent|unset)/;
  const backgroundColorRegex = /\.d-bgc-(transparent|unset)/;
  const borderColorRegex = /\.d-bc-(current|transparent|unset)/;
  const boxShadowRegex = new RegExp(`\\.d-bs-(${REGEX_OPTIONS.BOX_SHADOWS})`);
  const textDecorationRegex = new RegExp(`\\.d-td-(${REGEX_OPTIONS.TEXT_DECORATION})`);
  const opacityRegex = new RegExp(`\\.d-o(${REGEX_OPTIONS.OPACITY_VARIATIONS})`);
  const outlineRegex = /\.d-ol-(focusring(?:-outset)?|none)(?![\w-])/;
  const found = [
    backgroundGradientRegex,
    fontColorRegex,
    backgroundColorRegex,
    borderColorRegex,
    boxShadowRegex,
    textDecorationRegex,
    opacityRegex,
    outlineRegex,
  ].some(regex => regex.test(rule.selector));

  if (
    !found ||
    rule.selectors.some(selector => REGEX_OPTIONS.HOVER_FOCUS_PREFIXES.test(selector))
  ) return;

  const selectors = rule.selectors.map(selector => appendHoverFocusSelectors(selector));
  rule.selector = selectors.filter(selector => !!selector).join(', ');
}

/**
 * @type {import('postcss').PluginCreator}
 */
module.exports = () => {
  return {
    postcssPlugin: 'postcss-dialtone-generators',
    Once (root) {
      // Reset all generated rules to avoid accumulating duplicates in watch mode
      Object.keys(generatedRules).forEach(key => { generatedRules[key] = []; });

      // Find a Rule with a Declaration child to use as clone template.
      // With @layer wrappers the tree structure varies, so walk to find one.
      let clonedSource;
      let declaration;
      root.walkRules(rule => {
        if (!declaration && rule.first && rule.first.type === 'decl') {
          clonedSource = rule.source;
          declaration = rule.first;
        }
      });
      if (!declaration) return;

      _generateUtilities(clonedSource, declaration);

      const rules = Object.values(generatedRules).flat();

      const layerRule = new AtRule({
        name: 'layer',
        params: 'dialtone.utilities',
        source: clonedSource,
      });
      rules.forEach(rule => layerRule.append(rule));
      root.append(layerRule);
    },
    Root (root) {
      root.walkRules(rule => {
        _generateHoverFocusVariations(rule);
      });
    },
  };
};

module.exports.postcss = true;
