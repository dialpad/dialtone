// Migration: deprecated `success` color tokens and utility classes → `positive`.
//
// Suffixes are enumerated and anchored so words like "successful" /
// "successfully" (which start with "success") are NOT matched — matches must
// be followed by `)`, end-of-class boundary, or one of the known suffix tails.

const SUFFIX_ALTERNATION =
  '-subtle-opaque-inverted|' +
  '-subtle-opaque|' +
  '-subtle-inverted|' +
  '-strong-inverted|' +
  '-opaque-inverted|' +
  '-inverted-hover|' +
  '-subtle|' +
  '-strong|' +
  '-opaque|' +
  '-inverted|' +
  '-hover';

const SUCCESS_WITH_SUFFIX = `success((?:${SUFFIX_ALTERNATION})?)`;

// Left-edge boundary: previous character must not be a class-name character.
// Prevents `my-d-fc-success` from being rewritten to `my-d-fc-positive`.
const CLASS_BOUNDARY_START = `(?<![A-Za-z0-9_-])`;

// Right-edge boundary for utility-class matches: end-of-string, whitespace,
// quote, `>`, `<`, `:`, `=`, `,`, `;`, `}`, `)`, `]`, `(`, `[`, `!`, `\``,
// `.`, `/`. Prevents `d-fc-successfoo` and partial extensions.
const CLASS_BOUNDARY_END = `(?=$|[\\s"'><:=,;{}()\\[\\]!\`./])`;

// Surface success-subtle-opaque is not an alias of positive-subtle-opaque: in dark
// mode it is 60% alpha and the positive token is 85%. Renaming it would change the
// color, so the variable is kept with a TODO and the class (which can't carry a
// comment) is left as is, both for manual review.
const isSubtleOpaqueSurface = (family, suffix) => ['surface', 'bgc'].includes(family) && suffix === '-subtle-opaque';
const SUBTLE_OPAQUE_TODO =
  '/* TODO: --dt-color-surface-success-subtle-opaque left as is — in dark mode it is 60% alpha but ' +
  '--dt-color-surface-positive-subtle-opaque is 85%, choose by hand */';

export default {
  description:
    'Renames deprecated `success` color references to `positive`.\n' +
    '- CSS variables: var(--dt-color-{foreground|surface|border|link}-success*) →\n\t' +
      'var(--dt-color-{foreground|surface|border|link}-positive*)\n\t' +
      'eg. var(--dt-color-foreground-success-strong) → var(--dt-color-foreground-positive-strong)\n' +
    '- Component-specific tokens: var(--dt-badge-color-background-success) →\n\t' +
      'var(--dt-badge-color-background-positive); var(--dt-inputs-color-border-success) →\n\t' +
      'var(--dt-inputs-color-border-positive).\n' +
    '- Utility classes: d-{fc|bgc|bc}-success* → d-{fc|bgc|bc}-positive*\n\t' +
      'eg. d-bgc-success-subtle-opaque → d-bgc-positive-subtle-opaque\n' +
    '- Suffix variants covered: -subtle, -strong, -opaque, -subtle-opaque,\n\t' +
      '-inverted, -subtle-inverted, -strong-inverted, -opaque-inverted,\n\t' +
      '-subtle-opaque-inverted, -hover, -inverted-hover.\n' +
    '- The match is anchored so unrelated identifiers like "successful" or\n\t' +
      '"successfully" are NOT touched.\n' +
    '- Except surface success-subtle-opaque, which is darker than positive-subtle-opaque in dark mode:\n\t' +
      'the CSS variable is kept with a TODO comment and d-bgc-success-subtle-opaque is left as is.\n',
  patterns: ['**/*.{css,less,scss,sass,styl,html,vue,md,js,ts,jsx,tsx}'],
  globbyConfig: {
    ignore: ['**/dialtone_migration_helper/tests/**'],
  },
  expressions: [
    // CSS variable: var(--dt-color-{role}-success{suffix?})
    {
      from: new RegExp(`var\\(--dt-color-(foreground|surface|border|link)-${SUCCESS_WITH_SUFFIX}\\)`, 'g'),
      to: (match, role, suffix) => isSubtleOpaqueSurface(role, suffix) ? match : `var(--dt-color-${role}-positive${suffix})`,
    },
    // Flag the kept success-subtle-opaque variable. Same guards as size-to-layout's TODO:
    // skip one already flagged, and one inside a block comment the TODO's */ would close.
    {
      from: new RegExp(
        'var\\(--dt-color-surface-success-subtle-opaque\\)' +
        '(?!\\s*\\/\\* TODO: --dt-color-surface-success-subtle-opaque)(?<!\\/\\*(?:(?!\\*\\/)[\\s\\S])*)',
        'g',
      ),
      to: (match) => `${match} ${SUBTLE_OPAQUE_TODO}`,
    },
    // Component-specific tokens that DLT-3331's initial sweep missed (no suffix variants).
    {
      from: /var\(--dt-badge-color-background-success\)/g,
      to: () => 'var(--dt-badge-color-background-positive)',
    },
    {
      from: /var\(--dt-inputs-color-border-success\)/g,
      to: () => 'var(--dt-inputs-color-border-positive)',
    },
    // Utility class: d-{fc|bgc|bc}-success{suffix?}. d-fc-* covers stragglers
    // from the base-to-semantic foreground rename.
    {
      from: new RegExp(`${CLASS_BOUNDARY_START}d-(fc|bgc|bc)-${SUCCESS_WITH_SUFFIX}${CLASS_BOUNDARY_END}`, 'g'),
      to: (match, prefix, suffix) => isSubtleOpaqueSurface(prefix, suffix) ? match : `d-${prefix}-positive${suffix}`,
    },
  ],
};
