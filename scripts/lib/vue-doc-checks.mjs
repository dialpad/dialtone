/**
 * Checks on the Vue component docs data that vue-docgen-api produces.
 *
 * vue-docgen-api accepts any `@word` as a tag and rejects nothing, so a misspelled or
 * made-up tag either disappears or is read as a different one. `@deprecated-values x`
 * becomes `@deprecated` with the text `-values x`, which marks the whole prop deprecated.
 *
 * - Build checks (`findBuildProblems`) are deterministic and fail `dialtone-vue:build`
 *   before `component-documentation.json` is written.
 * - Data checks (`findNearMissTags`, `findValueOnlyDeprecations`) are heuristics. They run as a CI test over the
 *   built JSON, so a false positive can't block a local build, a deploy or a release.
 */
import fs from 'node:fs';
import path from 'node:path';

const REBUILD_COMMAND = 'pnpm nx run dialtone-vue:build';

/**
 * Tag titles that are allowed anywhere in component docs. A title outside this set
 * fails only when it's a near-miss of a tag docgen gives meaning to (see `isNearMiss`).
 *
 * The union of:
 * - titles found in a fresh build when this check was added;
 * - tags vue-docgen-api handles itself;
 * - standard JSDoc/TSDoc block tags, so authors can use them without editing this list.
 */
const KNOWN_TAGS = new Set([
  // Found in the built docs data.
  'see', 'deprecated', 'type', 'param', 'property', 'default', 'example', 'access', 'model',
  'values', 'typedef',
  // Handled by vue-docgen-api.
  'arg', 'argument', 'returns', 'return', 'throws', 'prop', 'binding', 'slot', 'ignore',
  'event', 'fires', 'displayName', 'expose', 'exposes', 'public', 'private',
  // Used in the repo's JSDoc outside the docs data.
  'required', 'listens',
  // A deprecated prop value (vue-deprecated-values.mjs).
  'deprecatedValue',
  // Standard JSDoc/TSDoc block tags.
  'since', 'version', 'author', 'internal', 'todo', 'remarks', 'link', 'template',
  'override', 'readonly',
]);

// Tags whose misspelling silently changes the docs data.
const MEANINGFUL_TAGS = [
  'values', 'deprecated', 'default', 'model', 'property', 'binding', 'slot', 'event',
  'ignore', 'displayName', 'example',
];

const HYPHENATED_TAG = /^@[A-Za-z]\w*-[\w-]*/;
const SLOT_HYPHENATED_TAG = /@slot\s+(@[A-Za-z]\w*-[\w-]*)/;
const SLOT_DEPRECATED_VALUE = /@slot\s+@deprecatedValue\b/;
const COMMENT_BLOCKS = /\/\*\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g;
const COMMENT_LINE_PREFIX = /^\s*(?:\/\*\*|<!--)?\s*\*?\s*/;

/**
 * @param {string} file - Absolute path.
 * @returns {string} The file's text.
 */
export function readText (file) {
  return fs.readFileSync(file, 'utf8');
}

/**
 * @param {string} file - Absolute path.
 * @param {string} repoRoot - Absolute repo root.
 * @returns {string} The path as a contributor would type it.
 */
export function repoRelative (file, repoRoot) {
  return path.relative(repoRoot, file).split(path.sep).join('/');
}

/**
 * The component's own file. docgen lists mixins and `extends` sources before it in `sourceFiles`.
 *
 * @param {object} doc - One component's docs.
 * @param {string} repoRoot - Absolute repo root.
 * @returns {string} Repo-relative path.
 */
// Same path rule as sourceFile in packages/combinator/src/control_drift.js.
export function componentPath (doc, repoRoot) {
  const sourcePath = doc.identity?.source?.path;
  if (sourcePath) return `packages/dialtone-vue/${sourcePath}`;
  return doc.sourceFiles?.length ? repoRelative(doc.sourceFiles.at(-1), repoRoot) : '';
}

function lineAt (source, index) {
  return source.slice(0, index).split('\n').length;
}

/**
 * Source checks over JSDoc blocks and the HTML comments docgen reads (slot docs):
 * - 1a: a hyphenated tag at the start of a comment line, or right after `@slot` in an
 *   HTML comment. vue-docgen-api reads only the part before the hyphen.
 * - 1d: `@deprecatedValue` in a slot comment, which leaves no tag to check. It works on props only.
 *
 * @param {string} source - File contents.
 * @param {string} file - Repo-relative path, for the finding.
 * @returns {object[]} Findings.
 */
function findSourceTagProblems (source, file) {
  const findings = [];
  for (const block of source.matchAll(COMMENT_BLOCKS)) {
    const startLine = lineAt(source, block.index);
    const html = block[0].startsWith('<!--');
    // docgen reads an HTML comment only as a slot's doc: one with an @slot line, or one in the run of
    // comments directly before a <slot>. Others, such as commented-out markup with @kebab-listeners,
    // are skipped.
    const slotDoc = /(?:^<!--|\n)\s*@slot\b/.test(block[0]);
    const beforeSlot = /^(?:\s*<!--(?:(?!-->)[\s\S])*-->)*\s*<slot\b/.test(source.slice(block.index + block[0].length));
    if (html && !slotDoc && !beforeSlot) continue;
    block[0].split('\n').forEach((line, offset) => {
      const text = line.replace(COMMENT_LINE_PREFIX, '');
      const tag = HYPHENATED_TAG.exec(text)?.[0] ?? (html ? SLOT_HYPHENATED_TAG.exec(text)?.[1] : undefined);
      if (tag) findings.push({ rule: 'hyphenated-tag', file, line: startLine + offset, tag });
      if (html && (SLOT_DEPRECATED_VALUE.test(text) || /^@deprecatedValue\b/.test(text))) {
        findings.push({ rule: 'not-on-a-prop', file, line: startLine + offset, detail: '@deprecatedValue works on props only' });
      }
    });
  }
  return findings;
}

/**
 * Runs the build-blocking checks over every source file docgen consumed.
 *
 * @param {object[]} docs - Parsed component docs.
 * @param {object} options
 * @param {string} options.repoRoot - Absolute repo root.
 * @param {Function} [options.readFile] - Reads a file's text.
 * @returns {object[]} Findings.
 */
export function findBuildProblems (docs, { repoRoot, readFile = readText }) {
  const files = [...new Set(docs.flatMap(doc => doc.sourceFiles ?? []))].sort();
  return files.flatMap(file => findSourceTagProblems(readFile(file), repoRelative(file, repoRoot)));
}

/**
 * @param {object} finding - A build finding from the source scan or `applyDeprecatedValues`.
 * @returns {string} One line for the build log.
 */
function formatBuildFinding (finding) {
  const rerun = `Rerun: ${REBUILD_COMMAND}`;
  if (finding.rule === 'hyphenated-tag') {
    return `[vue-docs] hyphenated-tag ${finding.file}:${finding.line} ${finding.tag}: ` +
      `vue-docgen-api reads only "${finding.tag.split('-')[0]}" and keeps the rest as text. ` +
      'Use a camelCase tag, or reword the line; if this line is example code, don\'t start it with "@". ' + rerun;
  }
  const where = finding.component ? `${finding.component} ${finding.member} (${finding.file})` : `${finding.file}:${finding.line}`;
  return `[vue-docs] ${finding.rule} ${where}: ${finding.detail}. ${rerun}`;
}

/**
 * Writes the docs data only when the build checks pass. With findings, the existing
 * file is removed so watchers and other readers fail loudly instead of reading data
 * that no longer matches the bundle.
 *
 * @param {object[]} docs - Parsed component docs.
 * @param {object[]} findings - Build findings.
 * @param {object} io
 * @param {Function} io.write - Writes the docs data.
 * @param {Function} io.remove - Removes any existing docs data.
 * @param {Function} io.report - Prints one line.
 * @returns {number} The process exit code.
 */
export function publishDocumentation (docs, findings, { write, remove, report }) {
  if (findings.length) {
    remove();
    findings.forEach(finding => report(formatBuildFinding(finding)));
    return 1;
  }
  write(docs);
  return 0;
}

// Optimal string alignment distance (Damerau–Levenshtein with adjacent swaps).
function editDistance (a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/**
 * @param {string} title - A tag title.
 * @returns {string|undefined} The meaningful tag it looks like a misspelling of.
 */
function nearMissOf (title) {
  if (KNOWN_TAGS.has(title)) return undefined;
  const lower = title.toLowerCase();
  return MEANINGFUL_TAGS.find(tag => {
    const known = tag.toLowerCase();
    return editDistance(lower, known) <= 2 || (lower.length >= 5 && lower.slice(0, 5) === known.slice(0, 5));
  });
}

// Prop and member tags are objects keyed by bucket (the key can differ from the entry
// title: `params` holds `param` entries); event and method tags can be arrays.
function tagTitles (tags) {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map(tag => tag?.title).filter(Boolean);
  return Object.entries(tags).flatMap(([bucket, entries]) =>
    (Array.isArray(entries) ? entries : [entries]).map(entry => entry?.title ?? bucket));
}

// Member groups in docgen output, with the singular kind messages use.
export const MEMBER_GROUPS = [
  ['props', 'prop'], ['events', 'event'], ['slots', 'slot'], ['methods', 'method'], ['expose', 'expose'],
];

function* documentedTags (doc) {
  for (const title of tagTitles(doc.tags)) yield { kind: 'component', name: doc.displayName, title };
  for (const [group, kind] of MEMBER_GROUPS) {
    for (const member of doc[group] ?? []) {
      for (const title of tagTitles(member.tags)) yield { kind, name: member.name, title };
    }
  }
}

// One HTML comment (it can't run past its own `-->`) directly before a `<slot>`.
const SLOT_COMMENT = /<!--\s*@(\w+)(?:(?!-->)[\s\S])*-->\s*<slot\b/g;

function nearMissSlotComments (source) {
  return [...source.matchAll(SLOT_COMMENT)]
    .map(match => ({ title: match[1], tag: nearMissOf(match[1]), line: lineAt(source, match.index) }))
    .filter(comment => comment.tag);
}

function nearMissMessage (title, tag) {
  if (tag === 'deprecated') {
    return `"@${title}" isn't a tag vue-docgen-api knows, so it's ignored. ` +
      'For a deprecated member use "@deprecated <note>"; for a deprecated value, use ' +
      '"@deprecatedValue <value> [use <replacement>] [; <note>]".';
  }
  return `"@${title}" isn't a tag vue-docgen-api knows, so it's ignored. Did you mean "@${tag}"?`;
}

/**
 * Check 1c: a tag title that looks like a misspelling of a meaningful tag.
 *
 * @param {object} doc - One component's built docs.
 * @param {object} options
 * @param {string} options.repoRoot - Absolute repo root.
 * @param {Function} [options.readFile] - Reads a file's text.
 * @returns {string[]} Messages.
 */
export function findNearMissTags (doc, { repoRoot, readFile = readText }) {
  const componentFile = componentPath(doc, repoRoot);
  const messages = [];
  for (const { kind, name, title } of documentedTags(doc)) {
    const tag = nearMissOf(title);
    if (tag) {
      messages.push(`[vue-docs] near-miss-tag ${doc.displayName} ${kind} "${name}" (${componentFile}): ${nearMissMessage(title, tag)}`);
    }
  }
  for (const file of (doc.sourceFiles ?? []).filter(file => file.endsWith('.vue'))) {
    for (const { title, tag, line } of nearMissSlotComments(readFile(file))) {
      const where = `${repoRelative(file, repoRoot)}:${line}`;
      messages.push(`[vue-docs] near-miss-tag ${doc.displayName} slot comment (${where}): ${nearMissMessage(title, tag)}`);
    }
  }
  return messages;
}

/**
 * Notes on `@deprecated` that are known to be fine although they read as value-only.
 * Keyed `<DtComponent>.<prop>` → note → reason.
 */
const VALUE_ONLY_DEPRECATION_EXCEPTIONS = {};

const NON_VALUE_SUBJECTS = new Set(['this', 'it', 'prop', 'property', 'component', 'attribute', 'slot', 'event']);
const VALUE_TOKEN = '`?[\\w.-]+`?';
const VALUE_ONLY_NOTE = new RegExp(
  `^(?:the\\s+)?(${VALUE_TOKEN}(?:\\s*(?:,\\s*(?:(?:and|or)\\s+)?|\\s+(?:and|or)\\s+)${VALUE_TOKEN})*)` +
  '\\s+(?:(?:values?|sizes?|options?)\\s+)?(?:is|are)\\s+deprecated\\b',
  'i',
);

function kebab (name) {
  return name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
}

/**
 * Whether a `@deprecated` note deprecates values rather than the prop.
 *
 * @param {string} note - The note text.
 * @param {string} propName - The prop it's on.
 * @returns {string[]} The deprecated values it names, or an empty array.
 */
function valueOnlyDeprecation (note, propName) {
  if (typeof note !== 'string') return [];
  const firstClause = note.replace(/\s*\(aka [^)]*\)/gi, '').trim().split(/[.;:]\s/)[0];
  const match = VALUE_ONLY_NOTE.exec(firstClause);
  if (!match) return [];
  const tokens = match[1].split(/\s*,\s*|\s+(?:and|or)\s+/i)
    .map(token => token.replace(/^(?:and|or)\s+/i, '').replace(/`/g, '').trim())
    .filter(Boolean);
  const ownNames = new Set([propName.toLowerCase(), kebab(propName)]);
  if (tokens.some(token => NON_VALUE_SUBJECTS.has(token.toLowerCase()) || ownNames.has(token.toLowerCase()))) return [];
  return tokens.filter(token => !['true', 'false'].includes(token.toLowerCase()));
}

/**
 * Check 2: a prop's `@deprecated` note that deprecates values, not the prop.
 *
 * @param {object} doc - One component's built docs.
 * @param {object} options
 * @param {string} options.repoRoot - Absolute repo root.
 * @returns {string[]} Messages.
 */
export function findValueOnlyDeprecations (doc, { repoRoot }) {
  const componentFile = componentPath(doc, repoRoot);
  return (doc.props ?? []).flatMap(prop => (prop.tags?.deprecated ?? []).flatMap(({ description: note }) => {
    const values = valueOnlyDeprecation(note, prop.name);
    if (!values.length || VALUE_ONLY_DEPRECATION_EXCEPTIONS[`${doc.displayName}.${prop.name}`]?.[note]) return [];
    return [`[vue-docs] value-only-deprecation ${doc.displayName} prop "${prop.name}" (${componentFile}): ` +
      `the @deprecated note reads as deprecating the value${values.length > 1 ? 's' : ''} ` +
      `${values.map(value => `"${value}"`).join(', ')}, but @deprecated marks the whole prop. ` +
      'If only values are deprecated, replace @deprecated with one "@deprecatedValue <value> [use <replacement>] ' +
      '[; <note>]" per value. ' +
      'If the whole prop is deprecated, reword the note to name its replacement.'];
  }));
}
