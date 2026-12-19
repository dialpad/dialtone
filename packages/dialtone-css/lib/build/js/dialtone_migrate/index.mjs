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
 *   --only <ids>       Comma-separated list of migration IDs to run (in supplied order)
 *   --package <name>   Package name to use for injected component imports
 *                      (default: @dialpad/dialtone-vue). Useful when running
 *                      Dialtone under a custom package alias (e.g. @dialpad/dialtone-next).
 *   --link-transforms <list>  link-rendering only: comma-separated transforms to run
 *                      (button-nav, link-nav, underline; default: all)
 *   --include-markdown link-rendering only: also walk .md files
 *   --help             Show help
 *
 * Examples:
 *   npx dialtone-migrate
 *   npx dialtone-migrate --health-check --cwd ./src
 *   npx dialtone-migrate --all --dry-run
 *   npx dialtone-migrate --only color-stops,hsl-to-oklch
 *   npx dialtone-migrate --only typography,text-variant --dry-run
 */

import { spawn, execFileSync } from 'node:child_process';
import fs from 'fs/promises';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'node:url';
import { transformContent as transformTextVariant } from '../dialtone_migrate_text_variant/index.mjs';
import { listCandidates as listStackWrap } from '../dialtone_migrate_stack_wrap/index.mjs';
import { stackWrapSupport } from './stack_wrap_support.mjs';
import { ALL_TRANSFORMS as LINK_TRANSFORMS, readLinkTransforms } from '../dialtone_migrate_link_rendering/index.mjs';
import { gitEnvironment } from './git_environment.mjs';
import { applyConfigUntilStable, fileNeedsMigration, skippedAsMinified } from './config_migration.mjs';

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
 * @property {RegExp[]} detectPatterns - Patterns that unambiguously indicate migration is
 *   still needed. Always evaluated, regardless of skipIfPatterns.
 * @property {RegExp[]} [ambiguousDetectPatterns] - Patterns that overlap with valid
 *   post-migration values. Only evaluated when skipIfPatterns does not match, so a file
 *   already containing a new-scale-only marker isn't flagged on these alone — but an
 *   unambiguous detectPatterns match elsewhere in the same (partially migrated) file
 *   still counts.
 * @property {RegExp[]} [skipIfPatterns] - New-scale-only markers that gate
 *   ambiguousDetectPatterns — their presence means the file has already been migrated.
 * @property {string[]} fileExtensions - File extensions to scan during health check
 */

/** @type {Migration[]} */
// Consumes a Dialtone tag's attribute soup, treating quoted attribute values as opaque so a
// literal > inside one (e.g. :disabled="count > 0") doesn't truncate the match early.
const DT_TAG_ATTRS = '(?:[^>"\']|"[^"]*"|\'[^\']*\')*';

// Allowlist (not denylist) of what may immediately precede "gap": whitespace (bare gap=),
// whitespace+":" (shorthand :gap=), or whitespace+"v-bind:" (long form). This rejects
// data-gap, @gap, v-on:gap, v-model:gap, v-slot:gap, and any other directive namespace,
// without having to enumerate every prefix that isn't the real gap prop/attribute.
const GAP_ATTR_LEAD = '(?:(?<=\\s)|(?<=\\s:)|(?<=\\sv-bind:))';

const MIGRATIONS = [
  // ── Required (breaking) ────────────────────────────────────────────
  {
    id: 'color-stops',
    name: 'Color Stops',
    description: 'Base color ramps standardized to a 12-stop scale.',
    category: 'required',
    type: 'config',
    configName: 'color-stops',
    detectPatterns: [
      /var\(--dt-color-(?:purple|magenta)-(?:250|350)\)/,
      /var\(--dt-color-(?:blue|green|red|gold)-(?:425|450|475)\)/,
      /d-(?:bgc|fc|bc)-(?:purple|magenta)-(?:250|350)/,
    ],
    fileExtensions: ['.css', '.less', '.html', '.vue', '.js', '.ts', '.jsx', '.tsx'],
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
    id: 'badge-api',
    name: 'DtBadge API Updates',
    description: 'DtBadge adds kind (status/counter/release/lifecycle) and moves to variant/emphasis/label; '
      + 'type/text are deprecated.',
    category: 'required',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_badge_api',
    // DT_TAG_ATTRS skips quoted values, so `v-if="count > 0"` doesn't end the tag early.
    detectPatterns: [
      new RegExp(`<(?:dt-badge|DtBadge)(?=[\\s/>])${DT_TAG_ATTRS}\\s(?::|v-bind:)?(?:type|text)\\s*=`),
      new RegExp(`<(?:dt-badge|DtBadge)(?=[\\s/>])${DT_TAG_ATTRS}\\skind\\s*=\\s*["'](?:count|label)["']`),
      // A variant that now belongs to another group, with no kind (kind defaults to status)
      new RegExp(
        `<(?:dt-badge|DtBadge)(?=[\\s/>])(?!${DT_TAG_ATTRS}\\s(?::|v-bind:)?kind\\b)`
        + `${DT_TAG_ATTRS}\\svariant\\s*=\\s*["'](?:`
        + 'base|lifecycle|new|count|mention|internal|early-access|recent|familiar)["\']',
      ),
      // The interim lifecycle variants that now belong to the release group
      new RegExp(
        `<(?:dt-badge|DtBadge)(?=[\\s/>])(?=${DT_TAG_ATTRS}\\skind\\s*=\\s*["']lifecycle["'])`
        + `${DT_TAG_ATTRS}\\svariant\\s*=\\s*["'](?:`
        + 'new|internal|early-access|recent|familiar)["\']',
      ),
    ],
    fileExtensions: ['.vue'],
  },
  {
    id: 'chip-api',
    name: 'DtChip API Updates',
    description: 'DtChip moves to variant/emphasis and startIcon/startAvatar/endIcon; showClose now defaults to false.',
    category: 'required',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_chip_api',
    detectPatterns: [
      new RegExp(
        `<(?:dt-chip|DtChip)(?=[\\s/>])${DT_TAG_ATTRS}`
        + '\\s(?::|v-bind:)?(?:icon-class|iconClass|avatar-class|avatarClass)\\s*=',
      ),
      // The old icon and avatar slots in their #, v-slot: and slot= forms.
      /<(?:dt-chip|DtChip)(?=[\s/>])[\s\S]*?\s(?:#|v-slot:|slot\s*=\s*["']?)(?:icon|avatar)(?![\w-])/,
      // The codemod adds an explicit size="300" to any chip without size, so those chips are pending too.
      // (?=[\s/>]) keeps dt-chip-group out; a size, :size, v-bind:size or v-bind spread means it is done.
      new RegExp(
        `<(?:dt-chip|DtChip)(?=[\\s/>])`
        + `(?!${DT_TAG_ATTRS}\\s(?::|v-bind:)?size(?:[\\s=/>]))`
        + `(?!${DT_TAG_ATTRS}\\sv-bind(?:[\\s=/>]))${DT_TAG_ATTRS}>`,
      ),
      // A chip without show-close loses its remove button, since showClose now defaults to false (it was true).
      // A show-close, a v-bind spread or a legacy hide-close (left to the props migration) means it is done.
      new RegExp(
        `<(?:dt-chip|DtChip)(?=[\\s/>])`
        + `(?!${DT_TAG_ATTRS}\\s(?::|v-bind:)?(?:show-close|showClose)(?:[\\s=/>]))`
        + `(?!${DT_TAG_ATTRS}\\s(?:hide-close|hideClose)(?:[\\s=/>]))`
        + `(?!${DT_TAG_ATTRS}\\sv-bind(?:[\\s=/>]))${DT_TAG_ATTRS}>`,
      ),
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
    id: 'td25-to-td50',
    name: 'Remove td25 Delay',
    description: '--td25 and .d-t-delay25 removed. They become --td50 and .d-t-delay50, so the delay changes from 25 ms to 50 ms.',
    category: 'opt-in',
    type: 'config',
    configName: 'td25-to-td50',
    detectPatterns: [
      /var\(\s*--td25(?![A-Za-z0-9_-])/,
      /(?<![A-Za-z0-9_-])d-t-delay25(?![A-Za-z0-9_-])/,
    ],
    fileExtensions: ['.css', '.less', '.scss', '.sass', '.styl', '.html', '.vue', '.md', '.js', '.ts', '.jsx', '.tsx'],
  },
  {
    id: 'base-to-semantic',
    name: 'Base to Semantic Colors',
    description: 'Upgrade base color utilities/tokens to theme-aware semantic equivalents.',
    category: 'opt-in',
    type: 'config',
    configName: 'base-to-semantic',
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
    // Old-only stops (never valid post-migration values) — always flagged as pending.
    detectPatterns: [
      new RegExp(`${GAP_ATTR_LEAD}gap="(?:350|450|500|550|625|650|700)"`),
      /d-stack--gap-(?:350|450|500|550|625|650|700)/,
    ],
    // Old and new gap scales share some numeric stops (e.g. "100"), so a bare match on
    // these doesn't prove pending work. Only counted when the file has no new-scale-only
    // marker (skipIfPatterns) — an unambiguous detectPatterns match elsewhere in the same
    // (partially migrated) file is still flagged regardless.
    ambiguousDetectPatterns: [
      new RegExp(`${GAP_ATTR_LEAD}gap="(?:50|100|200|300|400|525|600)"`),
      /d-stack--gap-(?:50|100|200|300|400|525|600)/,
    ],
    // Mirrors dialtone_migration_helper/configs/stack-gap-to-spacing.mjs's isAlreadyMigrated
    // check: new-scale-only stops indicate the file was already migrated.
    skipIfPatterns: [
      new RegExp(`${GAP_ATTR_LEAD}gap="(?:25|75|150|250|525)"`),
      new RegExp(`${GAP_ATTR_LEAD}gap='(?:25|75|150|250|525)'`),
      new RegExp(`${GAP_ATTR_LEAD}gap="'(?:25|75|150|250|525)'"`),
      /d-stack--gap-(?:25|75|150|250|525)/,
      /d-description-list--gap-(?:25|75|150|250|525)/,
    ],
    fileExtensions: ['.vue', '.html', '.js', '.ts', '.jsx', '.tsx', '.md'],
  },
  {
    id: 'flex-to-stack',
    name: 'Flex to DtStack',
    description: 'Replace d-d-flex utilities with the <dt-stack> component.',
    category: 'opt-in',
    type: 'standalone',
    scriptDir: 'dialtone_migrate_flex_to_stack',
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
// Migration markers
// ---------------------------------------------------------------------------

const MARKER_DIR = '.dialtone-migrations';

function getRepoRoot (cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd,
      env: gitEnvironment(cwd),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return cwd;
  }
}

function markerPath (cwd, id) {
  return path.join(getRepoRoot(cwd), MARKER_DIR, id);
}

async function checkMigrationMarker (cwd, id) {
  try {
    await fs.access(markerPath(cwd, id));
    return true;
  } catch {
    return false;
  }
}

async function writeMigrationMarker (cwd, id) {
  const p = markerPath(cwd, id);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, '', 'utf8');
}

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
    packageName: optionValue(args, '--package', 'a package name (e.g. --package @dialpad/dialtone-next)'),
    // Named apart from --only, which already selects migration ids here.
    linkTransforms: linkTransformsValue(args),
    includeMarkdown: args.includes('--include-markdown'),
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
  --only <ids>       Comma-separated list of migration IDs to run (in supplied order)
  --package <name>   Package name to use for injected component imports
                     (default: @dialpad/dialtone-vue). Useful when running
                     Dialtone under a custom package alias (e.g. @dialpad/dialtone-next).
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
  npx dialtone-migrate --only color-stops,hsl-to-oklch --yes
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

async function healthCheck (cwd) {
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
    const matchedFiles = new Set();

    for (const [file, content] of fileContents) {
      if (!migration.fileExtensions.some(ext => file.endsWith(ext))) continue;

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

      let patterns = migration.detectPatterns;
      const alreadyMigrated = migration.skipIfPatterns?.some(pattern => pattern.test(content));
      if (!alreadyMigrated && migration.ambiguousDetectPatterns) {
        patterns = [...patterns, ...migration.ambiguousDetectPatterns];
      }

      for (const pattern of patterns) {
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
    console.log('  ✓ All required migrations are complete!\n');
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
    const status = kept ? '○' : r.matchCount === 0 ? '✓' : '✗';
    const statusLabel = kept ? 'KEPT' : r.matchCount === 0 ? 'DONE' : 'PENDING';
    const color = kept ? '\x1b[36m' : r.matchCount === 0 ? '\x1b[32m' : '\x1b[33m';
    const reset = '\x1b[0m';

    console.log(`  ${color}${status} [${statusLabel}]${reset} ${r.migration.name} (${r.migration.id})`);
    console.log(`    ${r.migration.description}`);
    if (r.keptCount > 0) console.log(`    → ${r.keptCount} kept: needs DtStack with wrap`);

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

  // Read and filter files that have matches
  const matched = [];
  const skippedMinified = [];
  for (const file of allFiles) {
    let data;
    try {
      data = await fs.readFile(file, 'utf8');
    } catch { continue; }
    if (fileNeedsMigration(configData, data)) {
      matched.push({ file, data });
    } else if (skippedAsMinified(configData, data)) {
      skippedMinified.push(file);
    }
  }

  // The migration leaves minified bundles alone, so a name it would have changed in one stays. Say so.
  if (skippedMinified.length > 0) {
    console.log(`  ${skippedMinified.length} file(s) look minified (3 or fewer line breaks) and still match. They were not changed. Rebuild them from source or edit them by hand:`);
    for (const f of skippedMinified.slice(0, 10)) {
      console.log(`    ${path.relative(opts.cwd, f)}`);
    }
    if (skippedMinified.length > 10) console.log(`    ... and ${skippedMinified.length - 10} more`);
    console.log();
  }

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

  // Apply expressions and write files.
  for (const entry of matched) {
    const { data, matches } = applyConfigUntilStable(configData, entry.data);
    if (matches > 0) {
      await fs.writeFile(entry.file, data, 'utf8');
      const shortname = path.relative(opts.cwd, entry.file);
      console.log(`  >> ${shortname}, ${matches} changes`);
    }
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

async function runMigration (migration, opts) {
  if (migration.id === 'color-stops' && !opts.dryRun) {
    if (await checkMigrationMarker(opts.cwd, migration.id)) {
      console.log(`  ✓ Already applied on this branch (${path.join(getRepoRoot(opts.cwd), MARKER_DIR, migration.id)} exists). Skipping.\n`);
      console.log(`    Remove that file to re-run.\n`);
      return { skipped: true };
    }
  }

  if (migration.type === 'config') {
    const result = await runConfigMigration(migration, opts);
    if (migration.id === 'color-stops' && result.applied) {
      await writeMigrationMarker(opts.cwd, migration.id);
      console.log(`  Marker written to ${path.join(getRepoRoot(opts.cwd), MARKER_DIR, migration.id)} — commit this file with your changes.\n`);
    }
    return result;
  }

  if (migration.type === 'standalone') {
    const result = await runStandaloneMigration(migration, opts);
    return migration.reportOnly ? { ...result, manual: true } : result;
  }

  console.log(`  ⚠ Manual migration required. See migration guide for details.\n`);
  return { manual: true };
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
    await healthCheck(opts.cwd);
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

  // Confirmation
  console.log(`\n  Target directory: ${opts.cwd}`);
  if (opts.packageName) {
    console.log(`  Import package:    ${opts.packageName}`);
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

  // A selection of report-only stages changes no files, so there is nothing to confirm.
  if (!opts.autoYes && !opts.dryRun && !selected.every(migration => migration.reportOnly)) {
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

  for (let i = 0; i < selected.length; i++) {
    const migration = selected[i];
    console.log(`\n${'─'.repeat(70)}`);
    console.log(`  [${i + 1}/${selected.length}] ${migration.name} (${migration.id})`);
    console.log(`${'─'.repeat(70)}\n`);

    try {
      const result = await runMigration(migration, opts);
      results.push({ migration, ...result, success: true });
    } catch (err) {
      console.error(`\n  ✗ Error running ${migration.name}: ${err.message}\n`);
      results.push({ migration, success: false, error: err.message });

      const answer = await prompt('  Continue with remaining migrations? (y/N) ');
      if (answer !== 'y' && answer !== 'yes') break;
    }
  }

  // Final summary
  console.log(`\n${'━'.repeat(70)}`);
  console.log('  MIGRATION SUMMARY');
  console.log(`${'━'.repeat(70)}\n`);

  for (const r of results) {
    const status = r.success
      ? (r.skipped ? '○ SKIPPED' : r.dryRun ? '◐ DRY RUN' : r.manual ? '⚠ MANUAL' : '✓ DONE')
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
