#!/usr/bin/env node
// Finds deprecated Dialtone names shown as current in agent guidance.
// Agents copy examples, so a skill or rule that shows `--dt-size-400` teaches it.
// Agent guidance can mention a deprecated name when the same sentence warns against it.
// Run directly to list hits (exit 1 when there are any), or import findDeprecatedNames (the contract eval does).
// Pass --docs to check pixel utilities and selectors without a prose exemption.
// Docs mode skips migration guides, What's New posts, and test fixtures.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import migrationMetadata from '../../packages/dialtone-css/postcss/migration-metadata.cjs';

// Class families whose pixel-suffixed names are deprecated, as in `d-p8`, `d-tn8` or `d-btr4`, and the radius
// pairs whose `-pill` and `-circle` names are too. Both come from the lists `utilityMetadata` matches.
// Token-stop names put a hyphen before the stop (`d-p-100`), and percentage names end in `p` (`d-w100p`).
const { numbered: PIXEL_CLASS_PREFIXES, radiusPair: RADIUS_PAIR_FAMILIES } = migrationMetadata.deprecatedClassFamilies;

const PIXEL_CLASS_RULE = {
  id: 'pixel-class',
  pattern: new RegExp(
    String.raw`(?<![\w-])d-(?:(?:${PIXEL_CLASS_PREFIXES.join('|')})\d+\b|` +
      String.raw`(?:${RADIUS_PAIR_FAMILIES.join('|')})-(?:pill|circle)(?![\w-]))`,
  ),
  why: 'pixel-named classes and radius pair `-pill` and `-circle` names are deprecated; use the replacement lookup names (`d-p8` → `d-p-100`), or review by hand when there is none',
};

// Match simple responsive patterns as text, including double-escaped constructor strings.
// Require a numeric class ending for the deprecated pixel forms.
const pixelFamily = `(?:${PIXEL_CLASS_PREFIXES.join('|')})`;
const singleLetterFamilies = PIXEL_CLASS_PREFIXES.filter((family) => family.length === 1).join('');
const groupWithAlternative = (alternative) =>
  String.raw`\((?:\?:)?(?:[a-z0-9-]+\|)*${alternative}(?:\|[a-z0-9-]+)*\)`;
const familySuffix = String.raw`(?:\[[a-z]+\]|\((?:\?:)?[a-z]+(?:\|[a-z]+)*\))\??`;
const selectorFamily = String.raw`(?:${pixelFamily}(?:${familySuffix})?|${groupWithAlternative(pixelFamily)}|` +
  String.raw`\[[a-z]*[${singleLetterFamilies}][a-z]*\])`;
const digitMatcher = String.raw`(?:\\{1,2}d|\[[0-9-]+\])`;
const digitQuantifier = String.raw`(?:[?+*]|\{\d+(?:,\d*)?\})?`;
const numericPattern = String.raw`\d*(?:${digitMatcher}${digitQuantifier}\d*)+`;
const groupedNumericPattern = String.raw`\((?:\?:)?${numericPattern}\)${digitQuantifier}`;
const selectorValue = `(?:${numericPattern}|${groupedNumericPattern}|${groupWithAlternative(String.raw`\d+`)})`;
const groupedUtility = groupWithAlternative(String.raw`${pixelFamily}\d+`);
const PIXEL_SELECTOR_RULE = {
  id: 'pixel-selector',
  pattern: new RegExp(
    String.raw`\\{1,2}\.d-(?:${selectorFamily}${selectorValue}|${groupedUtility})(?=$|[\s/$"'\x60,)|:])`,
  ),
  why: 'deprecated pixel utility selector. Use a token-stop selector with a hyphen before the stop, such as `d-p-[0-9]+`.',
};

// The deprecated families, in one place so other checks can import the same list. The patterns are not
// global, so an importer's `.test()` leaves no `lastIndex` behind; the scanner makes its own global copy.
export const DEPRECATED_NAME_RULES = [
  {
    id: 'space-token',
    pattern: /--dt-space-|\{space\.\d/,
    why: '`--dt-space-*` and `{space.<n>}` are deprecated; replace them by value, not stop number (`--dt-space-400` is 8px → `--dt-spacing-100`)',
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
  PIXEL_CLASS_RULE,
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
const DOCS_POSTCSS_CONFIG = 'apps/dialtone-documentation/postcss.config.mjs';
const DOCS_PATHS = [
  `:(glob)${DOCS_ROOT}/**/*.md`,
  `:(glob)${DOCS_ROOT}/**/*.vue`,
  DOCS_POSTCSS_CONFIG,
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
const PREFILTER = 'dt-space-|dt-size-|\\{(size|space)\\.|dtSpace|dtSize|d-[a-z]+([0-9]|-pill|-circle)|[-.]success|Success';
const GUIDANCE_SCAN = { rules: DEPRECATED_NAME_RULES, prefilter: PREFILTER, warns: warnsAboutName };
// Both literal utility names and selector patterns contain "d-".
const DOCS_SCAN = { rules: [PIXEL_CLASS_RULE, PIXEL_SELECTOR_RULE], prefilter: 'd-', warns: () => false };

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

function grepCandidates(root, paths, prefilter) {
  // -z separates file, line number and text with NUL, so colons in a line or path stay intact.
  const args = ['-C', root, 'grep', '--untracked', '--no-color', '--no-column', '-n', '-z', '-I', '-E', '-e', prefilter, '--', ...paths];
  try {
    return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  } catch (error) {
    if (error.status === 1) return ''; // git grep exits 1 when nothing matches
    throw error;
  }
}

function missingDocsInput(root) {
  const args = ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...DOCS_PATHS];
  const files = execFileSync('git', args, { encoding: 'utf8' }).split('\0');
  const isFile = (file) => lstatSync(join(root, file), { throwIfNoEntry: false })?.isFile();
  if (!files.some((file) => file.startsWith(`${DOCS_ROOT}/`) && isFile(file))) {
    return `No documentation files matched under ${DOCS_ROOT}. Check the docs scan paths.`;
  }
  if (!files.includes(DOCS_POSTCSS_CONFIG) || !isFile(DOCS_POSTCSS_CONFIG)) {
    return `No responsive configuration found at ${DOCS_POSTCSS_CONFIG}. Check the docs scan paths.`;
  }
  return null;
}

// Deprecated names on one line, except where the sentence around a name warns against it.
function namesOnLine(lines, lineIndex, rules = DEPRECATED_NAME_RULES, warns = warnsAboutName) {
  const text = lines[lineIndex];
  const hits = [];
  for (const rule of rules) {
    for (const match of text.matchAll(new RegExp(rule.pattern, `${rule.pattern.flags}g`))) {
      if (warns(lines, lineIndex, match.index)) continue;
      hits.push({ rule: rule.id, why: rule.why });
    }
  }
  return hits;
}

export function findDeprecatedNames(root, paths = GUIDANCE_PATHS, { rules, prefilter, warns } = GUIDANCE_SCAN) {
  const hits = [];
  const files = new Map(); // File context is prepared once per file with a hit.
  for (const record of grepCandidates(root, paths, prefilter).split('\n').filter(Boolean)) {
    const [file, lineNumber, text] = record.split('\0');
    if (SKIPPED_FILES.some((pattern) => pattern.test(file))) continue;
    if (!files.has(file)) files.set(file, readFileSync(join(root, file), 'utf8').split(/\r?\n/));
    for (const hit of namesOnLine(files.get(file), Number(lineNumber) - 1, rules, warns)) {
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
    ['pixel-class', 'Round the top corners with `d-btr-pill`.'],
    ['space-token', 'Reference `{space.400}` in the theme.'],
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
    'Use `d-p-100`, `d-w100p` and `d-bar-pill`.',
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
  const prefilter = new RegExp(PREFILTER);
  const namesIn = (snippet) => {
    const lines = snippet.split('\n');
    return prefilter.test(lines.at(-1)) ? namesOnLine(lines, lines.length - 1) : [];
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
  const currentPage = `${DOCS_ROOT}/current.md`;
  const currentDemo = `${DOCS_ROOT}/examples/card.vue`;
  const postcss = DOCS_POSTCSS_CONFIG;
  try {
    execFileSync('git', ['-C', fixture, 'init', '--quiet'], { env });
    const assertMissingInput = (message) => {
      const missing = scan();
      assert.ifError(missing.error);
      assert.equal(missing.status, 1, `Expected missing docs to fail. ${missing.stderr}${missing.stdout}`);
      assert.ok(missing.stderr.includes(message), missing.stderr);
    };
    const missingDocs = `No documentation files matched under ${DOCS_ROOT}.`;
    assertMissingInput(missingDocs);
    write(postcss, [
      String.raw`/\.d-w50p$/`,
      String.raw`/\.d-w[0-9]+p$/`,
      String.raw`/\.d-w(50p|100p)$/`,
      String.raw`/\.d-w\d{2}p$/`,
      String.raw`/\.d-w[0-9]{2,3}p$/`,
      String.raw`/\.d-w\d\dp$/`,
      String.raw`/\.d-w(25|50)p$/`,
      String.raw`/\.d-w(\d+)p$/`,
      String.raw`/\.d-w(?:\d+)p$/`,
      String.raw`new RegExp('\\.d-w\\d{2}p$')`,
      String.raw`/\.d-p-[0-9]+$/`,
      String.raw`/\.d-p-(\d+)$/`,
      String.raw`/\.d-m(?:bs|be|is|ie)?-[0-9]+$/`,
    ].join(',\n'));
    assertMissingInput(missingDocs);

    write(currentPage, 'Use `md:d-p-100`, `d-w100p`, `--dt-size-400`, and `d-stack8`.');
    write(`${DOCS_ROOT}/guides/migration/current.md`, oldExample);
    write(`${DOCS_ROOT}/dialtone/whats-new/posts/original.md`, oldExample);
    write(`${DOCS_ROOT}/examples/card.test.vue`, oldExample);
    const clean = scan();
    assert.ifError(clean.error);
    assert.equal(clean.status, 0, `Expected clean fixtures to pass. ${clean.stderr}${clean.stdout}`);
    assert.equal(clean.stdout.trim(), 'No deprecated pixel utilities found in docs.');
    execFileSync('git', ['-C', fixture, 'add', '--', postcss], { env });
    rmSync(join(fixture, postcss));
    assertMissingInput(`No responsive configuration found at ${postcss}.`);

    const legacySelector = '/* legacy records */ .d-p8 { color: red }';
    write(currentPage, [
      '- > ```css',
      `  > ${legacySelector}`,
      '  > ```',
      '',
      '- # CSS example',
      `      ${legacySelector}`,
      '',
      '    // legacy example',
      '`d-p8` sets padding.',
      '',
      'The `d-p8` utility is deprecated.',
      '',
      '```js',
      String.raw`/\.d-p[0-9]+$/`,
      '```',
      '',
      `    ${legacySelector}`,
    ].join('\n'));
    write(currentDemo, '<template><div class="d-p8" aria-label="Show legacy records"></div></template>');
    write(postcss, [
      'export default [',
      String.raw`  /\.d-w(96|128|216|50p)$/,`,
      String.raw`  /\.d-m[trblxy]?\d+$/,`,
      String.raw`  /\.d-(?:p|m)\d+$/,`,
      String.raw`  /\.d-[pm]\d+$/,`,
      String.raw`  /\.d-m(?:t|b)?\d+$/,`,
      String.raw`  /\.d-p[1-9]\d*$/,`,
      String.raw`  /\.d-(p8|p16)$/,`,
      String.raw`  /\.d-w(auto|96)$/,`,
      String.raw`  new RegExp('\\.d-p\\d+'),`,
      String.raw`  /\.d-p\d{1,3}$/,`,
      String.raw`  /\.d-p(\d+)$/,`,
      String.raw`  /\.d-p(?:\d+)$/,`,
      String.raw`  new RegExp('\\.d-p(?:\\d+)'),`,
      String.raw`  /\.d-p([0-9]){1,3}$/,`,
      String.raw`  /\.d-pt16$/,`,
      '];',
    ].join('\n'));

    const violations = scan();
    assert.ifError(violations.error);
    assert.equal(violations.status, 1, `Expected deprecated docs utilities to fail. ${violations.stderr}${violations.stdout}`);
    const hits = violations.stdout.match(/^[^\n]+ \[pixel-(?:class|selector)\]/gm);
    assert.deepEqual(hits, [
      ...[2, 6, 9, 11].map((line) => `${currentPage}:${line} [pixel-class]`),
      `${currentPage}:14 [pixel-selector]`,
      `${currentPage}:17 [pixel-class]`,
      `${currentDemo}:1 [pixel-class]`,
      ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((line) => `${postcss}:${line} [pixel-selector]`),
      `${postcss}:16 [pixel-class]`,
    ]);
    assert.ok(violations.stdout.includes(PIXEL_SELECTOR_RULE.why));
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
  const missingInput = docs ? missingDocsInput(root) : null;
  if (missingInput) {
    console.error(missingInput);
    process.exitCode = 1;
  } else {
    const hits = docs ? findDeprecatedNames(root, DOCS_PATHS, DOCS_SCAN) : findDeprecatedNames(root);
    const subject = docs ? 'deprecated pixel utilities found in docs' : 'deprecated names shown as current';
    for (const hit of hits) console.log(`${hit.file}:${hit.line} [${hit.rule}] ${hit.why}\n    ${hit.text.slice(0, 160)}`);
    console.log(`${hits.length || 'No'} ${subject}.`);
    process.exitCode = hits.length ? 1 : 0;
  }
}
