// Mapping: --dt-size-{stop} → --dt-spacing-{suffix}
// For tokens used in spacing context (padding, margin, gap, inset, etc.)
const SPACING_MAP = {
  0: 'spacing-0',     // 0px
  50: 'spacing-1',    // 0.5px → 1px (nearest non-subpixel)
  100: 'spacing-1',   // 1px
  200: 'spacing-25',  // 2px
  300: 'spacing-50',  // 4px
  350: 'spacing-75',  // 6px
  400: 'spacing-100', // 8px
  450: 'spacing-150', // 12px
  500: 'spacing-200', // 16px
  525: 'spacing-250', // 20px
  550: 'spacing-300', // 24px
  600: 'spacing-400', // 32px
  625: 'spacing-525', // 42px
  650: 'spacing-600', // 48px
  700: 'spacing-800', // 64px
};

// Mapping: --dt-size-{stop} → --dt-layout-{suffix}
// For tokens used in layout context (width, height, etc.)
// Exact matches are labeled; nearest-neighbor approximations note the delta.
const LAYOUT_MAP = {
  // Off-scale pixel-indexed exceptions (DLT-3330) — exact matches via Npx stops.
  // Old --dt-size-N stop at these pixel values has no scale-indexed layout equivalent;
  // route to the off-scale Npx token in layout-property context.
  100: '1px',   // 1px
  200: '2px',   // 2px
  400: '8px',   // 8px
  525: '20px',  // 20px
  550: '24px',  // 24px
  // Exact scale matches
  500: '25',    // 16px
  600: '50',    // 32px
  650: '75',    // 48px
  700: '100',   // 64px
  750: '150',   // 96px
  800: '200',   // 128px
  850: '300',   // 192px
  900: '400',   // 256px
  950: '600',   // 384px
  1000: '800',  // 512px
  1050: '1200', // 768px
  1100: '1600', // 1024px
  // Nearest-neighbor (no exact match in --dt-layout-* scale)
  825: '250',   // 164px → 160px (Δ4px)
  875: '350',   // 216px → 224px (Δ8px)
  905: '400',   // 264px → 256px (Δ8px)
  925: '500',   // 332px → 320px (Δ12px)
  975: '700',   // 464px → 448px (Δ16px)
  1020: '1000', // 628px → 640px (Δ12px)
  1040: '1200', // 764px → 768px (Δ4px)
  1060: '1300', // 828px → 832px (Δ4px)
  1080: '1400', // 912px → 896px (Δ16px)
  // Previously missing — these old stops silently passed through
  720: '100',   // 72px → 64px (Δ8px)
  730: '125',   // 84px → 80px (Δ4px)
  760: '150',   // 102px → 96px (Δ6px)
  775: '175',   // 114px → 112px (Δ2px)
};

// Stops above the --dt-layout-* scale (max 1024px at layout-1600), with their px value.
// No token is that large, so these are left as is with a TODO for manual review.
const BEYOND_LAYOUT_SCALE = {
  1115: '1140px',
  1120: '1268px',
  1125: '1280px',
  1130: '1340px',
  1150: '1536px',
  1200: '2048px',
};

// Valid stops for semantic border and radius tokens
const BORDER_STOPS = new Set([0, 50, 100, 150, 200, 300, 400]);
const RADIUS_STOPS = new Set([0, 100, 200, 300, 350, 400, 450, 500, 600]);

// ── Token rewrites per route ───────────────────────────────────────────────
// Each takes the whole token, its stop and its '-negative' suffix ('' if none),
// and returns the replacement, or the token unchanged when the route has no match.

function toSpacing (token, stop, negative) {
  const target = SPACING_MAP[stop];
  return target ? `var(--dt-${target}${negative})` : token;
}

function toLayout (token, stop, negative) {
  return !negative && LAYOUT_MAP[stop] ? `var(--dt-layout-${LAYOUT_MAP[stop]})` : token;
}

function toBorder (token, stop, negative) {
  return !negative && BORDER_STOPS.has(stop) ? `var(--dt-size-border-${stop})` : token;
}

function toRadius (token, stop, negative) {
  return !negative && RADIUS_STOPS.has(stop) ? `var(--dt-size-radius-${stop})` : token;
}

// Spacing property names (physical + logical)
const SPACING_PROPS =
  'padding(?:-(?:top|right|bottom|left|block(?:-(?:start|end))?|inline(?:-(?:start|end))?))?|' +
  'margin(?:-(?:top|right|bottom|left|block(?:-(?:start|end))?|inline(?:-(?:start|end))?))?|' +
  'gap|row-gap|column-gap|' +
  'inset(?:-(?:block(?:-(?:start|end))?|inline(?:-(?:start|end))?))?|' +
  // Custom properties whose name contains spacing-related keywords
  // e.g. --badge-padding-x, --badge-gap, --badge-letter-spacing
  '--[a-z0-9-]*(?:padding|margin|gap|spacing|inset|offset)[a-z0-9-]*';

// Layout property names (physical + logical)
const LAYOUT_PROPS =
  '(?:min-|max-)?width|' +
  '(?:min-|max-)?height|' +
  'flex-basis|' +
  '(?:min-|max-)?inline-size|' +
  '(?:min-|max-)?block-size|' +
  // Custom properties whose name contains layout-related keywords
  // e.g. --badge-min-width
  // Note: "height" is intentionally excluded — "line-height" custom props would misroute.
  // Note: "radius" is handled by RADIUS_PROPS, not here.
  '--[a-z0-9-]*(?:width|basis)[a-z0-9-]*';

// Border-width property names → --dt-size-border-*
// Matches border shorthand, border-width, directional border-*, outline, outline-width.
// Does NOT match border-color, border-style, border-image, or border-radius.
const BORDER_PROPS =
  'border(?:-(?:top|right|bottom|left|block(?:-(?:start|end))?|inline(?:-(?:start|end))?))?(?:-width)?|' +
  'outline(?:-width)?|' +
  // Custom properties with "border-width" in name (e.g. --popover-border-width)
  '--[a-z0-9-]*border-width[a-z0-9-]*';

// Border-radius property names → --dt-size-radius-*
const RADIUS_PROPS =
  'border-radius|' +
  'border-(?:top|bottom)-(?:left|right)-radius|' +
  'border-(?:start|end)-(?:start|end)-radius|' +
  // Custom properties with "radius" in name (e.g. --badge-radius, --notice-border-radius)
  '--[a-z0-9-]*radius[a-z0-9-]*';

// Routes in priority order: border and radius win custom names such as
// --x-border-width or --x-radius that also contain a layout keyword. A name only
// has to end in a routed property, so scroll-padding-block, grid-gap and
// -webkit-border-radius keep their route.
const ROUTES = [
  [new RegExp(`(?:${BORDER_PROPS})$`), toBorder],
  [new RegExp(`(?:${RADIUS_PROPS})$`), toRadius],
  [new RegExp(`(?:${SPACING_PROPS})$`), toSpacing],
  [new RegExp(`(?:${LAYOUT_PROPS})$`), toLayout],
];

// A property name (plain, vendor-prefixed, custom, a Less/Sass variable, or a camelCase
// style-binding key) that isn't the tail of a longer name.
const PROPERTY = '(?<![\\w-])(?:-{1,2}|[@$])?[a-z][a-zA-Z0-9_-]*';
// A declaration's value ends at ; { }, where the next declaration or attribute starts
// (name: or name=, but not == or =>, nor an operand in a ternary branch such as
// `? name :`, `+ name :` or `.name :`; `/` is left out so `*/ name:` still ends it), or
// where an inline style's tag closes ("> or '>), so a token is only ever routed by the
// property it belongs to. It may continue onto the next line. A block comment inside
// the value is skipped whole; a plain character never starts one, so each position has
// a single way to match (two would backtrack exponentially over a run of comments).
const VALUE_STOP = `(?<!(?:[?+*%&|]\\s*|\\.)[@$]?)${PROPERTY}\\s*(?::|=(?![=>]))|\\/\\*|["']\\s*\\/?>`;
const VALUE_CHAR = `(?:\\/\\*(?:(?!\\*\\/)[\\s\\S])*\\*\\/|(?!${VALUE_STOP})[^;{}])`;
const SIZE_TOKENS = /var\(--dt-size-([0-9]+)(-negative)?\)/g;

// Stylus is skipped: its declarations may omit the colon and end at a line break, so
// routing could claim a token for the wrong property. A whole <style lang="stylus">
// block is matched first and returned as is; .styl files are left out of the patterns.
const STYLUS_BLOCK = '<style\\b[^>]*\\blang=["\']styl(?:us)?["\'][^>]*>[\\s\\S]*?<\\/style>';

// Matches a Stylus block, a whole declaration holding a size token, or a token outside
// any declaration. Matching the declaration whole lets one pass route every value of a
// shorthand, and keeps its tokens away from the fallback.
function routeDeclaration (match, stylusBlock, property, colon, value) {
  if (stylusBlock) return match;
  // A token outside any declaration, or a property with no route, falls back to the
  // layout map, which only maps positive stops.
  if (!property) return match.replace(SIZE_TOKENS, (token, stop) => toLayout(token, Number(stop), ''));
  // Less/Sass variables follow the same name heuristics as custom properties, and
  // camelCase keys (Vue :style objects) the same as their kebab-case property.
  const name = property.replace(/^[@$]/, '--').replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  const route = ROUTES.find(([props]) => props.test(name))?.[1] ?? toLayout;
  const routed = value.replace(SIZE_TOKENS, (token, stop, negative = '') => route(token, Number(stop), negative));
  return `${property}${colon}${routed}`;
}

const MANUAL_REVIEW_TODO = {
  negative: (stop) =>
    `/* TODO: --dt-size-${stop}-negative left as is — no --dt-layout-* negative tokens exist, replace by hand */`,
  beyondScale: (stop) =>
    `/* TODO: --dt-size-${stop} left as is — ${BEYOND_LAYOUT_SCALE[stop]} is above the largest --dt-layout-* token (1024px), replace by hand */`,
};

export default {
  description:
    'Migrates --dt-size-* tokens based on the CSS property of their own declaration.\n' +
    '- Border properties (border, border-width, outline) → var(--dt-size-border-*)\n\t' +
      'eg. border: var(--dt-size-100) solid → border: var(--dt-size-border-100) solid\n' +
    '- Border-radius properties → var(--dt-size-radius-*)\n\t' +
      'eg. border-radius: var(--dt-size-300) → border-radius: var(--dt-size-radius-300)\n' +
    '- Spacing properties (padding, margin, gap, inset) → var(--dt-spacing-*)\n\t' +
      'eg. padding: var(--dt-size-400) → padding: var(--dt-spacing-100)\n' +
    '- Layout properties (width, height, min/max, flex-basis) → var(--dt-layout-*)\n\t' +
      'eg. width: var(--dt-size-700) → width: var(--dt-layout-100)\n' +
    '- Off-scale layout exceptions: width: var(--dt-size-400) → width: var(--dt-layout-8px)\n\t' +
      '(covers 100/200/400/525/550 stops → 1px/2px/8px/20px/24px in layout context only)\n' +
    '- Every value in a shorthand is routed by that shorthand property\n\t' +
      'eg. margin: var(--dt-size-500) var(--dt-size-400) → margin: var(--dt-spacing-200) var(--dt-spacing-100)\n' +
    '- Percentage tokens → var(--dt-layout-*-percent)\n\t' +
      'eg. var(--dt-size-100-percent) → var(--dt-layout-100-percent)\n' +
    '- Tokens above the layout scale (>1024px) are left as is with a TODO comment.\n' +
    '- Negative tokens map to var(--dt-spacing-*-negative) in spacing context. Anywhere else they are\n\t' +
      'left as is with a TODO comment, since no --dt-layout-*-negative tokens exist.\n' +
    '- Also converts calc(var(--dt-spacing-*) * -1) → var(--dt-spacing-*-negative).\n' +
    '- Tokens in any other property, or outside a declaration, fall back to the layout map.\n' +
    '- Stylus (.styl files and stylus/styl style blocks) is skipped: its tokens are left for manual review.\n' +
    '- Unmapped tokens pass through unchanged — the lint rule will flag them.\n',
  patterns: ['**/*.{css,less,scss,sass,html,vue,md,js,ts,jsx,tsx}'],
  globbyConfig: {
    ignore: ['**/dialtone_migration_helper/tests/**'],
  },
  expressions: [
    // Percentage tokens → --dt-layout-*-percent (context-independent, straight prefix swap)
    {
      from: /var\(--dt-size-([0-9]+)-percent\)/g,
      to: (match, stop) => `var(--dt-layout-${stop}-percent)`,
    },
    // A Stylus block, left as is; each declaration holding a size token, routed by its
    // property; or a lone token, routed by the layout fallback.
    {
      from: new RegExp(
        `(${STYLUS_BLOCK})|(${PROPERTY})(\\s*:\\s*)(${VALUE_CHAR}*?var\\(--dt-size-[0-9]+(?:-negative)?\\)${VALUE_CHAR}*)` +
        '|var\\(--dt-size-[0-9]+\\)',
        'g',
      ),
      to: routeDeclaration,
    },
    // Negative and above-scale tokens left after routing → keep as is, flag for manual review.
    // Lookahead: skip tokens already flagged, so a second run adds nothing.
    // Lookbehind: skip tokens inside a block comment (a /* before them with no */
    // since), because the TODO's own */ would end that comment early.
    {
      from: new RegExp(
        `var\\(--dt-size-(?:([0-9]+)-negative|(${Object.keys(BEYOND_LAYOUT_SCALE).join('|')}))\\)` +
        '(?!\\s*\\/\\* TODO: --dt-size-)(?<!\\/\\*(?:(?!\\*\\/)[\\s\\S])*)',
        'g',
      ),
      to: (match, negativeStop, beyondStop) => negativeStop
        ? `${match} ${MANUAL_REVIEW_TODO.negative(negativeStop)}`
        : `${match} ${MANUAL_REVIEW_TODO.beyondScale(beyondStop)}`,
    },
    // Cleanup: calc(var(--dt-spacing-*) * -1) → var(--dt-spacing-*-negative)
    {
      from: /calc\(var\(--dt-spacing-([a-z0-9]+)\)\s*\*\s*-1\)/g,
      to: (match, stop) => `var(--dt-spacing-${stop}-negative)`,
    },
  ],
};
