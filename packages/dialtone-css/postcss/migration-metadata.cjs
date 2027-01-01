// Consume the preferred migration-helper authority; do not maintain a second stop map.
const {
  SIZING_MAP, SPACING_MAP, NEGATIVE_SPACING_MAP, RADIUS_MAP, RADIUS_PAIR_PREFIX_MAP, UTILITY_REVIEW_REQUIRED,
  MIGRATION_GUIDES, BASE_COLOR_FOREGROUND_MAP, BASE_COLOR_SURFACE_MAP, BASE_COLOR_BORDER_MAP,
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

// Base color utilities answer with the class for the same property: a foreground stop maps through the
// foreground map, a background stop through the surface map, a border or divide stop through the border map.
// A stop the helper does not map has no single semantic class, so it gets none rather than a guess.
const BASE_COLOR_MAPS = {
  fc: BASE_COLOR_FOREGROUND_MAP,
  bgc: BASE_COLOR_SURFACE_MAP,
  bc: BASE_COLOR_BORDER_MAP,
  divide: BASE_COLOR_BORDER_MAP,
};
const BASE_COLOR_DOCS = 'https://dialtone.dialpad.com/utilities/backgrounds/color.html';
const MODE_ISLAND_DOCS = 'https://dialtone.dialpad.com/components/mode-island.html#inverting';

function baseColorMetadata (name, hasClass) {
  const match = /^d-(bgc|fc|bc|divide)-(\w+)-(\d{2,4})$/.exec(name);
  if (!match) return null;
  const semantic = BASE_COLOR_MAPS[match[1]][`${match[2]}-${match[3]}`];
  const replacement = semantic && `d-${match[1]}-${semantic}`;
  const alternatives = replacement && hasClass(replacement) ? [replacement] : [];
  // The maps pair a stop with its nearest semantic class and do not record whether the color is identical.
  const guidance = alternatives.length
    ? `${alternatives[0]} is the closest semantic class; check the color.`
    : 'No automatic mapping; choose a semantic color class by hand.';
  return {
    deprecated: true,
    discouraged: true,
    category: 'color',
    reason: `Base color utilities are deprecated and will be removed in the future. ${guidance}`,
    alternatives,
    docs: BASE_COLOR_DOCS,
  };
}

// d-{fc|bgc|bc|divide}-success* are renamed d-{fc|bgc|bc|divide}-positive*, the same rename the success-to-positive
// helper applies to the other properties. The color docs say to avoid -inverted classes, so an inverted class gets
// no replacement class: the positive base class goes inside the v-dt-mode:invert directive.
function successColorMetadata (name, hasClass) {
  const match = /^d-(fc|bgc|bc|divide)-success((?:-(?:subtle|strong|opaque|inverted|hover))*)$/.exec(name);
  if (!match) return null;
  if (match[2].includes('-inverted')) {
    const base = `d-${match[1]}-positive${match[2].replace('-inverted', '')}`;
    return {
      deprecated: true,
      category: 'color',
      reason: `The success color utilities are deprecated, and the -inverted variants are discouraged. Use ${base} inside the v-dt-mode:invert directive.`,
      alternatives: [],
      docs: MODE_ISLAND_DOCS,
    };
  }
  const replacement = `d-${match[1]}-positive${match[2]}`;
  return {
    deprecated: true,
    category: 'color',
    reason: 'The success color utilities are deprecated. Use the positive equivalent.',
    alternatives: hasClass(replacement) ? [replacement] : [],
    docs: BASE_COLOR_DOCS,
  };
}

// Physical direction classes the utility docs badge as deprecated. Inset sides (d-t-*, d-l-*) are not badged.
const PHYSICAL_SPACING_CLASS = /^d-(mt|mr|mb|ml|pt|pr|pb|pl)-(n?\d+|auto|unset)$/;
const PHYSICAL_VALUE_CLASSES = {
  'd-ta-left': { logical: 'd-ta-start', page: 'typography/text-align' },
  'd-ta-right': { logical: 'd-ta-end', page: 'typography/text-align' },
  'd-r-horizontal': { logical: 'd-r-inline', page: 'interactivity/resize' },
  'd-r-vertical': { logical: 'd-r-block', page: 'interactivity/resize' },
};
// Grid left/right and start/end name opposite edges in right-to-left layouts, so none is offered as the replacement.
const PHYSICAL_GRID_CLASS = /^d-(ji|js)-(left|right)$/;
const GRID_PAGES = { ji: 'justify-items', js: 'justify-self' };

function logicalMetadata (reason, alternatives, page) {
  return {
    deprecated: true,
    category: 'logical-naming',
    reason,
    alternatives,
    docs: `https://dialtone.dialpad.com/utilities/${page}.html`,
  };
}

function logicalNameMetadata (name, hasClass) {
  const grid = PHYSICAL_GRID_CLASS.exec(name);
  if (grid) {
    return logicalMetadata(
      `Physical direction values are deprecated. Choose d-${grid[1]}-start or d-${grid[1]}-end by hand: ${grid[2]} can be the opposite edge in right-to-left layouts.`,
      [], `grid/${GRID_PAGES[grid[1]]}`,
    );
  }
  const side = PHYSICAL_SPACING_CLASS.exec(name);
  const twin = side
    ? { logical: `d-${LOGICAL_PREFIX[side[1]]}-${side[2]}`, page: `spacing/${side[1][0] === 'm' ? 'margin' : 'padding'}` }
    : PHYSICAL_VALUE_CLASSES[name];
  if (!twin || !hasClass(twin.logical)) return null;
  return logicalMetadata(
    'Physical direction names are deprecated. The logical class sets the same declarations.',
    [twin.logical], twin.page,
  );
}

// The families with a deprecated pixel-named class. utilityMetadata matches these lists, and the agent guidance
// check (.agents/evals/deprecated-names.mjs) imports them, so they must load with Node alone.
const sides = (prefix) => ['', ...'trblxy'].map(side => `${prefix}${side}`);
const INSET_FAMILIES = [...'trblxy', 'all'];
const SIZING_FAMILIES = ['h', 'w', 'hmn', 'hmx', 'wmn', 'wmx'];
const NEGATIVE_FAMILIES = [...sides('m'), ...INSET_FAMILIES]; // named `<family>n<number>`
const SPACING_FAMILIES = [...sides('m'), ...sides('p'), 'g', 'rg', 'cg', ...INSET_FAMILIES];
const RADIUS_FAMILIES = ['bar', 'btr', 'bbr', 'blr', 'brr'];
const GAP_FAMILIES = Object.keys(LEGACY_GAP_PREFIXES);

const SIZING_CLASS = new RegExp(`^d-(${SIZING_FAMILIES.join('|')})(\\d+)$`);
const NEGATIVE_CLASS = new RegExp(`^d-(${NEGATIVE_FAMILIES.join('|')})n(\\d+)$`);
const SPACING_CLASS = new RegExp(`^d-(${SPACING_FAMILIES.join('|')})(\\d+)$`);
const RADIUS_CLASS = new RegExp(`^d-(${RADIUS_FAMILIES.join('|')})(\\d+|-pill|-circle)$`);
const GAP_CLASS = new RegExp(`^d-(${GAP_FAMILIES.join('|')})(\\d+)$`);

const deprecatedClassFamilies = {
  // Followed by a number, as in `d-p8` or `d-mtn8`.
  numbered: [...new Set([
    ...SIZING_FAMILIES, ...NEGATIVE_FAMILIES.map(family => `${family}n`), ...SPACING_FAMILIES,
    ...RADIUS_FAMILIES, ...GAP_FAMILIES,
  ])],
  // Also deprecated as `-pill` and `-circle`: only the pairs are renamed, so `d-bar-pill` stays current.
  radiusPair: Object.keys(RADIUS_PAIR_PREFIX_MAP),
};

function utilityMetadata (name, hasClass = () => false) {
  const logical = logicalNameMetadata(name, hasClass);
  if (logical) return logical;
  const color = baseColorMetadata(name, hasClass) ?? successColorMetadata(name, hasClass);
  if (color) return color;
  let match;
  let replacement;
  let layoutReview = false;
  if ((match = SIZING_CLASS.exec(name))) {
    if (SIZING_MAP[match[2]]) replacement = `d-${match[1]}-${SIZING_MAP[match[2]]}`;
  } else if ((match = NEGATIVE_CLASS.exec(name))) {
    if (NEGATIVE_SPACING_MAP[match[2]]) replacement = `d-${match[1]}-n${NEGATIVE_SPACING_MAP[match[2]]}`;
  } else if ((match = SPACING_CLASS.exec(name))) {
    if (SPACING_MAP[match[2]]) replacement = `d-${match[1]}-${SPACING_MAP[match[2]]}`;
    layoutReview = ['g', 'cg'].includes(match[1]);
  } else if ((match = RADIUS_CLASS.exec(name))) {
    const prefix = RADIUS_PAIR_PREFIX_MAP[match[1]] || match[1];
    const stop = match[2].startsWith('-') ? match[2].slice(1) : RADIUS_MAP[match[2]];
    if (stop != null) replacement = `d-${prefix}-${stop}`;
  } else if ((match = GAP_CLASS.exec(name))) {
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
// doc.json. The flat `alternatives` keep only a single answer: one token for every context
// the record lists, which the helper applies, with no value change in any mode. A token
// whose replacement depends on the context (size stops) gets none.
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

module.exports = { utilityMetadata, tokenMetadata, deprecatedClassFamilies };
