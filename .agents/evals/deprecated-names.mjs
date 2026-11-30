#!/usr/bin/env node
// Finds deprecated Dialtone names shown as current in agent guidance.
// Agents copy examples, so a skill or rule that shows `--dt-size-400` teaches it.
// A name passes when the same sentence says it is deprecated or legacy: agents may be told what not to use.
// Run directly to list hits (exit 1 when there are any), or import findDeprecatedNames (the contract eval does).
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Class prefixes whose pixel-suffixed names are deprecated, as in `d-p8`, `d-g8`, `d-hmn64`, `d-mtn8`, `d-t8`,
// `d-bar8` or `d-btr4`. The families follow the maps in
// `packages/eslint-plugin-dialtone/lib/generated/migration-guidance.json`.
// Token-stop names put a hyphen before the stop (`d-p-100`), and percentage names end in `p` (`d-w100p`).
const PIXEL_CLASS_PREFIXES = [
  'p', 'pt', 'pr', 'pb', 'pl', 'px', 'py',
  'm', 'mt', 'mr', 'mb', 'ml', 'mx', 'my',
  'mn', 'mtn', 'mrn', 'mbn', 'mln', 'mxn', 'myn',
  'g', 'gg', 'rg', 'cg', 'flg', 'grg', 'gcg',
  'h', 'w', 'hmn', 'hmx', 'wmn', 'wmx',
  't', 'r', 'b', 'l', 'x', 'y', 'all',
  'bar', 'btr', 'bbr', 'blr', 'brr',
];

// The deprecated families, in one place so other checks can import the same list.
export const DEPRECATED_NAME_RULES = [
  { id: 'space-token', pattern: /--dt-space-/g, why: '`--dt-space-*` is deprecated; use `--dt-spacing-*`' },
  {
    id: 'numeric-size-token',
    pattern: /--dt-size-(\d|\*)/g,
    why: 'numeric `--dt-size-*` is deprecated; use `--dt-layout-*` for heights and sizes, `--dt-spacing-*` for gaps, padding and margins',
  },
  {
    id: 'numeric-size-reference',
    pattern: /\{size\.\d/g,
    why: '`{size.<n>}` is the deprecated numeric family; use `{layout.*}` or `{spacing.*}`',
  },
  { id: 'space-js', pattern: /\bdtSpace/g, why: '`dtSpace*` is deprecated; use `dtSpacing*`' },
  {
    id: 'numeric-size-js',
    pattern: /\bdtSize(\d|\*|\b)/g,
    why: 'numeric `dtSize*` is deprecated; `dtSizeBorder*` and `dtSizeRadius*` are current',
  },
  {
    id: 'pixel-class',
    pattern: new RegExp(`(?<![\\w-])d-(${PIXEL_CLASS_PREFIXES.join('|')})\\d+\\b`, 'g'),
    why: 'pixel-named classes are deprecated; use token-stop names such as `d-p-100`',
  },
  {
    id: 'stack-flow-class',
    pattern: /(?<![\w-])d-(stack|flow)\d+\b/g,
    why: 'numbered `d-stack*` and `d-flow*` classes are deprecated; use DtStack `gap` (with `direction="row"` for `d-flow`)',
  },
];

// Guidance agents read. Each path is searched only if it is tracked.
export const GUIDANCE_PATHS = [
  '.agents',
  '.claude',
  '.codex',
  'packages/dialtone-mcp-server/skills',
  '.coderabbit.yaml',
  'AGENTS.md',
  'CLAUDE.md',
  ':(glob)**/CLAUDE.md',
  ':(glob)**/AGENTS.md',
];

// Words that mark a name as one to avoid, checked in the sentence that holds the name.
// "Migration" is not one: "Migration: replace X with Y" can recommend a deprecated Y.
const WARNING_WORDS = /\bdeprecat|\blegacy\b|\bnever use\b|\bdo not use\b|\bdon't use\b/i;

// Files whose job is to describe old names: migration inputs, this check, and the contract eval that lists known hits.
const SKIPPED_FILES = [
  /(^|\/)dt-migrate\.md$/,
  /^\.agents\/evals\/deprecated-names\.mjs$/,
  /^\.agents\/evals\/run-skill-contract-evals\.mjs$/, // drop with its deprecatedNamePendingHits
];

// git grep's extended regex has no \d or \b, so a loose prefilter runs there and the rules decide.
const PREFILTER = 'dt-space-|dt-size-|\\{size\\.|dtSpace|dtSize|d-[a-z]{1,5}[0-9]';

// The sentence (split at `. `, `; `, `? ` or `! `) that contains the character at `index`.
function sentenceAt(text, index) {
  const before = text.slice(0, index);
  const start = Math.max(...['. ', '; ', '? ', '! '].map((end) => before.lastIndexOf(end)));
  const rest = text.slice(index);
  const ends = ['. ', '; ', '? ', '! '].map((end) => rest.indexOf(end)).filter((i) => i >= 0);
  const end = ends.length ? index + Math.min(...ends) : text.length;
  return text.slice(start < 0 ? 0 : start + 2, end);
}

// A line that may carry a sentence over to the next one: plain prose (not a heading, fence, comment,
// table row or blank) that does not end in punctuation or a YAML block marker.
function wrapsOn(line) {
  const text = line.trim();
  return text !== '' && !/^(#|```|~~~|\|)|<!--|-->/.test(text) && !/[.;:!?|>]$/.test(text);
}

// A line that carries on the previous line's sentence: it does not start a block or a new sentence.
// When unsure, do not join: a false hit is visible, a warning borrowed from another sentence is not.
function continues(line) {
  return line.trim() !== '' && !/^\s*([-*+] |\d+\. |#|\||```|~~~|<!--|[A-Z])/.test(line);
}

// The hit's line plus at most one wrapped line on each side, and where the line starts in that text.
function withWrappedLines(lines, lineIndex) {
  const line = lines[lineIndex];
  const previous = lines[lineIndex - 1];
  const next = lines[lineIndex + 1];
  const before = previous !== undefined && wrapsOn(previous) && continues(line) ? `${previous.trim()} ` : '';
  const after = next !== undefined && wrapsOn(line) && continues(next) ? ` ${next.trim()}` : '';
  return { text: `${before}${line}${after}`, offset: before.length };
}

function grepGuidance(root) {
  // -z separates file, line number and text with NUL, so colons in a line or path stay intact.
  const args = ['-C', root, 'grep', '-n', '-z', '-I', '-E', '-e', PREFILTER, '--', ...GUIDANCE_PATHS];
  try {
    return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  } catch (error) {
    if (error.status === 1) return ''; // git grep exits 1 when nothing matches
    throw error;
  }
}

export function findDeprecatedNames(root) {
  const hits = [];
  const files = new Map(); // file -> its lines, read once per file with a hit
  for (const record of grepGuidance(root).split('\n').filter(Boolean)) {
    const [file, lineNumber, text] = record.split('\0');
    if (SKIPPED_FILES.some((pattern) => pattern.test(file))) continue;
    if (!files.has(file)) files.set(file, readFileSync(join(root, file), 'utf8').split(/\r?\n/));
    const context = withWrappedLines(files.get(file), Number(lineNumber) - 1);
    for (const rule of DEPRECATED_NAME_RULES) {
      for (const match of text.matchAll(rule.pattern)) {
        if (WARNING_WORDS.test(sentenceAt(context.text, context.offset + match.index))) continue;
        hits.push({ file, line: Number(lineNumber), rule: rule.id, why: rule.why, text: text.trim() });
      }
    }
  }
  return hits;
}

function isEntryPoint() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isEntryPoint()) {
  const root = resolve(process.argv[2] ?? resolve(dirname(fileURLToPath(import.meta.url)), '../..'));
  const hits = findDeprecatedNames(root);
  for (const hit of hits) console.log(`${hit.file}:${hit.line} [${hit.rule}] ${hit.why}\n    ${hit.text.slice(0, 160)}`);
  console.log(hits.length ? `${hits.length} deprecated names shown as current.` : 'No deprecated names shown as current.');
  process.exitCode = hits.length ? 1 : 0;
}
