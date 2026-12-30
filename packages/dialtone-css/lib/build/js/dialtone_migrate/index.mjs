#!/usr/bin/env node
/* eslint-disable max-lines */
/* eslint-disable complexity */

/**
 * @fileoverview Master migration script for Dialtone next major version.
 *
 * Orchestrates all individual migration scripts in the correct order.
 * Supports selective execution, dry-run mode, and a health-check to
 * report which migrations are still needed.
 *
 * Usage:
 *   npx dialtone-migrate [options]
 *
 * Options:
 *   --cwd <path>       Working directory (default: cwd)
 *   --dry-run          Show changes without applying them
 *   --yes              Apply all changes without prompting
 *   --health-check     Report migration status without modifying files
 *   --all              Run all required migrations without selection prompt
 *   --include-opt-in   Also run opt-in migrations (with --all, or on its own = everything)
 *   --only <ids>       Comma-separated list of migration IDs to run (in supplied order,
 *                      color-stops and stack-gap-to-spacing first)
 *   --from-9           color-stops and stack-gap-to-spacing only: this folder is on Dialtone
 *                      9.191 or earlier (7 and 8 too) and not yet converted. A new-only value
 *                      on either scale refuses both, unless --only names just one of them
 *   --package <path>   Import path for injected component imports, written as given
 *                      (default: the path the app already imports from). Useful under
 *                      a custom package alias (e.g. @dialpad/dialtone-next/vue).
                     Applies to flex-to-stack, typography.
  --no-import        Don't add component imports: flex-to-stack, typography, and
                     icon-components (which then only lists)
 *   --link-transforms <list>  link-rendering only: comma-separated transforms to run
 *                      (button-nav, link-nav, underline; default: all)
 *   --include-markdown link-rendering only: also walk .md files
 *   --help             Show help
 *
 * Examples:
 *   npx dialtone-migrate
 *   npx dialtone-migrate --health-check --cwd ./src
 *   npx dialtone-migrate --all --dry-run
 *   npx dialtone-migrate --only border-radius,hsl-to-oklch
 *   npx dialtone-migrate --only typography,text-variant --dry-run
 */

import { spawn, execFileSync } from 'node:child_process';
import fs from 'fs/promises';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'node:url';
import { transformContent as transformTextVariant } from '../dialtone_migrate_text_variant/index.mjs';
import { transformContent as transformIconComponents } from '../dialtone_migrate_icon_components/index.mjs';
import { listCandidates as listStackWrap } from '../dialtone_migrate_stack_wrap/index.mjs';
import { stackWrapSupport } from './stack_wrap_support.mjs';
import { ALL_TRANSFORMS as LINK_TRANSFORMS, readLinkTransforms } from '../dialtone_migrate_link_rendering/index.mjs';
import { gitEnvironment } from './git_environment.mjs';
import { applyConfigUntilStable, isLikelyMinified } from './config_migration.mjs';
import {
  MIGRATE_COMMAND, SCALES, applyScalePlan, changedLines, convertedLine, foundNothing, keptLines, leftLines, planScale,
  covers, refusalLines, unfinishedLines,
} from './scale_plan.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------------------------------------------------------------------
// Migration registry
// ---------------------------------------------------------------------------

/**
 * @typedef {object} Migration
 * @property {string} id           - Unique identifier
 * @property {string} name         - Display name
 * @property {string} description  - Short description
 * @property {'required'|'opt-in'} category
 * @property {'config'|'standalone'|'manual'} type
 * @property {string} [configName] - Config filename for migration-helper type
 * @property {string} [scriptDir]  - Directory name for standalone scripts
 * @property {boolean} [supportsPackageArg] - Forward --package to this standalone script
 * @property {boolean} [supportsLinkRenderingArgs] - Forward --include-markdown and
 *   --link-transforms to this standalone script
 * @property {boolean} [reportOnly] - The standalone script only lists changes, so its run is
 *   reported as manual work
 * @property {string[]} [extraArgs] - Extra CLI args to forward
 * @property {'color'|'gap'} [scale] - Changes values that scale_plan.mjs decides on; runs first
 * @property {'gap'} [writesScale] - Writes values of this scale that are new already
 * @property {string} [after] - Id of the scale migration that must leave no values behind
 *   before this one runs
 * @property {RegExp[]} detectPatterns - Patterns that unambiguously indicate migration is
 *   still needed.
 * @property {string[]} fileExtensions - File extensions to scan during health check
 */

/** @type {Migration[]} */
// Consumes a Dialtone tag's attribute soup, treating quoted attribute values as opaque so a
// literal > inside one (e.g. :disabled="count > 0") doesn't truncate the match early.
const DT_TAG_ATTRS = '(?:[^>"\']|"[^"]*"|\'[^\']*\')*';

const MIGRATIONS = [
  // ── Required (breaking) ────────────────────────────────────────────
  {
    id: 'color-stops',
    name: 'Color Stops',
    description: 'Base color ramps standardized to a 12-stop scale.',
    category: 'required',
    type: 'config',
    configName: 'color-stops',
    scale: 'color',
    detectPatterns: [],
    fileExtensions: [...SCALES.color.extensions, ...SCALES.color.evidenceOnly],
  },
  {
    id: 'hsl-to-oklch',
    name: 'HSL to OKLCH',
    description: 'Color tokens moved from HSL to OKLCH. Per-channel breakout variables removed.',
    category: 'required',
    type: 'config',
    configName: 'hsl-to-oklch',
    detectPatterns: [
      /var\(--[\w-]+-(?:hsl|hsla)\)/,
      /var\(--[\w-]+-h\)\s*,\s*var\(--[\w-]+-s\)/,
    ],
    fileExtensions: ['.css', '.less', '.scss', '.html', '.vue', '.js', '.ts', '.jsx', '.tsx'],
  },
  {
    id: 'space-to-spacing',
    name: 'Space to Spacing Tokens',
    description: '--dt-space-* becomes --dt-spacing-*.',
    category: 'required',
    type: 'config',
    configName: 'space-to-spacing',
    detectPatterns: [
      /var\(--dt-space-\d+/,
    ],
    fileExtensions: ['.css', '.less', '.scss', '.html', '.vue', '.js', '.ts', '.jsx', '.tsx'],
  },
  {
    id: 'size-to-layout',
    name: 'Size to Layout Tokens',
    description: '--dt-size-* routed to --dt-layout-*, --dt-spacing-*, --dt-size-border-*, or --dt-size-radius-*.',
    category: 'required',
    type: 'config',
    configName: 'size-to-layout',
    detectPatterns: [
      /var\(--dt-size-\d+(?:-negative|-percent)?\)/,
    ],
    fileExtensions: ['.css', '.less', '.scss', '.html', '.vue', '.js', '.ts', '.jsx', '.tsx'],
  },
  {
    id: 'border-radius',
    name: 'Border-Radius Logical Names',
    description: 'Physical directional radius classes (d-btr*, d-bbr*, d-blr*, d-brr*) replaced by logical equivalents (d-bbsr*, d-bber*, d-bisr*, d-bier*). Numeric stops standardized.',
    category: 'required',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_border_radius',
    detectPatterns: [
      /(?:["'\s=`])d-bar(?:0|1|2|4|6|8|12|16|24|32)(?:["'\s>;`])/,
      /(?:["'\s=`])d-(?:btr|bbr|blr|brr)(?:\d|-pill|-circle)(?:["'\s>;`])/,
    ],
    fileExtensions: ['.vue', '.html', '.js', '.ts', '.jsx', '.tsx', '.md'],
  },
  {
    id: 'utility-class-to-token-stops',
    name: 'Utility Class Token Stops',
    description: 'Pixel-based utility class names migrated to token-stop-based names (d-h16 → d-h-25, d-p8 → d-p-100, etc.).',
    category: 'required',
    type: 'config',
    configName: 'utility-class-to-token-stops',
    detectPatterns: [
      /(?<=["'\s]|^)d-(?:h|w|hmn|hmx|wmn|wmx)0(?=["'\s]|$)/m,
      /(?:["'\s])d-(?:h|w|hmn|hmx|wmn|wmx)(?:16|32|48|64|96|128)(?:["'\s])/,
      /(?:["'\s])d-(?:m|mt|mr|mb|ml|mx|my|p|pt|pr|pb|pl|px|py)(?:4|8|12|16|24|32|48|64)(?:["'\s])/,
      /(?:["'\s])d-(?:g|rg|cg)(?:4|8|12|16|24|32)(?:["'\s])/,
    ],
    fileExtensions: ['.vue', '.html', '.js', '.ts', '.jsx', '.tsx', '.md', '.css', '.less'],
  },
  {
    id: 'theme-to-mode',
    name: 'Theme to Mode',
    description: 'Deprecated setTheme() and data-dt-theme migrated to the layered theming API (setMode/setBrand/setContrast/initDialtoneTheme).',
    category: 'required',
    type: 'config',
    configName: 'theme-to-mode',
    detectPatterns: [
      /(?<!\.)setTheme\s*\(/,
      /\bdata-dt-theme\b/,
    ],
    fileExtensions: ['.vue', '.html', '.js', '.ts', '.jsx', '.tsx', '.css', '.less', '.scss', '.mjs'],
  },
  {
    id: 'component-props',
    name: 'Component Props & Events',
    description: 'Value renames, show→open, hide-* inversion, title→header-text, event/slot renames, rootClass removal.',
    category: 'required',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_props',
    detectPatterns: [
      // (?<!-) blocks a hyphen immediately before the prop name — \b alone still matches
      // there (- is a non-word char), which would treat native v-show as the show prop.
      new RegExp(`<(?:dt-[\\w-]+|Dt\\w+)\\b${DT_TAG_ATTRS}\\b(?<!-)(?:show|hide-close|hide-icon|label-visible|selected-values)(?:=|[\\s>])`),
      // (?<!-) blocks a hyphen immediately before "title" so data-title (and any other
      // custom -title attribute) isn't mistaken for the title prop.
      new RegExp(`<(?:dt-(?:banner|notice|toast|modal)|Dt(?:Banner|Notice|Toast|Modal))\\b${DT_TAG_ATTRS}\\b(?<!-)title(?:=|[\\s>])`),
      new RegExp(`<(?:dt-[\\w-]+|Dt\\w+)\\b${DT_TAG_ATTRS}@(?:input|change)(?:=|\\.)`),
      /kind="(?:danger|error)"/,
      /validation-state="(?:error|success)"/,
    ],
    fileExtensions: ['.vue'],
  },
  {
    id: 'chip-interactive',
    name: 'DtChip Interactive Default',
    description: 'interactive prop default changed from true to false. Clickable chips must opt in.',
    category: 'required',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_chip_interactive',
    detectPatterns: [
      /<(?:dt-chip|DtChip)\b[^>]*(?:@click|v-on:click)[^>]*>/,
    ],
    fileExtensions: ['.vue'],
  },
  {
    id: 'scrollbar-always',
    name: 'Scrollbar :never → :always',
    description: 'v-dt-scrollbar:never renamed to v-dt-scrollbar:always.',
    category: 'required',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_scrollbar_always',
    detectPatterns: [
      /v-dt-scrollbar:never/,
      /scrollbar="never"/,
    ],
    fileExtensions: ['.vue', '.html'],
  },
  {
    id: 'modal-fullscreen',
    name: 'DtModal size → fullscreen',
    description: 'DtModal size prop (default/full) removed. Use the fullscreen boolean instead.',
    category: 'required',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_tshirt_to_numeric',
    detectPatterns: [
      /<(?:dt-modal|DtModal)(?![\w-])[^>]*\bsize="(?:full|default)"/,
    ],
    fileExtensions: ['.vue', '.html', '.md'],
  },

  // ── Opt-in (deprecation, best practices) ──────────────────────────
  {
    id: 'base-to-semantic',
    name: 'Base to Semantic Colors',
    description: 'Upgrade base color utilities/tokens to theme-aware semantic equivalents.',
    category: 'opt-in',
    type: 'config',
    configName: 'base-to-semantic',
    // It reads stops as new-scale ones.
    after: 'color-stops',
    detectPatterns: [
      /d-fc-(?:black|red|green|gold)-\d+/,
      /d-bgc-(?:black|red|green|gold|blue|purple)-\d+/,
    ],
    fileExtensions: ['.css', '.less', '.html', '.vue', '.js', '.ts', '.jsx', '.tsx'],
  },
  {
    id: 'success-to-positive',
    name: 'Success to Positive',
    description: 'success* tokens and utility classes deprecated in favor of positive*.',
    category: 'opt-in',
    type: 'config',
    configName: 'success-to-positive',
    detectPatterns: [
      /var\(--dt-color-(?:foreground|surface|border|link)-success/,
      /d-(?:fc|bgc|bc)-success/,
      /var\(--dt-(?:badge-color-(?:background|foreground)|inputs-color-border)-success\)/,
    ],
    fileExtensions: ['.css', '.less', '.html', '.vue', '.js', '.ts', '.jsx', '.tsx'],
  },
  {
    id: 'stack-gap-to-spacing',
    name: 'Stack Gap to Spacing',
    description: 'DtStack and DtDescriptionList gap prop values migrated from old size stops to new spacing stops.',
    category: 'opt-in',
    type: 'config',
    configName: 'stack-gap-to-spacing',
    scale: 'gap',
    detectPatterns: [],
    fileExtensions: [...SCALES.gap.extensions, ...SCALES.gap.evidenceOnly],
  },
  {
    id: 'flex-to-stack',
    name: 'Flex to DtStack',
    description: 'Replace d-d-flex utilities with the <dt-stack> component.',
    category: 'opt-in',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_flex_to_stack',
    // It writes new-scale gaps, which a later gap conversion would change again.
    after: 'stack-gap-to-spacing',
    writesScale: 'gap',
    // Injects a DtStack import, so it honors the --package override.
    supportsPackageArg: true,
    detectPatterns: [
      /class="[^"]*d-d-flex[^"]*"/,
    ],
    fileExtensions: ['.vue'],
  },
  {
    id: 'stack-wrap',
    name: 'Stack Wrap Class to Prop',
    description: 'List each d-fw-wrap class on <dt-stack> that could become the wrap prop, with what to do. Changes no files.',
    category: 'opt-in',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_stack_wrap',
    // It only lists what to change, so the runner reports it as manual work, not done.
    reportOnly: true,
    // The health check runs the transform itself and checks the installed DtStack.
    detectPatterns: [],
    fileExtensions: ['.vue', '.html'],
  },
  {
    id: 'link-rendering',
    name: 'Link and Button Navigation',
    description: 'DtButton/DtLink gain to/href props; legacy anchor/router-link workarounds replaced.',
    category: 'opt-in',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_link_rendering',
    supportsLinkRenderingArgs: true,
    detectPatterns: [
      /<a\b[^>]*class="[^"]*d-btn/,
      /<router-link\b[^>]*class="[^"]*d-link/,
      /<dt-link\b[^>]*class="[^"]*d-td-/,
    ],
    fileExtensions: ['.vue'],
  },
  {
    id: 'tshirt-to-numeric',
    name: 'Component Sizes to Numeric',
    description: 'size="sm" becomes :size="200" across all components.',
    category: 'opt-in',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_tshirt_to_numeric',
    detectPatterns: [
      /<(?:dt-[\w-]+|Dt\w+)\b[^>]*\bsize="(?:xs|sm|md|lg|xl|2xl|3xl)"/,
    ],
    fileExtensions: ['.vue', '.html', '.md'],
  },
  {
    id: 'icon-components',
    name: 'DtIcon to Icon Components',
    description: 'Convert static <dt-icon name="x"> to <dt-icon-x> with its import; list what it can\'t convert.',
    category: 'opt-in',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_icon_components',
    // The health check runs the transform itself, so quoted tags aren't counted.
    detectPatterns: [],
    fileExtensions: ['.vue', '.js', '.ts', '.jsx', '.tsx', '.cjs', '.mjs', '.cts', '.mts'],
  },
  {
    id: 'physical-to-logical',
    name: 'Logical Naming',
    description: 'Slots, props, events: left/right becomes start/end.',
    category: 'opt-in',
    type: 'config',
    configName: 'physical-to-logical',
    detectPatterns: [
      /#leftIcon|#rightIcon|#alphaIcon|#omegaIcon/,
      /(<(?:dt-(?:item-layout|list-item)|Dt(?:ItemLayout|ListItem))[\s\S]*?)#(?:left|right|bottom)(?=[\s"'>])/,
      /alpha-(?:disabled|loading|active)/,
      /omega-(?:disabled|active)/,
      /icon-position="(?:left|right)"/,
    ],
    fileExtensions: ['.vue', '.html'],
  },
  {
    id: 'typography',
    name: 'Typography Utilities to DtText',
    description: 'Replace legacy typography utility classes (d-headline--*, d-body--*, d-label--*, d-code--md, d-fw-*, d-fc-*, d-lh-*, d-truncate, d-ta-*, d-ff-mono) with <dt-text> variant and modifier props.',
    category: 'opt-in',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_typography',
    // Injects a DtText import, so it honors the --package override.
    supportsPackageArg: true,
    detectPatterns: [
      /class="[^"]*d-(?:headline|body|label)--(?:sm|md|lg|xl|xxl)/,
      /class="[^"]*d-(?:headline|body|label)-(?:small|medium|large)/,
      /class="[^"]*d-code--(?:sm|md|lg)/,
    ],
    fileExtensions: ['.vue', '.html'],
  },
  {
    id: 'text-variant',
    name: 'Text Kind and Size to Variant',
    description: 'Convert static DtText kind + size pairs to variant; preserve explicit variants and report uncertain inputs.',
    category: 'opt-in',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_text_variant',
    detectPatterns: [],
    fileExtensions: ['.vue', '.html'],
  },
  {
    id: 'vue3-to-vue-imports',
    name: 'Vue 3 Import Paths',
    description: '@dialpad/dialtone/vue3, @dialpad/dialtone-icons/vue3, and @dialpad/dialtone-vue/vue3 import paths renamed to /vue.',
    category: 'required',
    type: 'config',
    configName: 'vue3-to-vue-imports',
    detectPatterns: [
      /@dialpad\/dialtone\/vue3/,
      /@dialpad\/dialtone-icons\/vue3/,
      /@dialpad\/dialtone-vue\/vue3/,
    ],
    fileExtensions: ['.vue', '.js', '.ts', '.jsx', '.tsx', '.mjs', '.mts'],
  },
];

// ---------------------------------------------------------------------------
// CLI parsing
// ---------------------------------------------------------------------------

// Returns the value of `name <value>` or `name=<value>`, or null when the option is
// absent. A missing value, or one that starts with a dash (e.g. `--package --all`),
// exits with `hint` so invalid input never reaches the alias confirmation or
// child-migration args. `allowDashAfterEquals` lets a path option take `--cwd=-fixtures`,
// where the `=` makes the value unambiguous.
function optionValue (args, name, hint, { allowDashAfterEquals = false } = {}) {
  const inline = args.find(arg => arg.startsWith(`${name}=`));
  const index = args.indexOf(name);
  if (inline === undefined && index === -1) return null;
  const value = inline !== undefined ? inline.slice(name.length + 1) : args[index + 1];
  const dashAllowed = inline !== undefined && allowDashAfterEquals;
  if (!value || (value.startsWith('-') && !dashAllowed)) {
    console.error(`\n  ${name} requires ${hint}\n`);
    process.exit(1);
  }
  return value;
}

// Checked here, before any migration runs, so a typo can't leave earlier migrations
// applied and link-rendering failed. link-rendering's own reader, so both accept the
// same lists.
function linkTransformsValue (args) {
  const { names, error } = readLinkTransforms(args);
  if (error) {
    console.error(`\n  ${error}\n`);
    process.exit(1);
  }
  return names ? names.join(',') : null;
}

function parseArgs (args) {
  const cwd = optionValue(args, '--cwd', 'a directory (e.g. --cwd ./src)', { allowDashAfterEquals: true });
  const only = optionValue(args, '--only', 'migration ids (e.g. --only color-stops,border-radius)');
  // A misspelling must not pass for a run without the option.
  const misspelled = args.find(arg => arg.startsWith('--from') && arg !== '--from-9');
  if (misspelled) {
    console.error(`\n  Unknown option ${misspelled}. The option is --from-9.\n`);
    process.exit(1);
  }

  return {
    help: args.includes('--help'),
    dryRun: args.includes('--dry-run'),
    autoYes: args.includes('--yes'),
    noImport: args.includes('--no-import'),
    healthCheck: args.includes('--health-check'),
    all: args.includes('--all'),
    includeOptIn: args.includes('--include-opt-in'),
    cwd: cwd ? path.resolve(cwd) : process.cwd(),
    only: only ? only.split(',').map(s => s.trim()) : null,
    packageName: optionValue(args, '--package', 'an import path (e.g. --package @dialpad/dialtone-next/vue)'),
    // Named apart from --only, which already selects migration ids here.
    linkTransforms: linkTransformsValue(args),
    includeMarkdown: args.includes('--include-markdown'),
    from9: args.includes('--from-9'),
  };
}

function printHelp () {
  console.log(`
Usage: npx dialtone-migrate [options]

Master migration script for Dialtone next major version.
Orchestrates all individual migration tools in the correct order.

Options:
  --cwd <path>       Working directory (default: cwd)
  --dry-run          Show changes without applying them
  --yes              Apply all changes without prompting
  --health-check     Report migration status without modifying files
  --all              Run all required migrations without selection prompt
  --include-opt-in   Also run opt-in migrations (with --all, or on its own = everything)
  --only <ids>       Comma-separated list of migration IDs to run (in supplied order,
                     color-stops and stack-gap-to-spacing first)
  --from-9           color-stops and stack-gap-to-spacing only: this folder is on Dialtone
                     9.191 or earlier (7 and 8 too) and not yet converted. Without it
                     they change nothing. A new-only value on either scale refuses
                     both; --only with just one of the two judges that scale alone.
  --package <path>   Import path for injected component imports, written as given
                     (default: the path the app already imports from). Useful under
                     a custom package alias (e.g. @dialpad/dialtone-next/vue).
                     Applies to flex-to-stack, typography.
  --no-import        Don't add component imports: flex-to-stack, typography, and
                     icon-components (which then only lists)
  --link-transforms <list>
                     link-rendering only: comma-separated transforms to run
                     (${LINK_TRANSFORMS.join(', ')}; default: all)
  --include-markdown link-rendering only: also walk .md files
  --help             Show help

Available migration IDs (required):
${MIGRATIONS.filter(m => m.category === 'required').map(m => `  ${m.id.padEnd(32)} ${m.name}`).join('\n')}

Available migration IDs (opt-in):
${MIGRATIONS.filter(m => m.category === 'opt-in').map(m => `  ${m.id.padEnd(32)} ${m.name}`).join('\n')}

Examples:
  npx dialtone-migrate                              # Interactive selection
  npx dialtone-migrate --health-check --cwd ./src   # Check migration status
  npx dialtone-migrate --all --dry-run               # Dry-run all required
  npx dialtone-migrate --all --include-opt-in --yes  # Run required + opt-in
  npx dialtone-migrate --only border-radius,hsl-to-oklch --yes
  npx dialtone-migrate --only text-variant --dry-run --cwd ./src
  npx dialtone-migrate --only typography,text-variant --dry-run --cwd ./src
  npx dialtone-migrate --only link-rendering --link-transforms button-nav --include-markdown

Combined dry-run stages inspect current files; they do not simulate earlier writes.
Typography emits variant directly; text-variant converts existing DtText kind + size pairs.
Health-check and text-variant skip nested Git repositories; target each explicitly with --cwd.
`);
}

// ---------------------------------------------------------------------------
// File walker (shared utility)
// ---------------------------------------------------------------------------

const DEFAULT_IGNORE = ['node_modules', 'dist', '.git', '.vuepress/public', '.vuepress/.temp', '.vuepress/.cache', 'storybook-static', 'compiled'];

function isIgnoredPath (fullPath) {
  const segments = fullPath.split(path.sep);
  return DEFAULT_IGNORE.some(ig => {
    if (ig.includes('/')) {
      const parts = ig.split('/');
      for (let i = 0; i + parts.length <= segments.length; i++) {
        if (parts.every((p, j) => segments[i + j] === p)) return true;
      }
      return false;
    }
    return segments.includes(ig);
  });
}

/**
 * Filter out files that are ignored by .gitignore using git check-ignore.
 * Falls back gracefully if git is not available.
 */
function filterGitIgnored (files, cwd) {
  if (files.length === 0) return files;
  try {
    const input = files.join('\0') + '\0';
    const output = execFileSync('git', ['check-ignore', '--stdin', '-z'], {
      input,
      cwd,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: gitEnvironment(cwd),
      maxBuffer: Math.max(1024 * 1024, Buffer.byteLength(input) + 1),
    });
    const ignored = new Set(output.split('\0'));
    return files.filter(f => !ignored.has(f));
  } catch (err) {
    // Keep the no-repository fallback, but never bypass fatal Git access errors.
    const notRepository = err.status === 128 && err.stderr?.includes('not a git repository');
    if (err.status === 1 || notRepository || err.code === 'ENOENT') {
      return files;
    }
    throw err;
  }
}

async function findFiles (dir, extensions) {
  const results = [];
  async function walk (currentDir) {
    let entries;
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch { return; }
    // Nested repositories need their own --cwd and ignore context.
    if (currentDir !== dir && entries.some(entry => entry.name === '.git')) return;
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (isIgnoredPath(fullPath)) continue;
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
        results.push(fullPath);
      }
    }
  }
  await walk(dir);
  return filterGitIgnored(results, dir);
}

// ---------------------------------------------------------------------------
// Health check
// ---------------------------------------------------------------------------

async function healthCheck (opts) {
  const { cwd, from9 } = opts;
  const newOnlyOn = await newOnlyScale(opts);
  console.log(`\n${'━'.repeat(70)}`);
  console.log('  DIALTONE MIGRATION HEALTH CHECK');
  console.log(`${'━'.repeat(70)}\n`);
  console.log(`  Scanning: ${cwd}\n`);

  // Collect all needed extensions
  const allExtensions = [...new Set(MIGRATIONS.flatMap(m => m.fileExtensions))];
  const files = await findFiles(cwd, allExtensions);

  if (files.length === 0) {
    console.log('  No scannable files found in the target directory.\n');
    return;
  }

  // Read all files once
  const fileContents = new Map();
  for (const file of files) {
    try {
      fileContents.set(file, await fs.readFile(file, 'utf8'));
    } catch { /* skip unreadable */ }
  }

  const requiredResults = [];
  const optInResults = [];

  for (const migration of MIGRATIONS) {
    let matchCount = 0;
    let keptCount = 0;
    let notes = [];
    let noneFound = false;
    const matchedFiles = new Set();

    if (migration.scale) {
      const plan = planScale(migration.scale, { cwd, files, from9, newOnlyOn });
      const pending = [...(plan.writes.length ? [...plan.old, ...plan.shared] : plan.old), ...plan.stale];
      matchCount = pending.length + plan.unfinished.length;
      keptCount = (plan.writes.length ? 0 : plan.shared.length) + plan.noted.length;
      pending.forEach(entry => matchedFiles.add(entry.file));
      // A run that would refuse isn't done.
      if (plan.refusal) {
        matchCount ||= plan.newOnly.length || plan.unreadable.length || 1;
        [...plan.newOnly.map(entry => entry.file), ...plan.unreadable].forEach(file => matchedFiles.add(file));
      }
      notes = [
        ...unfinishedLines(migration.scale, plan.unfinished),
        ...(plan.refusal && plan.refusal.reason !== 'unfinished' ? refusalLines(migration.scale, plan) : []),
        ...leftLines(migration.scale, plan),
      ];
      noneFound = foundNothing(plan);
      if (noneFound && !matchCount) notes.push('No old values found.');
    }

    for (const [file, content] of fileContents) {
      if (migration.scale) break;
      if (!migration.fileExtensions.some(ext => file.endsWith(ext))) continue;

      if (migration.id === 'icon-components') {
        const result = transformIconComponents(content, { filePath: file });
        if (result.count || result.diagnostics.length) {
          matchedFiles.add(path.relative(cwd, file));
          matchCount += result.count + result.diagnostics.length;
        }
        continue;
      }

      if (migration.id === 'text-variant' || migration.id === 'stack-wrap') {
        const vue = file.endsWith('.vue');
        let pending;
        if (migration.id === 'text-variant') {
          const result = transformTextVariant(content, { vue });
          pending = result.count + result.diagnostics.length;
        } else {
          pending = listStackWrap(content, { vue }).length;
        }
        // Without the wrap prop there is nothing to do yet: the uses are kept, not pending.
        if (pending && migration.id === 'stack-wrap' && !stackWrapSupport(path.dirname(file)).supported) {
          keptCount += pending;
          pending = 0;
        }
        if (pending) {
          matchedFiles.add(path.relative(cwd, file));
          matchCount += pending;
        }
        continue;
      }

      for (const pattern of migration.detectPatterns) {
        // Reset lastIndex for global patterns
        const re = new RegExp(pattern.source, pattern.flags.replace('g', ''));
        if (re.test(content)) {
          matchedFiles.add(path.relative(cwd, file));
          // Count all matches
          const globalRe = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
          const matches = content.match(globalRe);
          if (matches) matchCount += matches.length;
        }
      }
    }

    const result = {
      migration,
      matchCount,
      keptCount,
      notes,
      noneFound,
      fileCount: matchedFiles.size,
      files: [...matchedFiles].slice(0, 5), // Show up to 5 sample files
      totalFiles: matchedFiles.size,
    };

    if (migration.category === 'required') {
      requiredResults.push(result);
    } else {
      optInResults.push(result);
    }
  }

  // Print required migrations
  console.log('  REQUIRED MIGRATIONS (breaking changes)\n');
  printHealthResults(requiredResults);

  // Print opt-in migrations
  console.log('\n  OPT-IN MIGRATIONS (best practices)\n');
  printHealthResults(optInResults);

  // Summary
  const requiredPending = requiredResults.filter(r => r.matchCount > 0);
  const optInPending = optInResults.filter(r => r.matchCount > 0);

  console.log(`\n${'━'.repeat(70)}`);
  console.log('  SUMMARY');
  console.log(`${'━'.repeat(70)}\n`);

  if (requiredPending.length === 0) {
    console.log('  ✓ All other required migrations are complete. For Color Stops, see its lines above.\n');
  } else {
    console.log(`  ✗ ${requiredPending.length} required migration(s) still pending:\n`);
    for (const r of requiredPending) {
      console.log(`    - ${r.migration.name} (${r.matchCount} matches in ${r.fileCount} files)`);
    }
    console.log();
  }

  if (optInPending.length > 0) {
    console.log(`  ○ ${optInPending.length} opt-in migration(s) available:\n`);
    for (const r of optInPending) {
      console.log(`    - ${r.migration.name} (${r.matchCount} matches in ${r.fileCount} files)`);
    }
    console.log();
  }
}

function printHealthResults (results) {
  for (const r of results) {
    // Uses kept until the installed DtStack can take the change are neither done nor pending.
    const kept = r.matchCount === 0 && r.keptCount > 0;
    // The scale migrations are never called done: a scan can't show that every value was converted.
    const unsaid = kept || (r.matchCount === 0 && r.migration.scale);
    const status = unsaid ? '○' : r.matchCount === 0 ? '✓' : '✗';
    const scaleLabel = r.noneFound ? 'NONE FOUND' : 'LISTED';
    const statusLabel = kept ? 'KEPT' : unsaid ? scaleLabel : r.matchCount === 0 ? 'DONE' : 'PENDING';
    const color = unsaid ? '\x1b[36m' : r.matchCount === 0 ? '\x1b[32m' : '\x1b[33m';
    const reset = '\x1b[0m';

    console.log(`  ${color}${status} [${statusLabel}]${reset} ${r.migration.name} (${r.migration.id})`);
    console.log(`    ${r.migration.description}`);
    if (r.keptCount > 0) {
      const why = r.migration.scale ? 'on both scales' : 'needs DtStack with wrap';
      console.log(`    → ${r.keptCount} kept: ${why}`);
    }
    for (const note of r.notes) console.log(`    ${note}`);

    if (r.matchCount > 0) {
      console.log(`    → ${r.matchCount} pattern match(es) in ${r.fileCount} file(s)`);
      if (r.files.length > 0) {
        for (const f of r.files) {
          console.log(`      ${f}`);
        }
        if (r.totalFiles > 5) {
          console.log(`      ... and ${r.totalFiles - 5} more`);
        }
      }
    }
    console.log();
  }
}

// ---------------------------------------------------------------------------
// Interactive selection
// ---------------------------------------------------------------------------

function createReadlineInterface () {
  return readline.createInterface({ input: process.stdin, output: process.stdout });
}

async function prompt (question) {
  const rl = createReadlineInterface();
  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

async function selectMigrations (migrations) {
  console.log('\nAvailable migrations:\n');

  const required = migrations.filter(m => m.category === 'required');
  const optIn = migrations.filter(m => m.category === 'opt-in');

  if (required.length > 0) {
    console.log('  REQUIRED (breaking changes):');
    required.forEach((m, i) => {
      console.log(`    [${i + 1}] ${m.name} (${m.id})`);
      console.log(`        ${m.description}`);
    });
  }

  if (optIn.length > 0) {
    console.log('\n  OPT-IN (best practices):');
    optIn.forEach((m, i) => {
      console.log(`    [${required.length + i + 1}] ${m.name} (${m.id})`);
      console.log(`        ${m.description}`);
    });
  }

  const all = [...required, ...optIn];
  console.log(`\n  [a] All required migrations`);
  console.log(`  [q] Quit\n`);

  const answer = await prompt('Select migrations (comma-separated numbers, "a" for all required, or "q" to quit): ');

  if (answer === 'q') return [];
  if (answer === 'a') return required;

  const indices = answer.split(',').map(s => parseInt(s.trim(), 10) - 1);
  const selected = indices
    .filter(i => i >= 0 && i < all.length)
    .map(i => all[i]);

  if (selected.length === 0) {
    console.log('No valid selections. Exiting.');
    return [];
  }

  return selected;
}

// ---------------------------------------------------------------------------
// Migration runner
// ---------------------------------------------------------------------------

/**
 * Run a config-based migration using only Node builtins.
 * Reads the config's expressions and applies them to matching files
 * without importing the migration-helper (which requires chalk/globby/inquirer).
 */
async function runConfigMigration (migration, opts) {
  const configPath = path.resolve(
    __dirname, '..', 'dialtone_migration_helper', 'configs', `${migration.configName}.mjs`,
  );

  const { default: configData } = await import(configPath);

  // Derive file extensions from the config's glob patterns
  const extPattern = /\{([^}]+)\}/;
  const extensions = [];
  for (const p of (configData.patterns || [])) {
    const m = p.match(extPattern);
    if (m) {
      for (const ext of m[1].split(',')) {
        const e = '.' + ext.trim();
        if (!extensions.includes(e)) extensions.push(e);
      }
    }
  }
  // Fallback to migration registry extensions if config patterns don't specify
  if (extensions.length === 0) {
    extensions.push(...migration.fileExtensions);
  }

  console.log(`  Configuration: ${migration.configName}`);
  console.log(`  ${configData.description.split('\n')[0]}\n`);

  // Find files using the master script's own walker
  const allFiles = await findFiles(opts.cwd, extensions);

  // Queue only the files that applying the config would change
  const matched = [];
  const warnings = [];
  for (const file of allFiles) {
    let data;
    try {
      data = await fs.readFile(file, 'utf8');
    } catch { continue; }
    if (isLikelyMinified(data)) continue;
    const result = applyConfigUntilStable(configData, data, { filePath: file });
    warnings.push(...result.warnings.map(warning => `${path.relative(opts.cwd, file)}: ${warning}`));
    if (result.data !== data) matched.push({ file, ...result });
  }
  for (const warning of warnings) console.log(`  ⚠ ${warning}`);

  if (matched.length === 0) {
    console.log('  No matches found. Skipping.\n');
    return { skipped: true };
  }

  console.log(`  ${matched.length} file(s) queued for modification.`);

  if (opts.dryRun) {
    console.log('  --dry-run: No files were modified.\n');
    for (const f of matched.slice(0, 10)) {
      console.log(`    ${path.relative(opts.cwd, f.file)}`);
    }
    if (matched.length > 10) console.log(`    ... and ${matched.length - 10} more`);
    return { dryRun: true, fileCount: matched.length };
  }

  if (!opts.autoYes) {
    const answer = await prompt(`  Apply changes to ${matched.length} file(s)? (y/N) `);
    if (answer !== 'y' && answer !== 'yes') {
      console.log('  Skipped.\n');
      return { skipped: true };
    }
  }

  for (const { file, data, matches } of matched) {
    await fs.writeFile(file, data, 'utf8');
    console.log(`  >> ${path.relative(opts.cwd, file)}, ${matches} changes`);
  }

  console.log();
  return { applied: true, fileCount: matched.length };
}

/**
 * Run a standalone migration script as a child process.
 */
async function runStandaloneMigration (migration, opts) {
  const scriptPath = path.resolve(__dirname, '..', migration.scriptDir, 'index.mjs');

  const args = ['--cwd', opts.cwd];
  if (opts.dryRun) args.push('--dry-run');
  if (opts.autoYes) args.push('--yes');
  if (opts.noImport) args.push('--no-import');
  if (opts.packageName && migration.supportsPackageArg) {
    args.push('--package', opts.packageName);
  }
  if (migration.supportsLinkRenderingArgs) {
    if (opts.includeMarkdown) args.push('--include-markdown');
    if (opts.linkTransforms) args.push('--link-transforms', opts.linkTransforms);
  }

  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      stdio: 'inherit',
      cwd: process.cwd(),
    });

    child.on('close', code => {
      if (code !== 0) {
        reject(new Error(`child process exited with code ${code}`));
      } else {
        resolve({ exitCode: code });
      }
    });

    child.on('error', reject);
  });
}

async function scanScale (migration, opts) {
  const files = await findFiles(opts.cwd, migration.fileExtensions);
  return planScale(migration.scale, { cwd: opts.cwd, files, from9: opts.from9, newOnlyOn: opts.newOnlyOn });
}

/**
 * A new-only value on either scale refuses both, in every run.
 * Only --only naming just one of the two judges that scale alone.
 */
async function newOnlyScale (opts) {
  const scaled = MIGRATIONS.filter(m => m.scale);
  if (!opts.from9 || scaled.filter(m => opts.only?.includes(m.id)).length === 1) return null;
  for (const migration of scaled) {
    const { newOnly } = await scanScale(migration, opts);
    if (newOnly.length) return { scale: migration.scale, newOnly };
  }
  return null;
}

/** Whether a scale migration leaves values that its dependent would misread. */
function leavesValues (plan, from9) {
  const lists = [plan.stale, plan.short, plan.bound, plan.unmatched, plan.unrewrittenOld];
  return Boolean(plan.refusal) || lists.some(list => list.length) ||
    (!from9 && plan.old.length + plan.shared.length + plan.unfinished.length > 0);
}

const printIndented = lines => lines.forEach(line => console.log(`  ${line}`));

async function runScaleMigration (migration, opts) {
  const plan = await scanScale(migration, opts);
  const result = { skipped: true, left: leavesValues(plan, opts.from9), plan };
  const printLeft = () => printIndented(leftLines(migration.scale, plan));

  if (plan.refusal) {
    printLeft();
    printIndented(refusalLines(migration.scale, plan));
    process.exitCode = 1;
    return result;
  }
  if (!opts.from9) {
    printLeft();
    printIndented(unfinishedLines(migration.scale, plan.unfinished));
    console.log('  No files changed.\n');
    return result;
  }
  if (!plan.writes.length) {
    console.log(foundNothing(plan) ? '  No old values found.' : `  ${convertedLine(plan.writes)}`);
    printLeft();
    console.log();
    // Recorded even so: flex-to-stack writes new-scale gaps that mustn't convert later.
    if (!opts.dryRun && !plan.record.done.some(dir => covers(dir, plan.record.dir))) applyScalePlan(plan);
    return result;
  }

  console.log(`  ${plan.writes.length} file(s) queued for modification.`);
  if (opts.dryRun) {
    console.log('  --dry-run: No files were modified.\n');
    plan.writes.slice(0, 10).forEach(({ name }) => console.log(`    ${name}`));
    if (plan.writes.length > 10) console.log(`    ... and ${plan.writes.length - 10} more`);
    printLeft();
    return { dryRun: true, left: result.left };
  }
  if (!opts.autoYes) {
    const answer = await prompt(`  Apply changes to ${plan.writes.length} file(s)? (y/N) `);
    if (answer !== 'y' && answer !== 'yes') {
      printLeft();
      console.log('  Skipped.\n');
      return { ...result, left: true };
    }
  }

  const changed = applyScalePlan(plan);
  if (changed.length) {
    printIndented(changedLines(changed));
    process.exitCode = 1;
    return { ...result, left: true, stop: true };
  }
  plan.writes.forEach(({ name }) => console.log(`  >> ${name}`));
  console.log(`\n  ${convertedLine(plan.writes)}`);
  printLeft();
  console.log(`\n  Recorded in ${plan.record.file}. Commit this file with your changes.\n`);
  const someLeft = ['stale', 'noted', 'bound', 'unmatched', 'unrewritten', 'short', 'warnings']
    .some(key => plan[key].length);
  return { applied: true, left: result.left, someLeft };
}

/**
 * flex-to-stack writes new-scale gaps. Where the folder had no gap at all, records it,
 * so a later --from-9 doesn't convert what it wrote.
 */
async function runWritingGaps (migration, opts) {
  const { extensions, evidenceOnly } = SCALES[migration.writesScale];
  const gaps = { scale: migration.writesScale, fileExtensions: [...extensions, ...evidenceOnly] };
  if (opts.dryRun) return runStandaloneMigration(migration, opts);
  const before = await scanScale(gaps, opts);
  const none = ['old', 'shared', 'newOnly', 'bound', 'warnings', 'unreadable', 'unfinished']
    .every(list => !before[list].length);
  const recorded = before.record.done.some(dir => covers(dir, before.record.dir));
  try {
    return await runStandaloneMigration(migration, opts);
  } finally {
    // A failed run can have written some files too.
    const after = none && !recorded && before.record.inRepo ? await scanScale(gaps, opts) : null;
    if (after && after.shared.length + after.newOnly.length) {
      applyScalePlan({ writes: [], record: after.record });
      console.log(`  Recorded in ${after.record.file}: these gaps are new-scale. Commit this file with your changes.\n`);
    }
  }
}

async function runMigration (migration, opts) {
  if (migration.scale) return runScaleMigration(migration, opts);
  if (migration.type === 'config') return runConfigMigration(migration, opts);

  if (migration.type === 'standalone') {
    const result = await (migration.writesScale ? runWritingGaps : runStandaloneMigration)(migration, opts);
    return migration.reportOnly ? { ...result, manual: true } : result;
  }

  console.log(`  ⚠ Manual migration required. See migration guide for details.\n`);
  return { manual: true };
}

/** A selection that changes no files has nothing to confirm. */
async function canChangeFiles (selected, opts) {
  const held = new Set();
  for (const migration of selected) {
    if (migration.scale) {
      const plan = await scanScale(migration, opts);
      if (plan.writes.length) return true;
      if (leavesValues(plan, opts.from9)) held.add(migration.id);
    } else if (!migration.reportOnly && !held.has(migration.after)) {
      return true;
    }
  }
  return false;
}

const shellArg = arg => /^[\w@%+=:,./-]+$/.test(arg) ? arg : `'${arg.replaceAll('\'', '\'\\\'\'')}'`;

const commandLine = args => [MIGRATE_COMMAND, ...args.map(shellArg)].join(' ');

const SELECTION_FLAG = /^--(?:only(?:=.*)?|all|include-opt-in)$/;
const hasSelection = args => args.some(arg => SELECTION_FLAG.test(arg));

/** The person's own arguments, running one migration instead of their selection. */
function onlyArgs (args, id) {
  const kept = args.filter((arg, i) => !SELECTION_FLAG.test(arg) && arg !== '--from-9' && args[i - 1] !== '--only');
  return [...kept, '--only', id];
}

/** One block for both scale migrations, when --from-9 wasn't given. */
function printKeptValues (results, opts) {
  if (opts.from9) return;
  const plans = results.flatMap(r => r.plan ?? []);
  const old = plans.flatMap(plan => plan.old);
  const shared = plans.flatMap(plan => plan.shared);
  const unfinished = plans.some(plan => plan.unfinished.length);
  if (unfinished && !old.length) return;
  const args = process.argv.slice(2);
  // Picked interactively: name the migrations, or the command would open the picker again.
  // Both scales, so the command can't skip the new-only check across them.
  const picked = hasSelection(args) ? [] : ['--only', MIGRATIONS.filter(m => m.scale).map(m => m.id).join(',')];
  const command = unfinished ? null : commandLine([...args, ...picked, '--from-9']);
  const lines = keptLines({ old, shared, command });
  if (lines.length) console.log(`\n${lines.map(line => `  ${line}`).join('\n')}`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main () {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  console.log(`\n${'━'.repeat(70)}`);
  console.log('  DIALTONE MIGRATION TOOL');
  console.log(`${'━'.repeat(70)}`);

  // Health check mode
  if (opts.healthCheck) {
    await healthCheck(opts);
    process.exit(0);
  }

  // Determine which migrations to run
  let selected;

  if (opts.only) {
    selected = opts.only.map(id => {
      const m = MIGRATIONS.find(m => m.id === id);
      if (!m) {
        console.error(`\n  Unknown migration ID: "${id}"`);
        if (LINK_TRANSFORMS.includes(id)) {
          console.error(`  "${id}" is a link-rendering transform: use --only link-rendering --link-transforms ${id}`);
        }
        console.error(`  Available IDs: ${MIGRATIONS.map(m => m.id).join(', ')}\n`);
        process.exit(1);
      }
      return m;
    });
  } else if (opts.all || opts.includeOptIn) {
    // --include-opt-in widens the selection to every migration; --all alone stays
    // required-only. Either flag skips the interactive prompt.
    selected = opts.includeOptIn
      ? MIGRATIONS.slice()
      : MIGRATIONS.filter(m => m.category === 'required');
  } else {
    selected = await selectMigrations(MIGRATIONS);
  }

  if (selected.length === 0) {
    console.log('\n  No migrations selected. Exiting.\n');
    process.exit(0);
  }

  // The scale migrations go first: later ones read or write new-scale values.
  selected = [...selected.filter(m => m.scale), ...selected.filter(m => !m.scale)];

  opts.newOnlyOn = await newOnlyScale(opts);

  // Confirmation
  console.log(`\n  Target directory: ${opts.cwd}`);
  if (opts.packageName) {
    console.log(`  Import package:    ${opts.packageName}`);
    if (selected.some(m => m.id === 'icon-components')) console.log('  ⚠ icon-components ignores --package.');
  }
  if (opts.linkTransforms || opts.includeMarkdown) {
    if (selected.some(m => m.supportsLinkRenderingArgs)) {
      if (opts.linkTransforms) console.log(`  Link transforms:   ${opts.linkTransforms}`);
      if (opts.includeMarkdown) console.log('  Markdown files:    included (link-rendering)');
    } else {
      console.log('  ⚠ --link-transforms and --include-markdown apply only to link-rendering, which is not selected.');
    }
  }
  console.log(`  Migrations to run (${selected.length}):\n`);
  for (const m of selected) {
    const tag = m.category === 'required' ? '[REQUIRED]' : '[OPT-IN]';
    console.log(`    ${tag} ${m.name}`);
  }

  if (opts.dryRun) {
    console.log('\n  Mode: DRY RUN (no files will be modified)\n');
  }

  if (!opts.autoYes && !opts.dryRun && await canChangeFiles(selected, opts)) {
    console.log(`\n  ⚠ Please ensure you are running this in a repository where changes`);
    console.log(`    can be rolled back. Modifications will occur to files.\n`);

    const answer = await prompt('  Proceed? (y/N) ');
    if (answer !== 'y' && answer !== 'yes') {
      console.log('  Cancelled.\n');
      process.exit(0);
    }
  }

  // Run migrations in order
  const results = [];
  const held = new Set();

  for (let i = 0; i < selected.length; i++) {
    const migration = selected[i];
    console.log(`\n${'─'.repeat(70)}`);
    console.log(`  [${i + 1}/${selected.length}] ${migration.name} (${migration.id})`);
    console.log(`${'─'.repeat(70)}\n`);

    if (held.has(migration.after)) {
      console.log(`  ○ Skipped ${migration.name}: ${migration.after} left values unconverted. Once they're converted, ` +
        'or if this app was already on the new scale (Dialtone 9.192 or later), run:');
      console.log(`      ${commandLine(onlyArgs(process.argv.slice(2), migration.id))}\n`);
      results.push({ migration, skipped: true, success: true });
      continue;
    }

    try {
      const result = await runMigration(migration, opts);
      if (result.left) held.add(migration.id);
      results.push({ migration, ...result, success: true });
      // Files moved under the run, so every later plan would rest on a stale scan.
      if (result.stop) {
        console.log('\n  No later migration ran.');
        break;
      }
    } catch (err) {
      // Set before the prompt: a closed stdin ends the process there.
      process.exitCode = 1;
      held.add(migration.id);
      console.error(`\n  ✗ Error running ${migration.name}: ${err.message}\n`);
      results.push({ migration, success: false, error: err.message });

      const answer = await prompt('  Continue with remaining migrations? (y/N) ');
      if (answer !== 'y' && answer !== 'yes') break;
    }
  }

  printKeptValues(results, opts);

  // Final summary
  console.log(`\n${'━'.repeat(70)}`);
  console.log('  MIGRATION SUMMARY');
  console.log(`${'━'.repeat(70)}\n`);

  for (const r of results) {
    const status = r.success
      ? (r.skipped ? '○ SKIPPED' : r.dryRun ? '◐ DRY RUN' : r.manual ? '⚠ MANUAL' : r.migration.scale ? `• CONVERTED${r.someLeft ? ', SOME LEFT' : ''}` : '✓ DONE')
      : '✗ FAILED';
    console.log(`  ${status}  ${r.migration.name}`);
    if (!r.success && r.error) console.log(`         ${r.error}`);
  }

  console.log(`\n  Tip: Run with --health-check to verify remaining migration work.\n`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
