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
import { fileURLToPath } from 'node:url';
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

// Whole class names only: card-stack--gap-400 and d-bgc-red-800-custom are the app's own.
const NAME_CHAR = '[\\p{L}\\p{N}_\\u{80}-\\u{10FFFF}-]';

// Every way a stop is named, for the new-only check: wider than what the rewrite matches.
// A custom property may carry a suffix such as -hsl; a class name may not.
const HUES = '(purple|blue|magenta|gold|green|red)';
const STOP_REFERENCE = new RegExp(
  `(?:--dt-color-|(?<!${NAME_CHAR})d-(?:bgc|fc|bc|divide|bgg-from|bgg-to)-(?=[a-z]+-\\d+(?!${NAME_CHAR})))` +
  `${HUES}-(\\d+)`, 'gu');

// Printed commands name this version: an older installed copy ignores --from-9 and converts.
function ownCommand () {
  for (let dir = path.dirname(fileURLToPath(import.meta.url)); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const file = path.join(dir, 'package.json');
    const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
    if (data?.bin?.['dialtone-migrate']) return `npx --package ${data.name}@${data.version} dialtone-migrate`;
  }
  throw new Error('dialtone-migrate: its package.json is missing');
}

export const MIGRATE_COMMAND = ownCommand();

const lineOf = (content, index) => content.slice(0, index).split('\n').length;

/** 'old' or 'new' when only that scale has the value, 'shared' when the map changes it on both, else null. */
function classify (value, oldStops, newStops, changes) {
  if (!oldStops.has(value)) return newStops.has(value) ? 'new' : null;
  if (!changes) return null;
  return newStops.has(value) ? 'shared' : 'old';
}

function collector (content) {
  const found = { old: [], shared: [], new: [], bound: [], unmatched: [], hidden: [] };
  return {
    found,
    add (kind, index, text) {
      if (kind) found[kind].push({ line: lineOf(content, index), text });
    },
  };
}

const renames = (color, stop) => {
  const name = `var(--dt-color-${color}-${stop})`;
  return applyConfigUntilStable(colorStops, name).data !== name;
};

function planColors (content, filePath) {
  const { found, add } = collector(content);
  const rewritten = [];
  for (const { from, to } of colorStops.expressions) {
    for (const match of content.matchAll(from)) {
      rewritten.push([match.index, match.index + match[0].length]);
      const [, color, stop] = /(purple|blue|magenta|gold|green|red)-(\d+)/.exec(match[0]);
      const kind = classify(stop, OLD_STOPS[color], NEW_STOPS, to(...match) !== match[0]);
      if (kind !== 'new') add(kind, match.index, match[0]);
    }
  }
  for (const match of content.matchAll(STOP_REFERENCE)) {
    const [text, color, stop] = match;
    // A stop only the old scale has is always renamed, so `changes` is true.
    const kind = classify(stop, OLD_STOPS[color], NEW_STOPS, true);
    if (kind === 'new') add('new', match.index, text);
    // A var() with a fallback or spaces, a bare name: the rewrite misses it.
    else if (!rewritten.some(([start, end]) => match.index >= start && match.index < end)) {
      if (kind === 'old') add('unmatched', match.index, text);
      // A stop on both scales counts only if the map renames it.
      else if (kind === 'shared' && renames(color, stop)) add('hidden', match.index, text);
    }
  }
  const { data } = applyConfigUntilStable(colorStops, content, { filePath });
  return { ...found, next: data, count: found.old.length + found.shared.length, warnings: [] };
}

const GAP_TAG_NAMES = '(?:dt-stack|DtStack|dt-description-list|DtDescriptionList)';
const GAP_TAGS = new RegExp(`^${GAP_TAG_NAMES}$`);
const GAP_ATTR = /^(?::|v-bind:)?gap$/;
const GAP_CLASS = new RegExp(
  `(?<!${NAME_CHAR})d-(?:stack--(?:(?:sm|md|lg|xl)-)?|description-list--)gap-(\\d+)(?!${NAME_CHAR})`, 'gu');
const gapKind = value => classify(value, OLD_GAPS, NEW_GAPS, GAP_MAP[value] !== value);

function planGaps (original) {
  const guarded = protectQuotedMarkup(original);
  const content = guarded.content;
  const { found, add } = collector(content);
  const edits = [];
  const convert = (value, start, index, text) => {
    const kind = gapKind(value);
    add(kind, index, text);
    if (kind === 'old' || kind === 'shared') edits.push({ start, end: start + value.length, text: GAP_MAP[value] });
  };

  const tags = scanTags(content);
  for (const tag of tags.filter(tag => GAP_TAGS.test(tag.name))) {
    for (const attr of tag.attrs.filter(attr => GAP_ATTR.test(attr.name) && attr.value !== undefined)) {
      const text = content.slice(attr.start, attr.end);
      const bound = attr.name !== 'gap';
      const single = (bound ? /^\s*(['"`]?)(?<value>\d+)\1\s*$/ : /^(?<value>\d+)$/).exec(attr.value);
      if (single) {
        const { value } = single.groups;
        convert(value, attr.valueStart + attr.value.indexOf(value), attr.start, text);
      } else if (bound) {
        // An object or a ternary: left by hand. Only its quoted numbers show which scale it's on.
        for (const [,, value] of attr.value.matchAll(/(['"`])(\d+)\1/g)) add(gapKind(value), attr.start, text);
        if (/\b\d+\b/.test(attr.value)) add('bound', attr.start, text);
      }
    }
  }
  for (const match of content.matchAll(GAP_CLASS)) {
    convert(match[1], match.index + match[0].length - match[1].length, match.index, match[0]);
  }

  const unread = new RegExp(`<${GAP_TAG_NAMES}>`);
  const warnings = skippedWarnings(tags).filter(warning => unread.test(warning));
  return { ...found, next: guarded.restore(applyEdits(content, edits)), count: edits.length, warnings };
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
  gap: {
    id: 'stack-gap-to-spacing',
    label: 'stack gaps',
    extensions: ['.vue', '.html', '.js', '.ts', '.jsx', '.tsx', '.md'],
    // Never rewritten: a .d-stack--gap-25 selector still shows which scale the app is on.
    evidenceOnly: ['.css', '.less', '.scss', '.sass', '.styl'],
    plan: planGaps,
  },
};

/** One file: `{ next, count, old, shared, new, bound, unmatched, warnings }`; `count` is what `next` converts. */
export const planContent = (scale, content, filePath = '') => SCALES[scale].plan(content, filePath);

// ── records ───────────────────────────────────────────────────────────────────

const RECORD_DIR = '.dialtone-migrations';
// A record keeps this line, so removing the others never leaves it empty.
const RECORD_HEADER = '# dialtone-migrate --from-9';
const toPosix = file => file.split(path.sep).join('/');
export const covers = (dir, file) => dir === '.' || file === dir || file.startsWith(`${dir}/`);
// `native` gives the name on disk, however a case-insensitive volume was typed.
const realPath = dir => fs.existsSync(dir) ? fs.realpathSync.native(dir) : dir;

export const recordPath = scale => `${RECORD_DIR}/${SCALES[scale].id}`;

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

const emptyRecord = () => ({ done: [], started: [], legacy: false });

/** A record's lines: folders already converted (`done`) and those whose run didn't finish (`started`). */
export function parseRecord (scale, text) {
  const record = emptyRecord();
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean);
  for (const line of lines) {
    const [, state, folder] = /^(from-9|started) (.+)$/.exec(line) ?? [];
    if (state) record[state === 'started' ? 'started' : 'done'].push(folder);
  }
  // Earlier versions wrote an empty file once the whole repository's colors were converted.
  if (!lines.length && scale === 'color') Object.assign(record, { done: ['.'], legacy: true });
  return record;
}

const readRecordFile = (scale, file) =>
  fs.existsSync(file) ? parseRecord(scale, fs.readFileSync(file, 'utf8')) : emptyRecord();

/** The record for `cwd`, with folders as paths from the repository root. */
export function readRecord (scale, cwd) {
  const repository = repoRoot(cwd);
  const root = repository ?? realPath(cwd);
  const file = path.join(root, recordPath(scale));
  const dir = toPosix(path.relative(root, realPath(cwd))) || '.';
  return { scale, file, dir, inRepo: repository !== null, ...readRecordFile(scale, file) };
}

// Reads the record again right before writing, so lines another run added are kept.
function updateRecord ({ scale, file }, change) {
  const { done, started } = change(readRecordFile(scale, file));
  const lines = [RECORD_HEADER, ...done.map(dir => `from-9 ${dir}`), ...started.map(dir => `started ${dir}`)];
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Renamed into place, so an interrupted write can't leave a record that reads as empty.
  fs.writeFileSync(`${file}.tmp`, lines.map(line => `${line}\n`).join(''), 'utf8');
  fs.renameSync(`${file}.tmp`, file);
}

// ── one scale over many files ─────────────────────────────────────────────────

/**
 * What a run would do to `files` (absolute paths) under `cwd`.
 * `newOnlyOn` is `{ scale, newOnly }` when the other scale has a new-only value here.
 * @returns {{ writes, old, shared, newOnly, stale, noted, bound, unmatched, unrewritten, short, unreadable,
 *   unrewrittenOld, warnings, refusal, record }} `writes` is empty without `from9` or when `refusal` is set. In folders
 *   recorded as converted, `stale` holds old-only values and `noted` values on both scales.
 */
export function planScale (scale, { cwd, files, from9, newOnlyOn, record = readRecord(scale, cwd) }) {
  const lists = Object.fromEntries(
    ['writes', 'old', 'shared', 'newOnly', 'stale', 'noted', 'bound', 'unmatched', 'unrewritten', 'unrewrittenOld',
      'short', 'unreadable', 'warnings'].map(key => [key, []]),
  );
  const result = { record, ...lists, refusal: null };
  result.unfinished = record.started.filter(dir => covers(dir, record.dir) || covers(record.dir, dir));

  const { extensions, evidenceOnly = [] } = SCALES[scale];
  for (const file of files) {
    const rewritable = extensions.some(ext => file.endsWith(ext));
    if (!rewritable && !evidenceOnly.some(ext => file.endsWith(ext))) continue;
    const name = toPosix(path.relative(cwd, file));
    const inRepo = record.dir === '.' ? name : `${record.dir}/${name}`;
    const recorded = record.done.find(dir => covers(dir, inRepo));
    let content;
    try {
      content = fs.readFileSync(file, 'utf8');
    } catch {
      if (recorded === undefined) result.unreadable.push(name);
      result.warnings.push(`${name}: couldn't read it`);
      continue;
    }
    const plan = planContent(scale, content, file);
    const at = entry => ({ file: name, ...entry });
    // What's left by hand stays reported once the folder is recorded.
    result.bound.push(...plan.bound.map(at));
    if (rewritable) result.unmatched.push(...plan.unmatched.map(at));
    result.warnings.push(...plan.warnings.map(warning => `${name}: ${warning}`));
    const unrecorded = recorded === undefined;

    // Stops on both scales that the rewrite misses: counted as shared, never as converted.
    const hidden = plan.hidden ?? [];
    if (unrecorded) result.newOnly.push(...plan.new.map(at));
    if (!rewritable) {
      result.unrewritten.push(...[...plan.old, ...plan.shared, ...plan.unmatched, ...hidden].map(at));
      result.unrewrittenOld.push(...[...plan.old, ...plan.unmatched].map(at));
      continue;
    }
    if (unrecorded) {
      result.old.push(...plan.old.map(at));
      result.shared.push(...[...plan.shared, ...hidden].map(at));
      if (from9) result.unmatched.push(...hidden.map(at));
    } else {
      result.stale.push(...plan.old.map(entry => at({ ...entry, dir: recorded })));
      result.noted.push(...[...plan.shared, ...hidden].map(entry => at({ ...entry, dir: recorded })));
    }
    if (plan.next === content) continue;
    if (isLikelyMinified(content)) result.short.push(name);
    else if (unrecorded) result.writes.push({ file, name, data: plan.next, before: content, count: plan.count });
  }

  if (from9) {
    if (!record.inRepo) result.refusal = { reason: 'no-git' };
    else if (result.unfinished.length) result.refusal = { reason: 'unfinished' };
    else if (result.unreadable.length) result.refusal = { reason: 'unreadable' };
    else if (result.newOnly.length) result.refusal = { reason: 'new-only' };
    else if (newOnlyOn) result.refusal = { reason: 'new-only-elsewhere', ...newOnlyOn };
  }
  if (!from9 || result.refusal) result.writes = [];
  return result;
}

/** Names of the planned files that no longer hold what was planned from. */
export const changedSince = writes => writes.filter(({ file, before }) => {
  try {
    return fs.readFileSync(file, 'utf8') !== before;
  } catch {
    return true;
  }
}).map(({ name }) => name);

export const changedLines = changed => [
  '✗ Nothing written: these files changed since they were read. Run again:',
  ...names(changed),
];

/**
 * Writes the planned files between a `started` line and the `from-9` line that replaces it.
 * Returns the files that changed since planning; when there are any, nothing is written.
 */
export function applyScalePlan ({ writes, record }) {
  const changed = changedSince(writes);
  if (changed.length) return changed;
  const { dir } = record;
  updateRecord(record, ({ done, started }) => ({ done, started: [...started, dir] }));
  for (const { file, data } of writes) fs.writeFileSync(file, data, 'utf8');
  updateRecord(record, ({ done, started }) => ({
    done: [...new Set([...done, dir])],
    started: started.filter(other => other !== dir),
  }));
  return changed;
}

// ── messages ──────────────────────────────────────────────────────────────────

const list = (items, limit) => [
  ...items.slice(0, limit).map(item => `      ${item}`),
  ...(items.length > limit ? [`      ... and ${items.length - limit} more`] : []),
];
const places = (entries, limit) => list(entries.map(({ file, line, text }) => `${file}:${line}  ${text}`), limit);
const names = files => list(files, 10);

// `onlyHint` is off for dialtone-merge-migrate, which has no --only.
export function refusalLines (scale, { refusal, newOnly, unfinished, unreadable }, { onlyHint = true } = {}) {
  const { label } = SCALES[scale];
  if (refusal.reason === 'no-git') {
    return [`✗ --from-9 changed no ${label}: run it inside a git repository, so it can be undone and recorded.`];
  }
  if (refusal.reason === 'unfinished') {
    return [`✗ --from-9 changed no ${label}.`, ...unfinishedLines(scale, unfinished)];
  }
  if (refusal.reason === 'unreadable') {
    return [
      `✗ --from-9 changed no ${label}: couldn't read these files, so it can't tell which scale they're on:`,
      ...names(unreadable),
    ];
  }
  if (refusal.reason === 'new-only-elsewhere') {
    return [
      `✗ --from-9 changed no ${label}: values that exist only on the new scale were found on ` +
        `${SCALES[refusal.scale].label}, so this folder may be on it already:`,
      ...places(refusal.newOnly, 3),
      ...(onlyHint
        ? [`    If ${SCALES[refusal.scale].label} here were already converted, --only ${SCALES[scale].id} --from-9 ` +
          `judges ${label} alone.`]
        : []),
    ];
  }
  return [
    `✗ --from-9 changed no ${label}: these values exist only on the new scale, so this folder isn't all on ` +
      'Dialtone 9.191 or earlier:',
    ...places(newOnly, 10),
    '    Use --cwd on folders without them, and convert the rest by hand.',
  ];
}

export const unfinishedLines = (scale, unfinished) => unfinished.map(dir =>
  `⚠ A --from-9 run on ${dir} didn't finish. Undo its changes, remove the \`started ${dir}\` line from ` +
  `${recordPath(scale)}, then run again.`);

const boundLines = bound => bound.length
  ? [`⚠ ${bound.length} bound gap value(s) to check by hand:`, ...places(bound, 10)]
  : [];

const shortLines = short => short.length
  ? ['⚠ Left these files unchanged (3 line breaks or fewer, so they read as minified). Convert them by hand:',
    ...names(short)]
  : [];

const unmatchedLines = unmatched => unmatched.length
  ? [`⚠ ${unmatched.length} color value(s) to convert by hand:`, ...places(unmatched, 10)]
  : [];

const unrewrittenLines = unrewritten => unrewritten.length
  ? [`⚠ ${unrewritten.length} value(s) in files this doesn't rewrite. From Dialtone 9, convert them by hand:`,
    ...places(unrewritten, 10)]
  : [];

/** What a run leaves for the person to convert. */
export const byHandLines = ({ bound, unmatched, unrewritten, short }) =>
  [...boundLines(bound), ...unmatchedLines(unmatched), ...unrewrittenLines(unrewritten), ...shortLines(short)];

const undoLines = (scale, record, entries) => [...new Set(entries.map(({ dir }) => dir))].map(dir => record.legacy
  ? `    If you undid that run, delete ${recordPath(scale)}, then run again.`
  : `    If you undid that run, remove the \`from-9 ${dir}\` line from ${recordPath(scale)}, then run again.`);

const notedLines = (scale, { noted, record }) => noted.length
  ? [`○ Left ${noted.length} value(s) that exist on both scales: ${recordPath(scale)} lists this folder as already covered by an earlier run.`,
    ...undoLines(scale, record, noted)]
  : [];

const staleLines = (scale, { stale, record }) => stale.length
  ? [`⚠ Found ${stale.length} values only the old scale has in a folder recorded as converted:`,
    ...places(stale, 3),
    ...undoLines(scale, record, stale),
    '    Otherwise fix them by hand.']
  : [];

/** Everything a scale's plan leaves as it is, and why. */
export const leftLines = (scale, plan) => [
  ...plan.warnings.map(warning => `⚠ ${warning}`),
  ...notedLines(scale, plan),
  ...staleLines(scale, plan),
  ...byHandLines(plan),
];

export const convertedLine = writes =>
  `Converted ${writes.reduce((sum, { count }) => sum + count, 0)} value(s) in ${writes.length} file(s).`;

/** True only when the scan met nothing old or uncertain, so there's nothing to list either. */
export const foundNothing = plan =>
  ['old', 'shared', 'stale', 'noted', 'bound', 'unmatched', 'unrewritten', 'short', 'warnings', 'unfinished']
    .every(list => !plan[list].length);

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
    `⚠ Found ${old.length} values only the old scale has, so this app looks unconverted:`,
    ...places(old, 3),
    ...(command
      ? [`    Left unchanged (${shared.length} more exist on both scales). If it was on Dialtone 9.191 or earlier, run:`,
        `      ${command}`]
      : []),
    `    Already on 10? Fix the ${old.length} by hand: they don't work there.`,
  ];
}
