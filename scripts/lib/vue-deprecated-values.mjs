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
import fs from 'node:fs';
import { componentPath, repoRelative } from './vue-doc-checks.mjs';

export const DEPRECATED_VALUE_TAG = 'deprecatedValue';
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
export function parseDeprecatedValue (text) {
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

// A prop name as an object key, in a props object or a `defineProps` type.
function declares (source, propName) {
  return new RegExp(`^\\s*['"]?${propName}['"]?\\??\\s*:`, 'm').test(source);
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
export function applyDeprecatedValues (docs, { repoRoot, readFile = file => fs.readFileSync(file, 'utf8') }) {
  const findings = [];
  const output = docs.map(doc => {
    const file = componentPath(doc, repoRoot);
    const report = (rule, member, detail) => findings.push({ rule, component: doc.displayName, member, file, detail });
    for (const group of ['events', 'slots', 'methods']) {
      for (const member of doc[group] ?? []) {
        if (hasTag(member)) report('not-on-a-prop', `${group.replace(/s$/, '')} "${member.name}"`, '@deprecatedValue works on props only');
      }
    }
    if (hasTag(doc)) report('not-on-a-prop', 'component', '@deprecatedValue works on props only');
    if (!doc.props?.some(hasTag)) return doc;
    return {
      ...doc,
      props: doc.props.map(prop => {
        if (!hasTag(prop)) return prop;
        const member = `prop "${prop.name}"`;
        const declaredIn = (doc.sourceFiles ?? []).filter(source => declares(readFile(source), prop.name));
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
