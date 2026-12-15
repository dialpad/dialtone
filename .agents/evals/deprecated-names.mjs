#!/usr/bin/env node
// Finds deprecated Dialtone names shown as current in agent guidance.
// Agents copy examples, so a skill or rule that shows `--dt-size-400` teaches it.
// A name passes when the same sentence says it is deprecated or legacy: agents may be told what not to use.
// In --docs mode, this exception applies only to Markdown prose, inline references, and ordinary comments.
// Run directly to list hits (exit 1 when there are any), or import findDeprecatedNames (the contract eval does).
// Pass --docs to check pixel class names in the public documentation site.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Class prefixes whose pixel-suffixed names are deprecated, as in `d-p8`, `d-g8`, `d-hmn64`, `d-mtn8`, `d-t8`,
// `d-tn8`, `d-bar8` or `d-btr4`. The families follow `utilityMetadata` in
// `packages/dialtone-css/postcss/migration-metadata.cjs` and the ESLint plugin's `deprecated-*` rules.
// Token-stop names put a hyphen before the stop (`d-p-100`), and percentage names end in `p` (`d-w100p`).
const PIXEL_CLASS_PREFIXES = [
  'p', 'pt', 'pr', 'pb', 'pl', 'px', 'py',
  'm', 'mt', 'mr', 'mb', 'ml', 'mx', 'my',
  'mn', 'mtn', 'mrn', 'mbn', 'mln', 'mxn', 'myn',
  'g', 'gg', 'rg', 'cg', 'flg', 'grg', 'gcg',
  'h', 'w', 'hmn', 'hmx', 'wmn', 'wmx',
  't', 'r', 'b', 'l', 'x', 'y', 'all',
  'tn', 'rn', 'bn', 'ln', 'xn', 'yn', 'alln',
  'bar', 'btr', 'bbr', 'blr', 'brr',
];

// The deprecated families, in one place so other checks can import the same list. The patterns are not
// global, so an importer's `.test()` leaves no `lastIndex` behind; the scanner makes its own global copy.
export const DEPRECATED_NAME_RULES = [
  {
    id: 'space-token',
    pattern: /--dt-space-/,
    why: '`--dt-space-*` is deprecated; replace it by value, not stop number (`--dt-space-400` is 8px → `--dt-spacing-100`)',
  },
  {
    id: 'numeric-size-token',
    pattern: /--dt-size-(\d|\*)/,
    why: 'numeric `--dt-size-*` is deprecated; replace it by value: `--dt-spacing-*` for gaps, padding and margins, `--dt-layout-*` for heights and sizes, `--dt-size-border-*` or `--dt-size-radius-*` for borders and radii (`--dt-size-400` is 8px → `--dt-spacing-100`)',
  },
  {
    id: 'numeric-size-reference',
    pattern: /\{size\.\d/,
    why: '`{size.<n>}` is the deprecated numeric family; reference `{spacing.*}`, `{layout.*}`, `{size.border.*}` or `{size.radius.*}` by value, not stop number',
  },
  {
    id: 'space-js',
    pattern: /\bdtSpace/,
    why: '`dtSpace*` is deprecated; use `dtSpacing*` by value, not stop number (`dtSpace400` → `dtSpacing100`)',
  },
  {
    id: 'numeric-size-js',
    pattern: /\bdtSize(\d|\*|\b)/,
    why: 'numeric `dtSize*` is deprecated; use `dtSpacing*` or `dtLayout*` by value; `dtSizeBorder*` and `dtSizeRadius*` are current',
  },
  {
    id: 'pixel-class',
    pattern: new RegExp(`(?<![\\w-])d-(${PIXEL_CLASS_PREFIXES.join('|')})\\d+\\b`),
    why: 'pixel-named classes are deprecated; use the replacement lookup names (`d-p8` → `d-p-100`), or review by hand when there is none',
  },
  {
    id: 'success-token',
    // A looser, any-order copy of the suffixes in success-to-positive's SUFFIX_ALTERNATION, so `d-bgc-success-foo` passes.
    pattern: new RegExp(
      String.raw`--dt-[a-z-]*-success(?![a-z])|\{(?:color|badge|inputs)\.[a-z.-]*success(?![a-z])|` +
        String.raw`\b(?:dtColor|dtBadge|dtInputs)[A-Za-z]*Success(?![a-z])|(?<![\w-])d-(?:fc|bgc|bc)-success` +
        String.raw`(?:-(?:subtle|strong|opaque|inverted|hover))*(?![\w-])`,
    ),
    why: '`success` color tokens (`--dt-*`, `{color.*}` and `dtColor*` names) and `d-fc-success*`, `d-bgc-success*` and `d-bc-success*` classes are deprecated; use the `positive` name (`--dt-color-surface-success` → `--dt-color-surface-positive`)',
  },
  {
    id: 'stack-flow-class',
    pattern: /(?<![\w-])d-(stack|flow)\d+\b/,
    why: 'numbered `d-stack*` and `d-flow*` classes are deprecated; use DtStack `gap` (with `direction="row"` for `d-flow`)',
  },
];

// Guidance agents read. Tracked and untracked files are searched; .gitignore still applies.
export const GUIDANCE_PATHS = [
  '.agents',
  '.claude',
  '.codex',
  'packages/dialtone-mcp-server/skills',
  'packages/dialtone-docs/src/content',
  'packages/dialtone-mcp-server/client-rules.json',
  '.coderabbit.yaml',
  'AGENTS.md',
  'CLAUDE.md',
  ':(glob)**/CLAUDE.md',
  ':(glob)**/AGENTS.md',
];

// Migration and release history contain intentional old examples. Scan authored
// pages, Vue demos, and the site's responsive configuration, leaving test fixtures out.
const DOCS_ROOT = 'apps/dialtone-documentation/docs';
const DOCS_PATHS = [
  `:(glob)${DOCS_ROOT}/**/*.md`,
  `:(glob)${DOCS_ROOT}/**/*.vue`,
  'apps/dialtone-documentation/postcss.config.mjs',
  `:(exclude)${DOCS_ROOT}/guides/migration`,
  `:(exclude)${DOCS_ROOT}/dialtone/whats-new/posts`,
  `:(exclude,glob)${DOCS_ROOT}/**/*.test.*`,
];

// Words that mark a name as one to avoid, checked in the sentence that holds the name.
// "Migration" is not one: "Migration: replace X with Y" can recommend a deprecated Y.
// A warning right after "not", "no longer", "isn't" or "aren't" (optionally then "a" or "an") is a negation,
// so it does not count. "not the deprecated X" excludes X, so it stays a warning.
const NEGATION = String.raw`\b(?:not|no longer|isn['’]t|aren['’]t)\s+(?:an?\s+)?`;
const WARNING_WORDS = new RegExp(
  String.raw`(?<!${NEGATION})(?:\bdeprecat|\blegacy\b)|\bnever use\b|\bdo(?: not|n['’]t) use\b`,
  'i',
);

// This check lists deprecated names on purpose, so it skips itself.
const SKIPPED_FILES = [/^\.agents\/evals\/deprecated-names\.mjs$/];

// git grep's extended regex has no \d or \b, so a loose prefilter runs there and the rules decide.
const PREFILTER = 'dt-space-|dt-size-|\\{size\\.|dtSpace|dtSize|d-[a-z]{1,5}[0-9]|[-.]success|Success';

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
  return line.trim() !== '' && !/^\s*([-*+] |\d+[.)] |#|\||```|~~~|<!--|[A-Z])/.test(line);
}

// A list item wraps onto the next line only when that line is indented under it, as Markdown wraps one.
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)]) /;
const indent = (line) => line.length - line.trimStart().length;
function joins(first, second) {
  if (first === undefined || second === undefined || !wrapsOn(first) || !continues(second)) return false;
  return !LIST_ITEM.test(first) || indent(second) > indent(first);
}

// The hit's line plus at most one wrapped line on each side, and where the line starts in that text.
function withWrappedLines(lines, lineIndex) {
  const line = lines[lineIndex];
  const previous = lines[lineIndex - 1];
  const next = lines[lineIndex + 1];
  const before = joins(previous, line) ? `${previous.trim()} ` : '';
  const after = joins(line, next) ? ` ${next.trim()}` : '';
  return { text: `${before}${line}${after}`, offset: before.length };
}

// True when the sentence holding column `column` of line `lineIndex` marks its name as one to avoid.
// Exported so other checks (the use-dialtone lookup test) apply the same sentence rule.
export function warnsAboutName(lines, lineIndex, column) {
  const context = withWrappedLines(lines, lineIndex);
  return WARNING_WORDS.test(sentenceAt(context.text, context.offset + column));
}

function grepGuidance(root, paths) {
  // -z separates file, line number and text with NUL, so colons in a line or path stay intact.
  const args = ['-C', root, 'grep', '--untracked', '--no-color', '--no-column', '-n', '-z', '-I', '-E', '-e', PREFILTER, '--', ...paths];
  try {
    return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  } catch (error) {
    if (error.status === 1) return ''; // git grep exits 1 when nothing matches
    throw error;
  }
}

const PREFILTER_PATTERN = new RegExp(PREFILTER);

// Inline spans stop at blank lines and fence openers. Track block code separately.
const MARKDOWN_LINE_START = String.raw`(?:^|(?<=\n))`;
const MARKDOWN_CONTAINER = String.raw`[ \t]*(?:>[ \t]*)*`;
const FENCE_OPEN = String.raw`${MARKDOWN_CONTAINER}(?:(?:[-+*]|\d+[.)])[ \t]+)?`;
const MARKDOWN_FENCE_CLOSE = /^(`{3,}|~{3,})[ \t]*$/;
const MARKDOWN_LIST_MARKER = /^(?:[-+*]|\d+[.)])[ \t]+/;
const MARKDOWN_BLOCK_BREAK = /^(?:#{1,6}(?:[ \t]|$)|(?:-[ \t]*){3,}$|(?:\*[ \t]*){3,}$|(?:_[ \t]*){3,}$)/;
const MARKDOWN_SETEXT_UNDERLINE = /^(?:=+|-+)[ \t]*$/;
const MARKDOWN_PARTS = new RegExp([
  // Match the same LF-delimited lines used by the scanner's offsets.
  String.raw`${MARKDOWN_LINE_START}${FENCE_OPEN}(?:(?<backticks>\x60{3,})[^\n\x60]*|(?<tildes>~{3,})[^\n]*)(?=\n|$)`,
  String.raw`${MARKDOWN_LINE_START}(?<indent>[ \t>]|(?:[-+*]|\d+[.)])(?=[ \t]))`,
  String.raw`(?<inline>(?<!\x60)(?<ticks>\x60+)(?!\x60)` +
    String.raw`(?:(?!\n${FENCE_OPEN}(?:\n|$|\x60{3,}|~{3,}))[\s\S])*?(?<!\x60)\k<ticks>(?!\x60))`,
  String.raw`<!--\s*@(?:class|bg)\s[\s\S]*?-->`,
  String.raw`(?<comment><!--[\s\S]*?-->)`,
  String.raw`<(?<raw>style|script)(?=[\s>])[^>]*>[\s\S]*?<\/\k<raw>\s*>`,
  String.raw`<[a-z][\w.:-]*(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>`,
].join('|'), 'gi');

function markdownColumn(prefix, column = 0) {
  for (const char of prefix) column += char === '\t' ? 4 - column % 4 : 1;
  return column;
}

function markdownLine(line = '', quoteLimit = Infinity) {
  let quotes = 0;
  while (quotes < quoteLimit) {
    const prefix = line.match(/^[ \t]*>[ \t]?/);
    if (!prefix) break;
    quotes++;
    line = line.slice(prefix[0].length);
  }
  const indent = line.match(/^[ \t]*/)[0];
  return { quotes, column: markdownColumn(indent), text: line.slice(indent.length) };
}

function listContentColumn(line) {
  const marker = line.text.match(MARKDOWN_LIST_MARKER);
  return marker ? markdownColumn(marker[0], line.column) : 0;
}

function markdownListIndent(lines, opener, opening) {
  // An indented block may be part of an earlier list item.
  let column = opening.column;
  let indent = 0;
  for (let index = opener - 1; index >= 0 && column > 0 && !indent; index--) {
    const previous = markdownLine(lines[index], opening.quotes);
    if (previous.quotes !== opening.quotes) break;
    if (!previous.text || previous.column >= column) continue;
    const candidate = listContentColumn(previous);
    if (candidate <= column) indent = candidate;
    column = previous.column;
  }
  return indent;
}

function fenceEnd(lines, opener, marker, { quotes, indent }) {
  for (let index = opener + 1; index < lines.length; index++) {
    const line = markdownLine(lines[index], quotes);
    if (line.quotes < quotes || (line.text && line.column < indent)) return index;
    const closer = line.text.match(MARKDOWN_FENCE_CLOSE);
    if (line.column <= indent + 3 && closer?.[1].startsWith(marker)) return index + 1;
  }
  return lines.length;
}

function indentedCodeEnd(lines, opener, { quotes, indent }) {
  for (let index = opener + 1; index < lines.length; index++) {
    const line = markdownLine(lines[index], quotes);
    if (line.quotes < quotes || (line.text && line.column < indent)) return index;
  }
  return lines.length;
}

function markdownBlockOpening(lines, opener) {
  const raw = lines[opener];
  const opening = markdownLine(raw);
  for (let quotes = 0; quotes < opening.quotes; quotes++) {
    const parent = markdownLine(raw, quotes);
    // A quote marker past the code indentation is part of the literal example.
    if (parent.column >= 4 && parent.column >= markdownListIndent(lines, opener, parent) + 4) return parent;
  }
  return opening;
}

function canStartIndentedCode(lines, opener, quotes, previousBlockEnd) {
  const previous = markdownLine(lines[opener - 1], quotes);
  if (opener === previousBlockEnd || previous.quotes < quotes || !previous.text) return true;
  if (MARKDOWN_BLOCK_BREAK.test(previous.text)) return true;
  if (!MARKDOWN_SETEXT_UNDERLINE.test(previous.text)) return false;
  const heading = markdownLine(lines[opener - 2], quotes);
  return heading.quotes === quotes && Boolean(heading.text);
}

function listItemCodeIndent(opening) {
  const prefix = opening.text.match(MARKDOWN_LIST_MARKER)?.[0];
  if (!prefix || MARKDOWN_BLOCK_BREAK.test(opening.text)) return null;
  // One column after the marker belongs to the list, and four more start code.
  const codeIndent = opening.column + prefix.trimEnd().length + 5;
  return markdownColumn(prefix, opening.column) >= codeIndent ? codeIndent : null;
}

function markdownBlockEnd(lines, opener, marker, previousBlockEnd) {
  const opening = markdownBlockOpening(lines, opener);
  const { quotes } = opening;
  const containerIndent = markdownListIndent(lines, opener, opening);
  if (opening.column >= containerIndent + 4) {
    // Indented code cannot interrupt a paragraph. A fence marker here is literal code.
    if (!opening.text || !canStartIndentedCode(lines, opener, quotes, previousBlockEnd)) return null;
    return indentedCodeEnd(lines, opener, { quotes, indent: containerIndent + 4 });
  }

  const codeIndent = listItemCodeIndent(opening);
  if (codeIndent !== null) return indentedCodeEnd(lines, opener, { quotes, indent: codeIndent });
  if (!marker) return null;
  return fenceEnd(lines, opener, marker, { quotes, indent: listContentColumn(opening) || containerIndent });
}

function markdownCodeRanges(lines, offsets) {
  const text = lines.join('\n');
  const parts = new RegExp(MARKDOWN_PARTS);
  const ranges = [];
  let previousBlockEnd = -1;
  for (let match; (match = parts.exec(text));) {
    const { backticks, tildes, indent, inline, comment } = match.groups;
    if (inline || comment) continue;
    const marker = backticks ?? tildes;
    let end = parts.lastIndex;
    if (marker || indent) {
      const opener = offsets.indexOf(match.index);
      const blockEnd = markdownBlockEnd(lines, opener, marker, previousBlockEnd);
      if (blockEnd === null) continue;
      previousBlockEnd = blockEnd;
      end = offsets[blockEnd];
      parts.lastIndex = end;
    }
    ranges.push([match.index, end]);
  }
  return ranges;
}

function docsWarningCheck(file, lines) {
  // Vue and PostCSS sources do not use the prose exception.
  if (!file.endsWith('.md')) return () => false;

  const offsets = [0];
  for (const line of lines) offsets.push(offsets.at(-1) + line.length + 1);
  const code = markdownCodeRanges(lines, offsets);
  return (source, lineIndex, column) => {
    const index = offsets[lineIndex] + column;
    return !code.some(([start, end]) => index >= start && index < end) &&
      warnsAboutName(source, lineIndex, column);
  };
}

// Deprecated names on one line, except where the sentence around a name warns against it.
function namesOnLine(lines, lineIndex, warns = warnsAboutName) {
  const text = lines[lineIndex];
  if (!PREFILTER_PATTERN.test(text)) return [];
  const hits = [];
  for (const rule of DEPRECATED_NAME_RULES) {
    for (const match of text.matchAll(new RegExp(rule.pattern, `${rule.pattern.flags}g`))) {
      if (warns(lines, lineIndex, match.index)) continue;
      hits.push({ rule: rule.id, why: rule.why });
    }
  }
  return hits;
}

export function findDeprecatedNames(root, paths = GUIDANCE_PATHS, warningCheckForFile = () => warnsAboutName) {
  const hits = [];
  const files = new Map(); // File context is prepared once per file with a hit.
  for (const record of grepGuidance(root, paths).split('\n').filter(Boolean)) {
    const [file, lineNumber, text] = record.split('\0');
    if (SKIPPED_FILES.some((pattern) => pattern.test(file))) continue;
    if (!files.has(file)) {
      const lines = readFileSync(join(root, file), 'utf8').split(/\r?\n/);
      files.set(file, { lines, warns: warningCheckForFile(file, lines) });
    }
    const { lines, warns } = files.get(file);
    for (const hit of namesOnLine(lines, Number(lineNumber) - 1, warns)) {
      hits.push({ file, line: Number(lineNumber), ...hit, text: text.trim() });
    }
  }
  return hits;
}

// Snippets the scanner must flag (with the rule that must fire) and must pass, so a broken rule or
// prefilter cannot report zero and still pass. Wrapped lines are separated by `\n`; the name is on the last line.
const SELF_TEST = {
  hit: [
    ['numeric-size-token', 'Use `--dt-size-400` for the gap.'],
    ['space-token', 'Use `--dt-space-400` for the gap.'],
    ['numeric-size-reference', 'Reference `{size.400}` in the theme.'],
    ['space-js', 'Import `dtSpace400`.'],
    ['numeric-size-js', 'Import `dtSize400`.'],
    ['pixel-class', 'Add `d-p8` to the card.'],
    ['pixel-class', String.raw`/\.d-pt16$/`],
    ['pixel-class', 'Add `d-tn8` to pull the badge up.'],
    ['pixel-class', 'Set `d-alln8` on the overlay.'],
    ['stack-flow-class', 'Wrap the rows in `d-stack8`.'],
    ['numeric-size-token', '`--dt-size-400` is not deprecated.'],
    ['pixel-class', '`d-p8` isn’t legacy.'],
    ['numeric-size-token', '`--dt-size-400` is not a deprecated token.'],
    ['numeric-size-token', '- Deprecated tokens\nuse `--dt-size-400` for padding'],
    ['numeric-size-token', '1) Deprecated tokens\nuse `--dt-size-400` for padding'],
    ['space-token', 'Migration: replace `--dt-space-400` with `--dt-spacing-100`.'],
    ['space-token', '## Deprecated tokens\nuse `--dt-space-400` for padding'],
    ['success-token', 'Use `--dt-color-surface-success-subtle` for the banner.'],
    ['success-token', 'Add `d-bgc-success` to the row.'],
    ['success-token', 'Add `h:d-bgc-success-subtle-opaque` on hover.'],
    ['success-token', 'Reference `{color.surface.success}` in the theme.'],
    ['success-token', 'Import `dtColorSurfaceSuccessSubtle`.'],
  ],
  pass: [
    '`--dt-size-400` is deprecated.',
    'The deprecated token\n`--dt-size-400` must not be used.',
    '- The deprecated token\n  `--dt-size-400` must not be used.',
    'Use `--dt-spacing-100`, not the deprecated `--dt-size-400`.',
    'Do not use `d-tn8`.',
    'Use DtStack, which renders `d-stack` and `d-stack--wrap`.',
    'Use `d-p-100` and `d-w100p`.',
    'Use `--dt-size-border-100` and `dtSizeBorder100`.',
    'Use `--dt-color-surface-positive` and `d-bgc-positive`; the request was successful.',
    'Style the row with `d-bgc-success-foo`, which no migration renames.',
    'Reference `{color.surface.positive}` and import `dtColorSurfacePositive`.',
  ],
};

// Failures, if any, from running the scanner on SELF_TEST.
export function selfTestDeprecatedNames() {
  const failures = [];
  // git grep's extended regex reads `\d`, `\b` or `\w` differently from JS, so the prefilter must not use them.
  if (/\\[a-z]/i.test(PREFILTER)) failures.push('deprecated-names PREFILTER uses a letter escape git grep -E does not support');
  const namesIn = (snippet) => {
    const lines = snippet.split('\n');
    return namesOnLine(lines, lines.length - 1);
  };
  for (const [rule, snippet] of SELF_TEST.hit) {
    if (!namesIn(snippet).some((hit) => hit.rule === rule)) {
      failures.push(`deprecated-names self-test: ${rule} missed ${JSON.stringify(snippet)}`);
    }
  }
  for (const rule of DEPRECATED_NAME_RULES) {
    if (!SELF_TEST.hit.some(([id]) => id === rule.id)) failures.push(`deprecated-names self-test has no hit for ${rule.id}`);
  }
  for (const snippet of SELF_TEST.pass) {
    if (namesIn(snippet).length > 0) failures.push(`deprecated-names self-test flagged ${JSON.stringify(snippet)}`);
  }
  return [...failures, ...selfTestDocsCli()];
}

function selfTestDocsCli() {
  const fixture = mkdtempSync(join(tmpdir(), 'dialtone-deprecated-names-'));
  // Keep the fixture independent of any worktree or index selected by the caller.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const write = (file, content) => {
    const path = join(fixture, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${content}\n`);
  };
  const scan = () => spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--docs', fixture], { env, encoding: 'utf8' });
  const oldExample = '<div class="d-p8"></div>';
  const legacyLabelExample = '<div class="d-p8" aria-label="Show legacy records"></div>';
  const legacySelector = '/* legacy records */ .d-p8 { color: red }';
  try {
    execFileSync('git', ['-C', fixture, 'init', '--quiet'], { env });
    write(`${DOCS_ROOT}/current.md`, 'Use `md:d-p-100`, `d-w100p`, `--dt-size-400`, and `d-stack8`.');
    write(`${DOCS_ROOT}/warning.md`, 'Do not use `d-p8` or `<div class="d-p8">` in new examples.');
    write(`${DOCS_ROOT}/examples/unclosed-quote.md`, [
      '> ```css',
      '> .d-p-100 { color: red }',
      '',
      'Avoid the deprecated `d-p8` utility.',
    ].join('\n'));
    write(`${DOCS_ROOT}/examples/unclosed-list.md`, [
      '1. Example',
      '',
      '   ```css',
      '   .d-p-100 { color: red }',
      '',
      'Avoid the deprecated `d-p8` utility.',
    ].join('\n'));
    write(`${DOCS_ROOT}/examples/indented-code.md`, [
      '    ```css',
      '    .d-p-100 { color: red }',
      '    ```',
      '',
      'Avoid the deprecated `d-p8` utility.',
    ].join('\n'));
    write(`${DOCS_ROOT}/examples/indented-prose.md`, [
      '- Outer example',
      '  - Nested example',
      '',
      '    Avoid the deprecated `d-p8` utility.',
      '',
      'The utility examples warn about legacy names',
      '    and show why `d-p8` should be avoided.',
      '',
      '<!-- This is an ordinary comment.',
      '    Avoid the deprecated `d-p8` utility.',
      '-->',
    ].join('\n'));
    write(`${DOCS_ROOT}/examples/line-separators.md`, [
      'Text\u2028```css',
      'Text\u2029~~~css',
      'Avoid the deprecated `d-p8` utility.',
    ].join('\n'));
    write(`${DOCS_ROOT}/guides/migration/current.md`, oldExample);
    write(`${DOCS_ROOT}/dialtone/whats-new/posts/original.md`, oldExample);
    write(`${DOCS_ROOT}/examples/card.test.vue`, oldExample);
    const clean = scan();
    assert.ifError(clean.error);
    assert.equal(clean.status, 0, `Expected clean fixtures to pass. ${clean.stderr}${clean.stdout}`);
    assert.equal(clean.stdout.trim(), 'No deprecated pixel classes shown as current.');

    const currentPage = `${DOCS_ROOT}/current.md`;
    const nestedExamples = `${DOCS_ROOT}/examples/nested.md`;
    const outerExample = `${DOCS_ROOT}/examples/outer.md`;
    const indentedExamples = `${DOCS_ROOT}/examples/indented-examples.md`;
    const currentDemo = `${DOCS_ROOT}/examples/card.vue`;
    const postcss = 'apps/dialtone-documentation/postcss.config.mjs';
    write(currentPage, [
      legacyLabelExample,
      '```css',
      legacySelector,
      '```',
      'The `d-p8` utility is deprecated.',
    ].join('\n'));
    write(nestedExamples, [
      'A stray ` in the paragraph before the quote.',
      '> ```css',
      `> ${legacySelector}`,
      '> ````',
      '',
      '- Outer example',
      '  - Nested example',
      '',
      '    ~~~css',
      `    ${legacySelector}`,
      '    ~~~',
      '',
      'The `d-p8` utility is deprecated.',
    ].join('\n'));
    write(outerExample, [
      '```md',
      '> ```',
      legacySelector,
      '```',
      'Avoid the deprecated `d-p8` utility.',
    ].join('\n'));
    write(indentedExamples, [
      'CSS example:',
      '',
      `    ${legacySelector}`,
      `    ${legacySelector}`,
      '',
      '    ```',
      '',
      'Avoid the deprecated `d-p8` utility.',
      '',
      '> CSS example:',
      '>',
      `>     ${legacySelector}`,
      '',
      '- CSS example:',
      '',
      `      ${legacySelector}`,
      '',
      'Setext heading',
      '===',
      `    > ${legacySelector}`,
      '',
      `-     ${legacySelector}`,
      '',
      `>     > ${legacySelector}`,
      '',
      `\t${legacySelector}`,
    ].join('\n'));
    write(currentDemo, `<template>${legacyLabelExample}</template>`);
    write(postcss, String.raw`export default [/\.d-pt16$/]; // legacy records`);
    const violations = scan();
    assert.ifError(violations.error);
    assert.equal(violations.status, 1, `Expected current docs examples to fail. ${violations.stderr}${violations.stdout}`);
    assert.equal(violations.stdout.trimEnd().split('\n').at(-1), '15 deprecated pixel classes shown as current.');
    for (const file of [currentPage, currentDemo, postcss]) {
      assert.ok(violations.stdout.includes(`${file}:1 [pixel-class]`), `Expected a pixel-class finding for ${file}.`);
    }
    assert.ok(violations.stdout.includes(`${currentPage}:3 [pixel-class]`), 'Expected the fenced selector to be flagged.');
    for (const line of [3, 10]) {
      assert.ok(violations.stdout.includes(`${nestedExamples}:${line} [pixel-class]`), 'Expected the nested selector to be flagged.');
    }
    assert.ok(violations.stdout.includes(`${outerExample}:3 [pixel-class]`), 'Expected the outer fence to stay open.');
    for (const line of [3, 4, 12, 16, 20, 22, 24, 26]) {
      assert.ok(violations.stdout.includes(`${indentedExamples}:${line} [pixel-class]`), 'Expected the indented selector to be flagged.');
    }
    return [];
  } catch (error) {
    return [`deprecated-names --docs self-test: ${error.message}`];
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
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
  const docs = process.argv[2] === '--docs';
  const start = resolve(process.argv[docs ? 3 : 2] ?? resolve(dirname(fileURLToPath(import.meta.url)), '../..'));
  const root = execFileSync('git', ['-C', start, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  // Keep the docs gate scoped to the pixel utility migration. Other naming families stay in the guidance check.
  const hits = docs
    ? findDeprecatedNames(root, DOCS_PATHS, docsWarningCheck).filter(({ rule }) => rule === 'pixel-class')
    : findDeprecatedNames(root);
  const subject = docs ? 'deprecated pixel classes' : 'deprecated names';
  for (const hit of hits) console.log(`${hit.file}:${hit.line} [${hit.rule}] ${hit.why}\n    ${hit.text.slice(0, 160)}`);
  console.log(`${hits.length || 'No'} ${subject} shown as current.`);
  process.exitCode = hits.length ? 1 : 0;
}
