// Consume the preferred migration-helper authority; do not maintain a second stop map.
const {
  SIZING_MAP, SPACING_MAP, NEGATIVE_SPACING_MAP, RADIUS_MAP, RADIUS_PAIR_PREFIX_MAP, UTILITY_REVIEW_REQUIRED,
  MIGRATION_GUIDES,
} = require('./migration-guidance.json');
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

// `record` is the token's source deprecation record ({ migration, replacements }) from
// doc.json. The flat `alternatives` keep only an answer that holds in every context: one
// token for all of them, which the helper applies, with no value change in any mode. A
// token whose replacement depends on the context (size stops) gets none.
function tokenMetadata (name, deprecated, record) {
  if (record) {
    const tokens = new Set(record.replacements.map(entry => entry.token));
    const exact = tokens.size === 1 &&
      record.replacements.every(entry => entry.token && entry.automated === true && !entry.valueChange);
    return {
      deprecated: true,
      category: 'migration',
      reason: typeof deprecated === 'string' ? deprecated : 'Deprecated in the source token contract.',
      alternatives: exact ? [...tokens] : [],
      replacementsByContext: record.replacements,
      migration: record.migration,
      docs: MIGRATION_GUIDES[record.migration] ?? MIGRATION_GUIDES['space-to-spacing'],
    };
  }
  return deprecated ? {
    deprecated: true,
    reason: typeof deprecated === 'string' ? deprecated : 'Deprecated in the source token contract.',
    alternatives: [],
  } : null;
}

module.exports = { utilityMetadata, tokenMetadata };
