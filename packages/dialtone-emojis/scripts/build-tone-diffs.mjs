#!/usr/bin/env node
/**
 * Generates the skin-tone difference files in `src/tones/` from the full tone lists in `src/`.
 *
 * The People, Activity and Objects categories each ship a `-default` list and five skin-tone lists
 * (light, medium-light, medium, medium-dark, dark). Most entries are identical across tones, so the
 * package index rebuilds each tone list from the default list plus a small difference file instead of
 * importing all six full lists.
 *
 * The full lists in `src/*.json` stay the source of truth and keep shipping unchanged, because consumers
 * may import them directly. Run this script after editing any of them.
 *
 * Difference file format (`src/tones/<category>-<tone>.json`):
 *   A JSON array read in order. Each element is one of:
 *   - `[start, length]` (an array of two integers): copy `length` consecutive entries from the default
 *     list, starting at index `start`.
 *   - `{ ...entry }` (an object): an entry that does not appear in the default list, copied as is.
 *   Concatenating the parts in order gives the full tone list, with the same order and the same entries.
 *   Copied entries are the same objects as in the default list (shared, not cloned); this is intended.
 *
 *   Example: default `[A, B, C, D]`, tone `[A, B, X, D]` → `[[0, 2], X, [3, 1]]`.
 *
 * `index.js` and `index.cjs` implement the reader (`applyToneDiff`); `index.test.cjs` checks that every
 * rebuilt list deep-equals its full source file.
 *
 * Usage:
 *   node packages/dialtone-emojis/scripts/build-tone-diffs.mjs          write the difference files
 *   node packages/dialtone-emojis/scripts/build-tone-diffs.mjs --check  exit 1 if any file is out of date
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SRC_DIR = path.join(__dirname, '../src');
const TONES_DIR = path.join(SRC_DIR, 'tones');

const TONE_CATEGORIES = ['activity', 'objects', 'people'];
const TONES = ['light', 'medium-light', 'medium', 'medium-dark', 'dark'];

const readList = (file) => JSON.parse(readFileSync(file, 'utf8'));

/**
 * Builds the difference between a tone list and its default list, in the format described above.
 * Entries are compared by their serialized JSON, so a copied entry matches its original exactly,
 * key order included.
 */
function buildToneDiff (defaultList, toneList) {
  const defaultIndexes = new Map(defaultList.map((entry, index) => [JSON.stringify(entry), index]));
  const diff = [];
  let run = null;

  for (const entry of toneList) {
    const index = defaultIndexes.get(JSON.stringify(entry));

    if (index === undefined) {
      diff.push(entry);
      run = null;
    } else if (run && run[0] + run[1] === index) {
      run[1] += 1;
    } else {
      run = [index, 1];
      diff.push(run);
    }
  }

  return diff;
}

/**
 * Reference reader, used here to verify each generated file before it is written.
 * Keep it in step with `applyToneDiff` in `index.js` and `index.cjs`.
 */
function applyToneDiff (defaultList, diff) {
  return diff.flatMap((part) => (Array.isArray(part) ? defaultList.slice(part[0], part[0] + part[1]) : [part]));
}

function generate () {
  const outputs = [];

  for (const category of TONE_CATEGORIES) {
    const defaultList = readList(path.join(SRC_DIR, `${category}-default.json`));

    for (const tone of TONES) {
      const name = `${category}-${tone}.json`;
      const toneList = readList(path.join(SRC_DIR, name));
      const diff = buildToneDiff(defaultList, toneList);

      if (JSON.stringify(applyToneDiff(defaultList, diff)) !== JSON.stringify(toneList)) {
        throw new Error(`Rebuilding ${name} from its difference file does not match the source.`);
      }

      outputs.push({ file: path.join(TONES_DIR, name), content: `${JSON.stringify(diff)}\n` });
    }
  }

  return outputs;
}

function check (outputs) {
  const stale = outputs.filter(({ file, content }) => !existsSync(file) || readFileSync(file, 'utf8') !== content);

  if (stale.length) {
    stale.forEach(({ file }) => console.error(`Out of date: ${path.relative(SRC_DIR, file)}`));
    console.error('Run: node packages/dialtone-emojis/scripts/build-tone-diffs.mjs');
    process.exit(1);
  }

  console.info(`All ${outputs.length} skin-tone difference files are up to date.`);
}

function write (outputs) {
  if (!existsSync(TONES_DIR)) {
    mkdirSync(TONES_DIR, { recursive: true });
  }

  outputs.forEach(({ file, content }) => writeFileSync(file, content));
  console.info(`Wrote ${outputs.length} skin-tone difference files to ${TONES_DIR}`);
}

const outputs = generate();

if (process.argv.includes('--check')) {
  check(outputs);
} else {
  write(outputs);
}
