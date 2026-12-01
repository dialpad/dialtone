// Consume the preferred migration-helper authority; do not maintain a second stop map.
const { SIZING_MAP, SPACING_MAP, NEGATIVE_SPACING_MAP, RADIUS_MAP, RADIUS_PAIR_PREFIX_MAP, SPACE_TOKEN_MAP, SIZE_LAYOUT_MAP, SIZE_BEYOND_LAYOUT_SCALE, UTILITY_REVIEW_REQUIRED } = require('./migration-guidance.json');
const LEGACY_GAP_PREFIXES = { flg: 'g', gg: 'g', grg: 'rg', gcg: 'cg' };
// Physical side/inset prefix -> logical twin (logical-naming rule). The generators emit both names
// in one rule, so the twin has identical declarations; the caller still checks that it exists.
const LOGICAL_PREFIX = {
  mt: 'mbs', mr: 'mie', mb: 'mbe', ml: 'mis',
  pt: 'pbs', pr: 'pie', pb: 'pbe', pl: 'pis',
  t: 'ibs', r: 'iie', b: 'ibe', l: 'iis',
};
const PHYSICAL_SIDE_CLASS = /^d-(mt|mr|mb|ml|pt|pr|pb|pl|t|r|b|l)-(.+)$/;
const scope = 'Legacy Dialtone 9 naming. For Dialtone 10, verify the installed target supports the replacement.';

// Names the logical twin only when the catalog has it, so the hint never points at a missing class.
function preferLogicalReplacement (replacement, hasClass) {
  const match = PHYSICAL_SIDE_CLASS.exec(replacement);
  const twin = match && `d-${LOGICAL_PREFIX[match[1]]}-${match[2]}`;
  return twin && hasClass(twin) ? twin : replacement;
}

function utilityMetadata (name, hasClass = () => false) {
  let match;
  let replacement;
  let layoutReview = false;
  if ((match = /^d-(h|w|hmn|hmx|wmn|wmx)(\d+)$/.exec(name))) {
    if (SIZING_MAP[match[2]]) replacement = `d-${match[1]}-${SIZING_MAP[match[2]]}`;
  } else if ((match = /^d-(m[trblxy]?|[trblxy]|all)n(\d+)$/.exec(name))) {
    if (NEGATIVE_SPACING_MAP[match[2]]) replacement = `d-${match[1]}-n${NEGATIVE_SPACING_MAP[match[2]]}`;
  } else if ((match = /^d-(m[trblxy]?|p[trblxy]?|g|rg|cg|[trblxy]|all)(\d+)$/.exec(name))) {
    if (SPACING_MAP[match[2]]) replacement = `d-${match[1]}-${SPACING_MAP[match[2]]}`;
    layoutReview = ['g', 'cg'].includes(match[1]);
  } else if ((match = /^d-(bar|btr|bbr|blr|brr)(\d+|-pill|-circle)$/.exec(name))) {
    const prefix = RADIUS_PAIR_PREFIX_MAP[match[1]] || match[1];
    const stop = match[2].startsWith('-') ? match[2].slice(1) : RADIUS_MAP[match[2]];
    if (stop != null) replacement = `d-${prefix}-${stop}`;
  } else if ((match = /^d-(flg|gg|grg|gcg)(\d+)$/.exec(name))) {
    const prefix = LEGACY_GAP_PREFIXES[match[1]];
    if (SPACING_MAP[match[2]]) replacement = `d-${prefix}-${SPACING_MAP[match[2]]}`;
    layoutReview = match[1] === 'flg';
  } else {
    return null;
  }
  if (replacement === name) return null;
  if (replacement) replacement = preferLogicalReplacement(replacement, hasClass);
  const reviewReason = UTILITY_REVIEW_REQUIRED[name];
  if (reviewReason) replacement = undefined;
  return {
    deprecated: true,
    category: 'migration',
    reason: `${scope} ${reviewReason || (replacement ? 'Use the corresponding token-stop class.' : 'No exact token-stop equivalent; manual review required.')}${layoutReview ? ' Legacy gap rules affect child margins and --fl-gap; manual layout review required before using native gap.' : ''}`,
    alternatives: replacement ? [replacement] : [],
    docs: 'https://dialtone.dialpad.com/guides/migration/',
  };
}

function tokenMetadata (name, deprecated) {
  if (name.startsWith('--dt-space-')) {
    const match = /^--dt-space-([0-9]+)(-negative)?$/.exec(name);
    const target = match && SPACE_TOKEN_MAP[match[1]];
    return {
      deprecated: true, category: 'migration',
      reason: `${scope} ${target ? 'For spacing properties, the replacement preserves the value; other contexts require manual review.' : 'No exact spacing equivalent; manual review required.'}`,
      alternatives: target ? [`--dt-${target}${match[2] || ''}`] : [],
    };
  }
  if (/^--dt-size-\d/.test(name)) {
    const stop = /^--dt-size-(\d+)$/.exec(name)?.[1];
    const route = SIZE_LAYOUT_MAP[stop] ? ` Layout routing maps this stop to --dt-layout-${SIZE_LAYOUT_MAP[stop]}.`
      : SIZE_BEYOND_LAYOUT_SCALE[stop] ? ` This stop (${SIZE_BEYOND_LAYOUT_SCALE[stop]}) is above the layout scale, so the helper leaves it as is with a TODO comment.` : '';
    return {
      deprecated: true, category: 'migration',
      reason: `${scope} Select size-to-layout in the migration helper; it routes each token by the CSS property of its own declaration.${route} Approved nearest-stop mappings intentionally change values. Tokens above the layout scale, and negative tokens outside spacing properties, stay as is with TODO comments. Tokens in other properties fall back to the layout map; unmapped tokens remain unchanged.`,
      alternatives: [],
    };
  }
  return deprecated ? {
    deprecated: true,
    reason: typeof deprecated === 'string' ? deprecated : 'Deprecated in the source token contract.',
    alternatives: [],
  } : null;
}

module.exports = { utilityMetadata, tokenMetadata };
