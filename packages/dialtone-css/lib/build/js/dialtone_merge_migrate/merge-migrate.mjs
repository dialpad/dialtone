import { execFileSync } from 'child_process';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { createInterface } from 'readline';
import path from 'path';
import { applyConfigUntilStable } from '../dialtone_migrate/config_migration.mjs';
import {
  SCALES, byHandLines, changedLines, changedSince, convertedLine, covers, parseRecord, planContent, planScale,
  recordPath, refusalLines,
} from '../dialtone_migrate/scale_plan.mjs';

const RELEVANT_EXTENSIONS = new Set([
  '.css', '.less', '.html', '.vue', '.md',
  '.js', '.ts', '.jsx', '.tsx',
]);

// Large enough that changed-file lists / diffs from big repos or long-lived
// branches don't overflow execFileSync's default 1MB maxBuffer, which would
// otherwise throw and (via allowFailure) silently look like "no files".
const GIT_MAX_BUFFER = 200 * 1024 * 1024;

// ── git helpers ───────────────────────────────────────────────────────────────

// Runs `git <args>` via execFileSync (argv array — no shell, no interpolation
// or manual quoting needed for refs/paths). Failures propagate by default;
// pass { allowFailure: true } to convert a failed command into an empty
// string instead (used only for the merge-base existence check).
function git (args, cwd, { allowFailure = false, trim = true } = {}) {
  try {
    const output = execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: GIT_MAX_BUFFER });
    return trim ? output.trim() : output;
  } catch (err) {
    if (allowFailure) return '';
    throw err;
  }
}

// returns relative file paths changed between ref1 and ref2
function getChangedFiles (ref1, ref2, cwd) {
  const out = git(['diff', '--name-only', '--diff-filter=ACMR', `${ref1}..${ref2}`], cwd);
  return out ? out.split('\n').filter(Boolean) : [];
}

// returns lines added on the source side for a single file, each with its
// zero-based position in the source branch's copy
function getStagingAddedLines (mergeBase, sourceBranch, filePath, cwd) {
  const diff = git(['diff', `${mergeBase}..${sourceBranch}`, '--', filePath], cwd);
  const added = [];
  let index = null;
  for (const line of diff.split('\n')) {
    const hunk = /^@@ -\S+ \+(\d+)/.exec(line);
    if (hunk) index = Number(hunk[1]) - 1;
    else if (index === null) continue;
    else if (line.startsWith('+')) added.push({ text: line.slice(1), index: index++ });
    else if (line.startsWith(' ')) index++;
  }
  return added;
}

// returns true if applying the migration expressions to `line` would produce a
// different string (i.e., the line contains an old value that needs migrating)
function lineNeedsMigration (line, expressions) {
  return expressions.some(expr => {
    // use a fresh regex copy to avoid lastIndex state issues with global regexes
    const re = new RegExp(expr.from.source, expr.from.flags);
    return line.replace(re, expr.to) !== line;
  });
}

// The positions of the lines the migration would change in a whole file. Some
// expressions judge a match by the tags around it, which a single added line doesn't show.
function linesChangedInFile (content, config) {
  const lines = content.split('\n');
  const migrated = (config.scale
    ? planContent(config.scale, content).next
    : applyConfigUntilStable({ ...config, singlePass: true }, content).data
  ).split('\n');
  return new Set(lines.flatMap((line, index) => line === migrated[index] ? [] : [index]));
}

function confirm (question) {
  return new Promise(resolve => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, answer => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

// False on a dry run; exits when the person declines.
async function mayModify ({ dryRun, force, configLabel }) {
  if (dryRun) {
    console.log(`\n[dry-run] Would run ${configLabel} migration on the above files.`);
    return;
  }
  if (!force) {
    const answer = await confirm(`\nProceed with ${configLabel} migration on safe files? [y/N] `);
    if (answer !== 'y' && answer !== 'yes') {
      console.log('Cancelled.');
      process.exit(0);
    }
  }
  return true;
}

// splits files changed on the source branch into safe-to-auto-migrate
// (source-only) vs. overlap (also changed on the current branch)
function classifyFiles (stagingFiles, currentFiles, cwd) {
  const safeFiles = [];
  const overlapFiles = [];

  for (const file of stagingFiles) {
    if (!RELEVANT_EXTENSIONS.has(path.extname(file))) continue;
    if (!existsSync(path.join(cwd, file))) continue; // deleted on this branch

    if (currentFiles.has(file)) {
      overlapFiles.push(file);
    } else {
      safeFiles.push(file);
    }
  }

  return { safeFiles, overlapFiles };
}

// The scale values a file holds, to tell the source branch's copy from a converted one.
function scaleValues (scale, content) {
  const plan = planContent(scale, content);
  return JSON.stringify([plan.old, plan.shared, plan.new].map(entries => entries.map(({ text }) => text)));
}

// Whether the source branch's own record covers a file.
function recordedOnSource (scale, sourceBranch, cwd) {
  const record = recordPath(scale);
  if (!git(['ls-tree', '--name-only', sourceBranch, '--', record], cwd)) return () => false;
  const { done } = parseRecord(scale, git(['show', `${sourceBranch}:${record}`], cwd));
  return file => done.some(dir => covers(dir, file));
}

// What a run may rewrite for a scale: not what the source branch records as converted, nor
// what no longer holds the source's values.
function sortSafeFiles (scale, { safeFiles, sourceBranch, cwd }) {
  // With no record, only this keeps a second run from converting the same file again.
  const isRecorded = recordedOnSource(scale, sourceBranch, cwd);
  const recorded = safeFiles.filter(isRecorded);
  const unrecorded = safeFiles.filter(file => !isRecorded(file));
  const changed = unrecorded.filter(file => scaleValues(scale, readFileSync(path.join(cwd, file), 'utf8')) !==
    scaleValues(scale, git(['show', `${sourceBranch}:${file}`], cwd, { trim: false })));
  const files = unrecorded.filter(file => !changed.includes(file)).map(file => path.join(cwd, file));
  return { recorded, changed, files };
}

// Where the working copy has changed, say by this merge's color run, the source branch's
// copy is the evidence of which scale the file came in on.
function newOnlyOnSource (scale, files, sourceBranch, cwd) {
  return files.flatMap(file => planContent(scale, git(['show', `${sourceBranch}:${file}`], cwd, { trim: false })).new
    .map(entry => ({ file: `${sourceBranch}:${file}`, ...entry })));
}

// Color stops and stack gaps: the same plan dialtone-migrate uses, writing no records,
// since only the files the other branch changed are converted.
async function migrateScaleFiles ({ safeFiles, sourceBranch, cwd, dryRun, force, config, configLabel }) {
  const record = { inRepo: true, dir: '.', done: [], started: [] };
  const source = { safeFiles, sourceBranch, cwd };
  const { recorded, changed, files } = sortSafeFiles(config.scale, source);
  // As in dialtone-migrate, a new-only value on either scale refuses.
  const other = Object.keys(SCALES).find(scale => scale !== config.scale);
  const others = sortSafeFiles(other, source);
  const { newOnly } = planScale(other, { cwd, files: others.files, from9: true, record });
  newOnly.push(...newOnlyOnSource(other, others.changed, sourceBranch, cwd));
  const newOnlyOn = newOnly.length ? { scale: other, newOnly } : null;
  const plan = planScale(config.scale, { cwd, files, from9: true, newOnlyOn, record });
  const own = newOnlyOnSource(config.scale, changed, sourceBranch, cwd);
  if (own.length) {
    plan.newOnly.push(...own);
    plan.refusal = { reason: 'new-only' };
  }

  console.log('\n── Safe Files ────────────────────────────────────────────────────────────────');
  [
    ...recorded.map(file => `⚠ ${file}: ${sourceBranch} records its folder as converted, so it was left unchanged.`),
    ...changed.map(file => `⚠ ${file}: its values differ from ${sourceBranch} (converted already?), ` +
      'so it was left unchanged. Check it by hand.'),
    ...byHandLines(plan), ...plan.warnings,
  ].forEach(line => console.log(`  ${line}`));
  if (plan.refusal) {
    refusalLines(config.scale, plan, { onlyHint: false }).forEach(line => console.log(`  ${line}`));
    process.exit(1);
  }
  if (!plan.writes.length) {
    console.log(`  ${convertedLine(plan.writes)}`);
    return;
  }
  plan.writes.forEach(({ name }) => console.log(`  ${name}`));

  if (!await mayModify({ dryRun, force, configLabel })) return;
  const drifted = changedSince(plan.writes);
  if (drifted.length) {
    changedLines(drifted).forEach(line => console.log(`  ${line}`));
    process.exit(1);
  }
  plan.writes.forEach(({ file, data }) => writeFileSync(file, data, 'utf8'));
  console.log(`\n${convertedLine(plan.writes)}`);
}

async function migrateSafeFiles ({
  safeFiles, cwd, dryRun, force, config, configLabel, getAllFileContents, modifyFileContents,
}) {
  if (safeFiles.length === 0) {
    console.log('\nNo safe files to migrate.');
    return;
  }

  console.log('\n── Safe Files ────────────────────────────────────────────────────────────────');
  safeFiles.forEach(f => console.log(`  ${f}`));


  if (!await mayModify({ dryRun, force, configLabel })) return;

  console.log('\nRunning migration...');
  const contents = await getAllFileContents(safeFiles, cwd);
  await modifyFileContents(contents, config.expressions);
  console.log('\nMigration complete for safe files.');
}

function reportOverlapFile ({ file, mergeBase, sourceBranch, cwd, config, configLabel, verbose }) {
  if (config.scale && !SCALES[config.scale].extensions.includes(path.extname(file))) return false;
  const addedLines = getStagingAddedLines(mergeBase, sourceBranch, file, cwd);
  // Untrimmed, so line positions match the diff's.
  const source = git(['show', `${sourceBranch}:${file}`], cwd, { allowFailure: true, trim: false });
  const changed = linesChangedInFile(source, config);
  // A single line can't show whose gap it is, so only the whole file's plan counts for a scale.
  const flaggedLines = addedLines
    .filter(({ text, index }) => changed.has(index) || (!config.scale && lineNeedsMigration(text, config.expressions)))
    .map(({ text }) => text);

  if (flaggedLines.length > 0) {
    console.log(`\n  ${file}`);
    console.log(`  → ${flaggedLines.length} ${sourceBranch}-added line(s) still need ${configLabel} migration`);
    if (verbose) flaggedLines.forEach(line => console.log(`      + ${line}`));
    return true;
  }

  if (verbose) {
    console.log(config.scale
      ? `  ${file}: no changed lines found in ${sourceBranch}-added lines`
      : `  ${file}: no ${configLabel} changes needed in ${sourceBranch}-added lines`);
  }
  return false;
}

function reportOverlapFiles ({ overlapFiles, mergeBase, sourceBranch, cwd, config, configLabel, configPath, verbose }) {
  if (overlapFiles.length === 0) return;

  console.log('\n── Overlap Files (manual review required) ────────────────────────────────────');
  const anyNeedMigration = overlapFiles
    .map(file => reportOverlapFile({ file, mergeBase, sourceBranch, cwd, config, configLabel, verbose }))
    .some(Boolean);

  if (!verbose) {
    console.log('\nRe-run with --verbose to see the specific lines that need updating.');
  }

  if (anyNeedMigration) {
    console.log(`\nAction required: manually apply the ${configLabel} migration in the flagged files above.`);
    console.log(`Reference config: ${configPath}`);
    if (config.scale) console.log('Check which scale each file is on first: most values exist on both.');
  } else if (config.scale) {
    console.log(`\nNo changed lines found for ${configLabel} in ${sourceBranch}-added lines.`);
    console.log('Bindings aren\'t converted by line: check any bindings by hand.');
  } else {
    console.log(`\nNo pending ${configLabel} changes in ${sourceBranch}-added lines — overlap files are clean.`);
  }
}

/**
 * Runs a dialtone_migration_helper config scoped only to files changed on a
 * source branch, relative to the current branch checked out at `cwd`.
 *
 * Files changed only on the source branch are safe to auto-migrate. Files
 * changed on both the source branch and the current branch are flagged for
 * manual review, with line-level analysis of which source-added lines still
 * need migrating.
 *
 * @param {object} params
 * @param {string} params.cwd            Consumer repo root to run git/file operations against.
 * @param {string} params.sourceBranch   Branch to scope the migration to (e.g. staging).
 * @param {boolean} params.dryRun        Preview without modifying files.
 * @param {boolean} params.force         Skip the confirmation prompt.
 * @param {boolean} params.verbose       Show line-level details for overlap files.
 * @param {boolean} [params.from9]        The source branch is on Dialtone 9.191 or earlier; required for
 *                                        color-stops and stack-gap-to-spacing.
 * @param {object} params.config         Loaded migration config module (expressions, description, etc).
 * @param {string} params.configLabel    Human label for this config, e.g. "color-stops".
 * @param {string} params.configPath     Path to the config module, shown in the "reference MAP" message.
 * @param {Function} params.getAllFileContents  From dialtone_migration_helper/helpers.mjs.
 * @param {Function} params.modifyFileContents  From dialtone_migration_helper/helpers.mjs.
 */
export async function runMergeMigration ({
  cwd,
  sourceBranch,
  dryRun,
  force,
  verbose,
  from9,
  config,
  configLabel,
  configPath,
  getAllFileContents,
  modifyFileContents,
}) {
  if (config.scale && !from9) {
    console.error(
      `\nError: ${configLabel} changes values that exist on both scales, so it needs --from-9. ` +
      `Add it only if the files on '${sourceBranch}' are on Dialtone 9.191 or earlier. Nothing changed.\n`,
    );
    process.exit(1);
  }

  // 1. Compute merge base ──────────────────────────────────────────────────────
  const mergeBase = git(['merge-base', 'HEAD', sourceBranch], cwd, { allowFailure: true });
  if (!mergeBase) {
    console.error(`\nError: could not find merge base between HEAD and '${sourceBranch}'.`);
    console.error(`Make sure '${sourceBranch}' is a valid branch and is fetched locally.\n`);
    process.exit(1);
  }

  console.log(`\nMerge base : ${mergeBase.slice(0, 8)}`);
  console.log(`Source     : ${sourceBranch}`);
  if (dryRun) console.log('Mode       : dry-run (no files will be changed)');

  // 2. Compute changed file sets ───────────────────────────────────────────────
  const stagingFiles = new Set(getChangedFiles(mergeBase, sourceBranch, cwd));
  const currentFiles = new Set(getChangedFiles(mergeBase, 'HEAD', cwd));

  // 3. Classify files ──────────────────────────────────────────────────────────
  const { safeFiles, overlapFiles } = classifyFiles(stagingFiles, currentFiles, cwd);

  console.log(`\nSafe files   (${sourceBranch}-only, auto-migrate) : ${safeFiles.length}`);
  console.log(`Overlap files (both branches, manual review) : ${overlapFiles.length}`);

  // 4. Safe files — run migration ──────────────────────────────────────────────
  await (config.scale ? migrateScaleFiles : migrateSafeFiles)({
    safeFiles, sourceBranch, cwd, dryRun, force, config, configLabel, getAllFileContents, modifyFileContents,
  });

  // 5. Overlap files — line-level analysis ─────────────────────────────────────
  reportOverlapFiles({ overlapFiles, mergeBase, sourceBranch, cwd, config, configLabel, configPath, verbose });

  console.log('');
}
