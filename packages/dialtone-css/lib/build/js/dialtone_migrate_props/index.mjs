#!/usr/bin/env node

/**
 * @fileoverview Migration script for Dialtone component prop/slot/event breaking changes.
 *
 * Covers these changes:
 *   DLT-3161  avatar: clickable → interactive
 *   DLT-3157  kind/validation-state values: danger→critical, error→critical, success→positive
 *             also: tone="success" → tone="positive" (dt-text, dt-link)
 *             also: link-kind="success" → link-kind="positive" (dt-button)
 *   DLT-3159  positive boolean props: hide-close→show-close, hide-icon→show-icon, etc.
 *   DLT-3282  show prop → open (modal, toast, tooltip) + update:show → update:open
 *   DLT-3283  slot renames: titleOverride→header, labelSlot→label, headingSlot→heading
 *   DLT-3284  title → headerText on banner, notice, toast, modal; title-id → header-id on banner, notice, toast only
 *   DLT-3159  label-visible → show-label (checkbox, combobox, input, select-menu, toggle, etc.)
 *   DLT-3160  checkbox-group: selectedValues → modelValue; @input/@change → @update:model-value on form inputs
 *   DLT-3100  rootClass removed — warns with file locations, cannot auto-migrate
 *
 * The rules live in transform.mjs.
 *
 * Usage:
 *   npx dialtone-migrate --only component-props [options]
 *
 * Options:
 *   --cwd <path>     Working directory (default: current directory)
 *   --dry-run        Show changes without applying them
 *   --yes            Apply all changes without prompting
 *   --help           Show help
 *
 * Examples:
 *   npx dialtone-migrate --only component-props
 *   npx dialtone-migrate --only component-props --dry-run
 *   npx dialtone-migrate --only component-props --cwd ./src
 */

import fs from 'fs/promises';
import { realpathSync } from 'node:fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'node:url';
import { transformContent } from './transform.mjs';

export { transformContent };

// ---------------------------------------------------------------------------
// File Finder
// ---------------------------------------------------------------------------

async function findFiles (dir, extensions, ignore = []) {
  const results = [];

  async function walk (currentDir) {
    try {
      const entries = await fs.readdir(currentDir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        if (ignore.some(ig => fullPath.includes(ig))) continue;
        if (entry.isDirectory()) {
          await walk(fullPath);
        } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
          results.push(fullPath);
        }
      }
    } catch {
      // skip unreadable dirs
    }
  }

  await walk(dir);
  return results;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function printHelp () {
  console.log(`
Usage: npx dialtone-migrate --only component-props [options]

Migrates Dialtone component prop/slot/event breaking changes introduced in
DLT-3100, DLT-3157, DLT-3159, DLT-3160, DLT-3161, DLT-3282, DLT-3283, DLT-3284.

Only attribute names and exact literal values on dt-* / Dt* tags change, and slots
those tags own. Text inside a binding expression is never rewritten. Anything
unclear is left as written and listed under "Manual action required".

Migrations applied:
  clickable              → interactive           (dt-avatar)
  selected-values        → model-value           (dt-checkbox-group)
  v-model:selected-values → v-model             (dt-checkbox-group)
  @update:selected-values → @update:model-value (dt-checkbox-group)
  @input                 → @update:model-value  (dt-checkbox, dt-input, dt-radio, dt-radio-group, dt-combobox-multi-select, dt-rich-text-editor, dt-input-group)
  @change                → @update:model-value  (dt-toggle, dt-select-menu)
  show                   → open                  (dt-modal, dt-toast, dt-tooltip)
  @update:show           → @update:open          (dt-modal, dt-toast, dt-tooltip)
  v-model:show           → v-model:open          (dt-modal, dt-toast, dt-tooltip)
  title                  → header-text           (dt-banner, dt-notice, dt-toast, dt-modal)
  title-id               → header-id             (dt-banner, dt-notice, dt-toast)
  banner-title           → banner-header-text    (dt-modal)
  label-visible          → show-label            (dt-checkbox, dt-combobox, dt-input, etc.)
  hide-close             → :show-close="false"   (dt-banner, dt-chip, dt-modal, dt-notice, dt-notice-action, dt-toast)
  hide-icon              → :show-icon="false"    (dt-banner, dt-notice, dt-toast)
  hide-action            → :show-action="false"  (dt-banner, dt-notice, dt-notice-action, dt-toast)
  hide-clear             → :show-clear="false"   (dt-filter-pill)
  hide-edges             → :show-edges="false"   (dt-pagination)
  hide-divider           → :show-divider="false" (dt-segmented-control)
  prevent-typing         → :allow-typing="false" (dt-rich-text-editor, dt-recipe-message-input)
  hide-link-bubble-menu  → :show-link-bubble-menu="false" (dt-rich-text-editor)
  hide-actions           → :show-actions="false" (dt-recipe-contact-centers-row)
  hide-on-click          → close-on-click        (dt-popover, same semantics — not inverted)
  root-class             → class                 (dt-input, dt-checkbox, dt-radio, dt-select-menu, dt-breadcrumb-item, dt-split-button)
  wrapper-class          → class                 (dt-toggle, dt-feed-item-pill)
  container-class        → class                 (dt-card)
  kind="danger"          → kind="critical"       (any dt-* component)
  kind="error"           → kind="critical"       (any dt-* component)
  kind="success"         → kind="positive"       (any dt-* component)
  type="success"         → type="positive"       (dt-badge)
  tone="success"         → tone="positive"       (dt-text, dt-link)
  link-kind="danger"     → link-kind="critical"  (dt-button)
  link-kind="success"    → link-kind="positive"  (dt-button)
  kind                   → tone                  (dt-link, with value renames applied in same pass)
  banner-kind="error"    → banner-kind="critical" (dt-modal)
  banner-kind="success"  → banner-kind="positive" (dt-modal)
  validation-state="error"   → validation-state="critical"
  validation-state="success" → validation-state="positive"
  #titleOverride         → #header               (slots)
  #labelSlot             → #label                (slots)
  #headingSlot           → #heading              (slots)
  rootClass / root-class → (warns — manual fix required for unknown components)

Options:
  --cwd <path>     Working directory (default: current directory)
  --dry-run        Show changes without applying them
  --yes            Apply all changes without prompting
  --help           Show help
`);
}

async function prompt (question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

function parseArgs (args) {
  const cwdIndex = args.indexOf('--cwd');
  return {
    help: args.includes('--help'),
    dryRun: args.includes('--dry-run'),
    autoYes: args.includes('--yes'),
    cwd: cwdIndex !== -1 && args[cwdIndex + 1]
      ? path.resolve(args[cwdIndex + 1])
      : process.cwd(),
  };
}

async function scanFiles (cwd) {
  const extensions = ['.vue', '.md', '.html', '.js', '.ts', '.jsx', '.tsx'];
  const ignore = ['node_modules', 'dist', '.git', '.vuepress/public'];
  const files = await findFiles(cwd, extensions, ignore);

  const changes = [];
  const allWarnings = [];

  for (const file of files) {
    const content = await fs.readFile(file, 'utf8');
    const { transformed, count, warnings } = transformContent(content, file);
    if (count > 0) changes.push({ file, content, transformed, count });
    if (warnings.length) allWarnings.push(...warnings.map(w => `${path.relative(cwd, file)}: ${w}`));
  }

  return { changes, allWarnings };
}

async function applyChanges (changes, autoYes) {
  if (!autoYes) {
    const answer = await prompt('\nApply changes? (y/N) ');
    if (answer !== 'y' && answer !== 'yes') {
      console.log('Cancelled.');
      return false;
    }
  }
  for (const { file, transformed } of changes) {
    await fs.writeFile(file, transformed, 'utf8');
  }
  return true;
}

function printWarnings (warnings) {
  if (!warnings.length) return;
  console.log('⚠  Manual action required:\n');
  for (const w of warnings) console.log(`  ${w}`);
  console.log();
}

function printChangeSummary (changes, cwd) {
  const total = changes.reduce((sum, c) => sum + c.count, 0);
  console.log(`Found ${total} change(s) across ${changes.length} file(s):\n`);
  for (const { file, count } of changes) {
    console.log(`  ${path.relative(cwd, file)} (${count} change${count > 1 ? 's' : ''})`);
  }
  return total;
}

async function main () {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) { printHelp(); process.exit(0); }

  console.log(`\nScanning ${opts.cwd} for Dialtone prop/slot/event usage...\n`);

  const { changes, allWarnings } = await scanFiles(opts.cwd);
  printWarnings(allWarnings);

  if (changes.length === 0 && allWarnings.length === 0) {
    console.log('No matching usage found. Nothing to migrate.');
    process.exit(0);
  }

  if (changes.length === 0) {
    console.log('No automated code changes needed. See manual action items above.');
    process.exit(0);
  }

  const total = printChangeSummary(changes, opts.cwd);

  if (opts.dryRun) {
    const warnNote = allWarnings.length ? ` ${allWarnings.length} warning(s) require manual action.` : '';
    console.log(`\n--dry-run: No files were modified.${warnNote}\n`);
    process.exit(0);
  }

  const applied = await applyChanges(changes, opts.autoYes);
  if (applied) console.log(`\nMigrated ${total} reference(s) across ${changes.length} file(s).\n`);
}

const isDirectRun = (() => {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
})();

if (isDirectRun) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
