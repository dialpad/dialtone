/**
 * The one place that decides what color-stops and stack-gap-to-spacing change.
 *
 * Most of their values exist on both the old scale (Dialtone 9.191 and earlier)
 * and the new one, so nothing converts unless the person says --from-9. The run,
 * --dry-run, the health check and dialtone-merge-migrate all read this.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import colorStops from '../dialtone_migration_helper/configs/color-stops.mjs';
import { GAP_MAP } from '../dialtone_migration_helper/configs/stack-gap-to-spacing.mjs';
import { applyConfigUntilStable, isLikelyMinified } from './config_migration.mjs';
import { gitEnvironment } from './git_environment.mjs';
import { applyEdits, protectQuotedMarkup, scanTags, skippedWarnings } from './markup.mjs';

const stops = text => new Set(text.split(' '));
const NEW_STOPS = stops('50 100 200 300 400 500 600 700 800 900 950 1000');
const OLD_STOPS = {
  purple: stops('50 100 200 250 300 350 400 450 500 550 600 1000'),
  blue: stops('50 100 200 300 400 425 450 475 500 600 900 1000'),
  magenta: stops('50 100 200 250 300 400 425 475 500 600 900 1000'),
  gold: stops('50 100 200 300 350 400 450 500 600 700 900 1000'),
  green: stops('50 100 200 300 350 400 425 475 500 600 900 1000'),
  red: stops('50 100 200 300 350 400 450 500 600 700 900 1000'),
};
const NEW_GAPS = stops('0 1 25 50 75 100 125 150 175 200 250 300 350 400 450 500 525 550 600 650 700 750 800');
const OLD_GAPS = new Set(Object.keys(GAP_MAP));

// Every way a stop is named, for the new-only check: wider than what the rewrite matches.
const STOP_REFERENCE =
  /(?:--dt-color-|d-(?:bgc|fc|bc|divide|bgg-from|bgg-to)-)(purple|blue|magenta|gold|green|red)-(\d+)/g;

const lineOf = (content, index) => content.slice(0, index).split('\n').length;

/** 'old' or 'new' when only that scale has the value, 'shared' when the map changes it on both, else null. */
function classify (value, oldStops, newStops, changes) {
  if (!oldStops.has(value)) return newStops.has(value) ? 'new' : null;
  if (!changes) return null;
  return newStops.has(value) ? 'shared' : 'old';
}

function collector (content) {
  const found = { old: [], shared: [], new: [], bound: [] };
  return {
    found,
    add (kind, index, text) {
      if (kind) found[kind].push({ line: lineOf(content, index), text });
    },
  };
}

function planColors (content, filePath) {
  const { found, add } = collector(content);
  for (const { from, to } of colorStops.expressions) {
    for (const match of content.matchAll(from)) {
      const [, color, stop] = /(purple|blue|magenta|gold|green|red)-(\d+)/.exec(match[0]);
      const kind = classify(stop, OLD_STOPS[color], NEW_STOPS, to(...match) !== match[0]);
      if (kind !== 'new') add(kind, match.index, match[0]);
    }
  }
  for (const match of content.matchAll(STOP_REFERENCE)) {
    const [text, color, stop] = match;
    if (classify(stop, OLD_STOPS[color], NEW_STOPS) === 'new') add('new', match.index, text);
  }
  const { data } = applyConfigUntilStable(colorStops, content, { filePath });
  return { ...found, next: data, warnings: [] };
}

const GAP_TAG_NAMES = '(?:dt-stack|DtStack|dt-description-list|DtDescriptionList)';
const GAP_TAGS = new RegExp(`^${GAP_TAG_NAMES}$`);
const GAP_ATTR = /^(?::|v-bind:)?gap$/;
const GAP_CLASS = /d-(?:stack--(?:(?:sm|md|lg|xl)-)?|description-list--)gap-(\d+)/g;
const gapKind = value => classify(value, OLD_GAPS, NEW_GAPS, GAP_MAP[value] !== value);

function planGaps (original) {
  const guarded = protectQuotedMarkup(original);
  const content = guarded.content;
  const { found, add } = collector(content);
  const edits = [];
  const convert = (value, start, index, text) => {
    add(gapKind(value), index, text);
    if (GAP_MAP[value] != null && GAP_MAP[value] !== value) {
      edits.push({ start, end: start + value.length, text: GAP_MAP[value] });
    }
  };

  const tags = scanTags(content);
  for (const tag of tags.filter(tag => GAP_TAGS.test(tag.name))) {
    for (const attr of tag.attrs.filter(attr => GAP_ATTR.test(attr.name) && attr.value !== undefined)) {
      const text = content.slice(attr.start, attr.end);
      const bound = attr.name !== 'gap';
      const single = (bound ? /^\s*(?:(\d+)|(['"`])(\d+)\2)\s*$/ : /^(\d+)$/).exec(attr.value);
      if (single) {
        const value = single[1] ?? single[3];
        convert(value, attr.valueStart + attr.value.indexOf(value), attr.start, text);
      } else if (bound) {
        // An object or a ternary: left by hand, but its quoted numbers still show which scale it's on.
        const values = [...attr.value.matchAll(/(['"`])(\d+)\1/g)].map(match => match[2]);
        if (!values.length) continue;
        for (const value of values) add(gapKind(value), attr.start, text);
        add('bound', attr.start, text);
      }
    }
  }
  for (const match of content.matchAll(GAP_CLASS)) {
    convert(match[1], match.index + match[0].length - match[1].length, match.index, match[0]);
  }

  const unread = new RegExp(`<${GAP_TAG_NAMES}>`);
  const warnings = skippedWarnings(tags).filter(warning => unread.test(warning));
  return { ...found, next: guarded.restore(applyEdits(content, edits)), warnings };
}

export const SCALES = {
  color: {
    id: 'color-stops',
    label: 'colors',
    extensions: ['.css', '.less', '.html', '.vue', '.md', '.js', '.ts', '.jsx', '.tsx'],
    // Never rewritten, but a new-only stop in one still shows which scale the app is on.
    evidenceOnly: ['.scss', '.sass', '.styl', '.mjs'],
    plan: planColors,
  },
  gap: { id: 'stack-gap-to-spacing', label: 'stack gaps', extensions: ['.vue', '.html', '.js', '.ts', '.jsx', '.tsx', '.md'], plan: planGaps },
};

/** One file: `{ next, old, shared, new, bound, warnings }`. */
export const planContent = (scale, content, filePath = '') => SCALES[scale].plan(content, filePath);

// ── records ───────────────────────────────────────────────────────────────────

const RECORD_DIR = '.dialtone-migrations';
const toPosix = file => file.split(path.sep).join('/');
const covers = (dir, file) => dir === '.' || file === dir || file.startsWith(`${dir}/`);
// `native` gives the name on disk, however a case-insensitive volume was typed.
const realPath = dir => fs.existsSync(dir) ? fs.realpathSync.native(dir) : dir;

/** The real path of the repository holding `cwd`, or null outside git. */
export function repoRoot (cwd) {
  try {
    return realPath(execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd, env: gitEnvironment(cwd), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim());
  } catch {
    return null;
  }
}

/**
 * The folders already converted (`done`) and those whose run didn't finish
 * (`started`), as paths from the repository root.
 */
export function readRecord (scale, cwd) {
  const repository = repoRoot(cwd);
  const root = repository ?? realPath(cwd);
  const file = path.join(root, RECORD_DIR, SCALES[scale].id);
  const dir = toPosix(path.relative(root, realPath(cwd))) || '.';
  const record = { file, dir, inRepo: repository !== null, done: [], started: [] };
  if (!fs.existsSync(file)) return record;
  const lines = fs.readFileSync(file, 'utf8').split('\n').map(line => line.trim()).filter(Boolean);
  for (const line of lines) {
    const [, state, folder] = /^(from-9|started) (.+)$/.exec(line) ?? [];
    if (state) record[state === 'started' ? 'started' : 'done'].push(folder);
  }
  // Earlier versions wrote an empty file once the whole repository was converted.
  if (!lines.length) record.done.push('.');
  return record;
}

function writeRecord ({ file, done, started }) {
  const lines = [
    // Keeps the file from emptying, which reads as converted, when a `started` line is removed.
    ...(started.length ? ['# dialtone-migrate --from-9'] : []),
    ...done.map(dir => `from-9 ${dir}`),
    ...started.map(dir => `started ${dir}`),
  ];
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.map(line => `${line}\n`).join(''), 'utf8');
}

// ── one scale over many files ─────────────────────────────────────────────────

/**
 * What a run would do to `files` (absolute paths) under `cwd`.
 * @returns {{ writes, old, shared, newOnly, bound, short, warnings, refusal, record, converted }}
 *   `writes` is empty without `from9` or when `refusal` is set.
 */
export function planScale (scale, { cwd, files, from9, record = readRecord(scale, cwd) }) {
  const lists = { writes: [], old: [], shared: [], newOnly: [], bound: [], short: [], warnings: [] };
  const result = { record, ...lists, refusal: null };
  result.converted = record.done.some(dir => covers(dir, record.dir));
  result.unfinished = record.started.filter(dir => covers(dir, record.dir) || covers(record.dir, dir));

  const { extensions, evidenceOnly = [] } = SCALES[scale];
  for (const file of files) {
    const rewritable = extensions.some(ext => file.endsWith(ext));
    if (!rewritable && !evidenceOnly.some(ext => file.endsWith(ext))) continue;
    let content;
    try {
      content = fs.readFileSync(file, 'utf8');
    } catch { continue; }
    const plan = planContent(scale, content, file);
    const name = toPosix(path.relative(cwd, file));
    const at = entry => ({ file: name, ...entry });
    // What's left by hand stays reported once the folder is recorded.
    result.bound.push(...plan.bound.map(at));
    result.warnings.push(...plan.warnings.map(warning => `${name}: ${warning}`));
    const inRepo = record.dir === '.' ? name : `${record.dir}/${name}`;
    if (record.done.some(dir => covers(dir, inRepo))) continue;

    result.newOnly.push(...plan.new.map(at));
    if (!rewritable) continue;
    result.old.push(...plan.old.map(at));
    result.shared.push(...plan.shared.map(at));
    if (plan.next === content) continue;
    if (isLikelyMinified(content)) result.short.push(name);
    else result.writes.push({ file, name, data: plan.next });
  }

  if (!from9) result.writes = [];
  else if (!record.inRepo) result.refusal = { reason: 'no-git' };
  else if (result.unfinished.length) result.refusal = { reason: 'unfinished' };
  else if (result.newOnly.length) result.refusal = { reason: 'new-only' };
  if (result.refusal) result.writes = [];
  return result;
}

/** Writes the planned files between a `started` line and the `from-9` line that replaces it. */
export function applyScalePlan ({ writes, record }) {
  const { dir, done, started } = record;
  writeRecord({ ...record, started: [...started, dir] });
  for (const { file, data } of writes) fs.writeFileSync(file, data, 'utf8');
  writeRecord({ ...record, done: [...done, dir] });
}

// ── messages ──────────────────────────────────────────────────────────────────

const places = (entries, limit) => [
  ...entries.slice(0, limit).map(({ file, line, text }) => `      ${file}:${line}  ${text}`),
  ...(entries.length > limit ? [`      ... and ${entries.length - limit} more`] : []),
];

export function refusalLines (scale, { refusal, newOnly, unfinished }) {
  const { label } = SCALES[scale];
  if (refusal.reason === 'no-git') {
    return [`✗ --from-9 changed no ${label}: run it inside a git repository, so it can be undone and recorded.`];
  }
  if (refusal.reason === 'unfinished') {
    return [`✗ --from-9 changed no ${label}.`, ...unfinishedLines(scale, unfinished)];
  }
  return [
    `✗ --from-9 changed no ${label}: these values exist only on the new scale, so this folder isn't all Dialtone 9:`,
    ...places(newOnly, 10),
    '    Use --cwd on folders without them, and convert the rest by hand.',
  ];
}

export const unfinishedLines = (scale, unfinished) => unfinished.map(dir =>
  `⚠ A --from-9 run on ${dir} didn't finish. Undo its changes, remove the \`started ${dir}\` line from ` +
  `.dialtone-migrations/${SCALES[scale].id}, then run again.`);

export const boundLines = bound => bound.length
  ? [`⚠ ${bound.length} bound gap value(s) to check by hand:`, ...places(bound, 10)]
  : [];

export const shortLines = short => short.length
  ? ['⚠ Left these files unchanged (3 line breaks or fewer, so they read as minified). Convert them by hand:',
    ...short.slice(0, 10).map(name => `      ${name}`)]
  : [];

/**
 * The one block that ends a run without --from-9, for both scales together.
 * `command` is left out when a run didn't finish.
 */
export function keptLines ({ old, shared, command }) {
  if (!old.length) {
    return shared.length
      ? [`○ Left ${shared.length} values that exist on both scales. Only if this app was on Dialtone 9.191 or ` +
        'earlier and never converted, add --from-9.']
      : [];
  }
  return [
    `⚠ Found ${old.length} values only Dialtone 9 has, so this app looks unconverted:`,
    ...places(old, 3),
    ...(command
      ? [`    Left unchanged (${shared.length} more exist on both scales). If it was on Dialtone 9.191 or earlier, run:`,
        `      ${command}`]
      : []),
    `    Already on 10? Fix the ${old.length} by hand: they don't work there.`,
  ];
}
