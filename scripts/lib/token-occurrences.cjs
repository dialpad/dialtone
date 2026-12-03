'use strict';

// Finds deprecated Dialtone token references in CSS values and words the advice for
// each one. scripts/generate-migration-guidance.mjs copies this file into both lint
// plugins' lib/generated/ and the language server's src/generated/, so each package is
// self-contained; edit it here. CommonJS, unlike other scripts, because they load it
// with require().

// Comments and quoted strings hold no live references. A Less `~"…"` escape is live CSS,
// so it is matched (keeping its quotes paired) and left as it is. One pass, so a quoted
// "/*" is a string, not a comment. A url(…) holds no references either, which also keeps
// `url(//cdn…)` from reading as a comment. `//` starts a line comment (Less, Sass, Stylus)
// unless it follows `:`, `/` or a word character, as in `https://`.
// A backslash escapes the next character, or continues the string over a line break (CRLF too).
const STRING = String.raw`"(?:[^"\\\n]|\\(?:\r\n|[\s\S]))*"|'(?:[^'\\\n]|\\(?:\r\n|[\s\S]))*'`;
// A character that can continue a CSS name: any non-ASCII character counts.
const NAME_CHAR = String.raw`\w\u0080-￿-`;
const INACTIVE = new RegExp(String.raw`\/\*[\s\S]*?(?:\*\/|$)|~(?:${STRING})|${STRING}|(?<![${NAME_CHAR}])url\((?:${STRING}|[^()"'])*\)|(?<![:\w/])\/\/[^\n]*`, 'gi');

/**
 * The text with comments and quoted strings blanked to spaces, so offsets still index
 * the original.
 * @param {string} value
 * @returns {string}
 */
function maskInactive (value) {
  return value.replace(INACTIVE, inactive => (inactive.startsWith('~') ? inactive : ' '.repeat(inactive.length)));
}

/**
 * Every var(--*) reference in a CSS value, outer references before the ones in their
 * fallbacks, skipping comments and quoted strings. `canonical` is true only for the exact
 * `var(--name)` text, the one form the migration helpers rewrite. `nameStart` is the
 * offset of the name itself.
 * @param {string} value
 * @returns {{ name: string, start: number, end: number, nameStart: number, canonical: boolean }[]}
 */
function findTokenOccurrences (value) {
  const text = maskInactive(value);
  const closing = closingParens(text);
  const found = [];
  // One pass: a reference nested in another's fallback is just a later match.
  for (const match of text.matchAll(OPENER)) {
    const open = match.index + 3;
    NAME.lastIndex = open + 1;
    const name = NAME.exec(text);
    if (!name) continue;
    const end = closing.has(open) ? closing.get(open) + 1 : text.length;
    const nameStart = NAME.lastIndex - name[1].length;
    found.push({ name: name[1], start: match.index, end, nameStart, canonical: text.slice(match.index, end) === `var(${name[1]})` });
  }
  return found;
}

// `var(` itself, not the end of another function's name such as `custom-var(` or `évar(`.
const OPENER = new RegExp(String.raw`(?<![${NAME_CHAR}])var\(`, 'gi');
// The whole first argument must be the name: `--dt-size-300é` is another property. CSS
// whitespace is only space, tab and line breaks; a no-break space belongs to the name.
const NAME = /[ \t\n\f\r]*(--[A-Za-z0-9_-]+)(?=[ \t\n\f\r]|,|\)|$)/y;

// Each opening parenthesis's closing one, found in one pass.
function closingParens (text) {
  const open = [];
  const closing = new Map();
  for (let index = 0; index < text.length; index++) {
    if (text[index] === '(') open.push(index);
    else if (text[index] === ')' && open.length) closing.set(open.pop(), index);
  }
  return closing;
}

/**
 * The context the size-to-layout helper routes a property's tokens to: border,
 * radius, spacing or layout, or null when no route matches (the helper then falls
 * back to layout). Less/Sass variables count as custom properties and camelCase
 * names (Vue :style keys) as their kebab-case property, as in the helper.
 * @param {string} property
 * @param {[string, string][]} routes  PROPERTY_ROUTES from deprecated-tokens.json
 * @returns {string|null}
 */
function classifyProperty (property, routes) {
  const name = kebab(property).replace(/^[@$]/, '--');
  const route = compiled(routes).find(([, pattern]) => pattern.test(name));
  return route ? route[0] : null;
}

// camelCase (Vue :style keys) to the kebab-case property name.
const kebab = property => property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);

// Each routes array's patterns, compiled once.
const compiledRoutes = new WeakMap();
function compiled (routes) {
  if (!compiledRoutes.has(routes)) {
    compiledRoutes.set(routes, routes.map(([context, pattern]) => [context, new RegExp(`(?:${pattern})$`)]));
  }
  return compiledRoutes.get(routes);
}

// Properties where a spacing token keeps a legacy space token's meaning. space-to-spacing
// preserves the value, so inset properties count as spacing for space tokens.
const SPACE_SPACING_PROPERTY = /^(?:padding|margin|inset)(?:-|$)|^(?:gap|row-gap|column-gap|top|right|bottom|left)$/;

/**
 * The context to advise for a token in a property: spacing for a space token in a spacing
 * or inset property, otherwise the size-to-layout route (null when none matches).
 * @param {string} name  the token's CSS name
 * @param {string|undefined} property  the declaration's property, when there is one
 * @param {[string, string][]} routes  PROPERTY_ROUTES from deprecated-tokens.json
 * @returns {string|null}
 */
function contextFor (name, property, routes) {
  if (!property) return null;
  if (name.startsWith('--dt-space-') && SPACE_SPACING_PROPERTY.test(kebab(property))) return 'spacing';
  return classifyProperty(property, routes);
}

/**
 * The record entry for a context: the record's single `any` entry, else the entry for
 * `context`, where null (no known property) means the layout entry, as the helper's
 * last-resort rule does.
 */
function pickEntry (record, context) {
  return record.replacements.find(entry => entry.context === 'any') ??
    record.replacements.find(entry => entry.context === (context ?? 'layout'));
}

const MANUAL_FORM = 'manual: the migration rewrites only var(--dt-…) with no spaces or fallback';

/**
 * The lint message for one occurrence of a deprecated token.
 * @param {string} name  the token's CSS name
 * @param {object} record  its DEPRECATED_TOKENS entry
 * @param {object} where
 * @param {string} [where.property]  the declaration's property, when there is one
 * @param {string|null} where.context  the context to advise for, or null for none known
 * @param {boolean} where.canonical  whether the occurrence is the plain var(--name) form
 * @param {boolean} [where.helperSkips]  whether the size-to-layout helper won't see this property (a quoted key)
 * @returns {string}
 */
function deprecationMessage (name, record, { property, context, canonical, helperSkips = false }) {
  const entry = pickEntry(record, context);
  const wanted = context ?? 'layout';
  let scope = wanted;
  if (entry && entry.context === 'any') scope = 'any use';
  else if (context === null) scope = 'no known context, so layout';
  const subject = `${property ?? 'this use'} (${scope})`;
  let advice;
  // Whether the migration rewrites this occurrence, so its command is worth naming.
  let migrates = false;
  if (!entry) {
    const others = record.replacements.filter(other => other.token).map(other => `for ${other.context}, "${other.token}"`);
    advice = `No ${wanted} replacement is recorded for ${subject}${others.length ? `; ${others.join('; ')}` : ''}. Review manually.`;
  } else if (entry.token === null) {
    advice = `No token for ${subject}: ${entry.note}${entry.raw ? ` (value ${entry.raw})` : ''}. Review manually.`;
  } else {
    const notes = [];
    if (entry.valueChange) notes.push(`≈, ${entry.valueChange}`);
    // Only size-to-layout routes by property, and only for entries with a context; the
    // space and success helpers, and percent tokens, ignore the property.
    const routed = record.migration === 'size-to-layout' && entry.context !== 'any';
    if (entry.automated !== true || (helperSkips && routed)) notes.push('manual');
    else if (!canonical) notes.push(MANUAL_FORM);
    else migrates = true;
    advice = `For ${subject}, use "${entry.token}"${notes.length ? ` (${notes.join('; ')})` : ''}.`;
  }
  const migration = record.migration ? `Migration: ${record.migration}, ${record.guide}` : `Guide: ${record.guide}`;
  return `"${name}" is deprecated in Dialtone 10. ${advice} ${migration}${migrates && record.command ? `. Run: ${record.command}` : ''}`;
}

module.exports = { findTokenOccurrences, maskInactive, classifyProperty, contextFor, deprecationMessage };
