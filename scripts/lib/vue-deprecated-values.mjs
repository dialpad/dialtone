/**
 * Value-level deprecations: a prop that still accepts a value, but no longer recommends it.
 *
 * Authors write one tag per deprecated value on the prop's JSDoc:
 *
 *   @deprecatedValue <value> [use <replacement>] [; <note>]
 *
 * The value stays in `@values`, because the prop still accepts it. `use` names another
 * `@values` entry; without one, the value has no replacement value (a gap) and needs a note.
 *
 * vue-docgen-api keeps the tag as `tags.deprecatedValue`. This module adds the derived
 * `prop.deprecatedValues` to the docs data, and check 1d fails `dialtone-vue:build` on a
 * malformed tag, so a bad entry never reaches lookup.
 *
 * Entry fields follow the token deprecation records: `replacement` (null for a gap) and
 * `note`. `automated`, `valueChange` and `migration` are reserved and not emitted yet.
 */
import { componentPath, MEMBER_GROUPS, readText, repoRelative } from './vue-doc-checks.mjs';

const DEPRECATED_VALUE_TAG = 'deprecatedValue';
const GRAMMAR = '@deprecatedValue <value> [use <replacement>] [; <note>]';
const HEAD = /^(\S+)(?:\s+use\s+(\S+))?$/;

const unquote = value => String(value).trim().replace(/^(['"])(.*)\1$/, '$2');

// `@values` is in `prop.values`, except on `defineProps<T>()`, where docgen leaves it in the tag.
function documentedValues (prop) {
  if (Array.isArray(prop.values)) return prop.values.map(unquote);
  const tag = prop.tags?.values?.[0]?.description;
  return typeof tag === 'string' ? tag.split(',').map(unquote).filter(Boolean) : [];
}

/**
 * Parses one tag's text.
 *
 * @param {*} text - The tag description docgen recorded (`true` for a bare tag).
 * @returns {{ entry?: object, problem?: string }}
 */
function parseDeprecatedValue (text) {
  if (typeof text !== 'string' || !text.trim()) return { problem: `the tag doesn't parse; write ${GRAMMAR}` };
  const separator = text.indexOf(';');
  const head = (separator < 0 ? text : text.slice(0, separator)).trim();
  const note = separator < 0 ? '' : text.slice(separator + 1).replace(/\s+/g, ' ').trim();
  const match = HEAD.exec(head);
  if (!match) return { problem: `"${head}" doesn't parse; put ";" before a note, as in ${GRAMMAR}` };
  const entry = { value: unquote(match[1]), replacement: match[2] ? unquote(match[2]) : null };
  if (note) entry.note = note;
  return { entry };
}

function entriesFor (prop) {
  const values = documentedValues(prop);
  const parsed = prop.tags[DEPRECATED_VALUE_TAG].map(tag => parseDeprecatedValue(tag.description));
  const entries = parsed.filter(result => result.entry).map(result => result.entry);
  const deprecated = new Set(entries.map(entry => entry.value));
  const seen = new Set();
  const problems = parsed.filter(result => result.problem).map(result => ['unparseable', result.problem]);
  for (const { value, replacement, note } of entries) {
    if (!values.includes(value)) problems.push(['value-not-in-values', `"${value}" isn't in @values; keep a deprecated value in @values while the prop accepts it`]);
    if (seen.has(value)) problems.push(['duplicate-value', `"${value}" is tagged twice`]);
    seen.add(value);
    if (replacement === null && !note) problems.push(['gap-without-note', `"${value}" has no replacement value, so it needs a note after ";"`]);
    if (replacement !== null && !values.includes(replacement)) problems.push(['replacement-not-in-values', `the replacement "${replacement}" isn't in @values`]);
    if (replacement !== null && deprecated.has(replacement)) problems.push(['replacement-deprecated', `the replacement "${replacement}" is deprecated too`]);
  }
  return { entries, problems };
}

const PROPS_OPENER = /(?:\bprops|(['"])props\1)\s*:\s*([{[])|\bdefineProps\s*(?:<\s*|\(\s*)(\{)/g;
const TOP_LEVEL_KEY = /(?:^|[{,\s])['"]?([A-Za-z_$][\w$-]*)['"]?\??\s*:/g;

// The script code of a file: the <script> blocks of an SFC, or the whole file. Comments become spaces
// so braces in JSDoc (`{String}`) can't unbalance the scan. String literals keep their quotes and text,
// so quoted keys still read, but their brackets become spaces and a `//` in one (a URL) isn't a comment.
function scriptCode (source) {
  const blocks = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  const code = blocks.length ? blocks.join('\n') : source;
  let out = '';
  for (let index = 0; index < code.length;) {
    const char = code[index];
    const pair = code.slice(index, index + 2);
    let end = index + 1;
    if (char === '\'' || char === '"' || char === '`') {
      while (end < code.length && code[end] !== char) end += code[end] === '\\' ? 2 : 1;
      end += 1;
      out += code.slice(index, end).replace(/[{}[\]()]/g, ' ');
    } else if (pair === '/*' || pair === '//') {
      const close = pair === '/*' ? code.indexOf('*/', index + 2) : code.indexOf('\n', index);
      end = close < 0 ? code.length : close + (pair === '/*' ? 2 : 0);
      out += code.slice(index, end).replace(/[^\n]/g, ' ');
    } else {
      out += char;
    }
    index = end;
  }
  return out;
}

function braceDepth (code, index) {
  let depth = 0;
  for (const char of code.slice(0, index)) {
    if (char === '{') depth++;
    else if (char === '}') depth--;
  }
  return depth;
}

/**
 * The prop names a file declares: the top-level keys of each `props: { … }` object or
 * `defineProps({ … })` / `defineProps<{ … }>()` literal, and the names in `props: [ … ]`.
 *
 * @param {string} source - File contents.
 * @returns {Set<string>}
 */
function declaredPropNames (source) {
  const code = scriptCode(source);
  const names = new Set();
  for (const match of code.matchAll(PROPS_OPENER)) {
    // `props:` counts only as a key of a component or mixin options object, not inside a method.
    if (match[2] && braceDepth(code, match.index) !== 1) continue;
    const open = match.index + match[0].length - 1;
    const close = code[open] === '[' ? ']' : '}';
    let depth = 0;
    let end = open;
    for (; end < code.length; end++) {
      if (code[end] === code[open]) depth++;
      else if (code[end] === close && --depth === 0) break;
    }
    const body = code.slice(open + 1, end);
    if (close === ']') {
      for (const [, name] of body.matchAll(/['"]([^'"]+)['"]/g)) names.add(name);
      continue;
    }
    // Blank out nested objects so only keys at the top level of this props block remain.
    let nested = 0;
    const topLevel = [...body].map(char => {
      if (char === '{' || char === '(' || char === '[') nested++;
      const kept = nested === 0 ? char : ' ';
      if (char === '}' || char === ')' || char === ']') nested--;
      return kept;
    }).join('');
    for (const [, name] of topLevel.matchAll(TOP_LEVEL_KEY)) {
      names.add(name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()));
    }
  }
  return names;
}

/**
 * Adds `deprecatedValues` to each tagged prop and runs check 1d.
 *
 * docgen can carry a mixin's or parent's tags into a component that redeclares the prop, and it
 * can't parse a mixin file on its own to tell which declaration wins. So a tagged prop declared
 * in more than one consumed file fails, and the message asks for the tag on the winning declaration.
 *
 * @param {object[]} docs - Parsed component docs.
 * @param {object} options
 * @param {string} options.repoRoot - Absolute repo root.
 * @param {Function} [options.readFile] - Reads a file's text.
 * @returns {{ docs: object[], findings: object[] }}
 */
export function applyDeprecatedValues (docs, { repoRoot, readFile = readText }) {
  const findings = [];
  const output = docs.map(doc => {
    const file = componentPath(doc, repoRoot);
    const report = (rule, member, detail) => findings.push({ rule, component: doc.displayName, member, file, detail });
    for (const [group, kind] of MEMBER_GROUPS.filter(([group]) => group !== 'props')) {
      for (const member of doc[group] ?? []) {
        if (hasTag(member)) report('not-on-a-prop', `${kind} "${member.name}"`, '@deprecatedValue works on props only');
      }
    }
    if (hasTag(doc)) report('not-on-a-prop', 'component', '@deprecatedValue works on props only');
    if (!doc.props?.some(hasTag)) return doc;
    return {
      ...doc,
      props: doc.props.map(prop => {
        if (!hasTag(prop)) return prop;
        const member = `prop "${prop.name}"`;
        const declaredIn = (doc.sourceFiles ?? []).filter(source => declaredPropNames(readFile(source)).has(prop.name));
        if (declaredIn.length > 1) {
          const files = declaredIn.map(source => repoRelative(source, repoRoot)).join(', ');
          report('ambiguous-declaration', member, `the prop is declared in ${files}; put @deprecatedValue on the declaration Vue uses (own props, then later mixins, then extends) and make sure the others don't carry it`);
          return prop;
        }
        const { entries, problems } = entriesFor(prop);
        problems.forEach(([rule, detail]) => report(rule, member, detail));
        return problems.length ? prop : { ...prop, deprecatedValues: entries };
      }),
    };
  });
  return { docs: output, findings };
}

function hasTag (member) {
  return Array.isArray(member.tags?.[DEPRECATED_VALUE_TAG]) ||
    (Array.isArray(member.tags) && member.tags.some(tag => tag?.title === DEPRECATED_VALUE_TAG));
}
