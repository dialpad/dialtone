// A tolerant tag scanner the migration scripts use to tell markup they own from
// everything else: attribute names from values, and a Dialtone tag's slots from
// those of a component nested inside it. It reports offsets and never rewrites.

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const TAG_NAME = /<([A-Za-z][\w:.-]*)(?=[\s/>])/y;
const CLOSING_TAG = /<\/([A-Za-z][\w:.-]*)\s*>/y;
const ATTR_NAME = /[^\s=<>/"'`{}]+/y;
const UNQUOTED_VALUE = /[^\s>]+/y;
const SPACE = /\s*/y;
// Quoted markup: a tag written inside another tag's attribute value. A `<` right
// after a name is a comparison (`i<max`) or a generic, not a tag.
const MARKUP_IN_VALUE = /(?<![\w$)\]])<[A-Za-z]|<\/[A-Za-z]/;

// Without its `-->`, a `<!--` is plain text, such as a string in a script.
const COMMENT = /<!--[\s\S]*?-->/.source;
/** A template `{{ }}` interpolation, whose strings may themselves hold markup. */
export const INTERPOLATION = /\{\{(?:[^'"`]|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)*?\}\}/.source;
const REGION = new RegExp(`${COMMENT}|${INTERPOLATION}`, 'y');
const NEXT = /<|\{\{/g;

export const isDialtoneTag = name => /^(?:dt-|Dt[A-Z])/.test(name ?? '');
/**
 * What to say about the Dialtone tags `scanTags(content)` can't migrate: those whose
 * attributes couldn't be read, and those inside another tag's `{…}` value.
 */
export const skippedWarnings = tags => [
  ...tags.unreadable.filter(isDialtoneTag)
    .map(name => `Left <${name}> unchanged: couldn't read its attributes. Migrate it manually.`),
  ...tags.flatMap(tag => tag.attrs.filter(attr => attr.quote === '{')
    .flatMap(attr => [...attr.value.matchAll(/<(Dt[A-Z]\w*|dt-[\w-]+)/g)]
      .map(([, name]) => `Left <${name}> inside ${attr.name}={…} on <${tag.name}> unchanged. Migrate it manually.`))),
];
export const isScriptFile = filePath => /\.[cm]?[jt]sx?$/.test(filePath);
export const kebabToCamel = name => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
export const camelToKebab = name => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
/** The component a tag's slot attribute belongs to: a `<template>` fills its parent's slot. */
export const slotOwner = tag => tag.name === 'template' ? tag.owner : tag;

function matchAt (pattern, content, index) {
  pattern.lastIndex = index;
  return pattern.exec(content);
}

const skipSpace = (content, index) => index + matchAt(SPACE, content, index)[0].length;

// The index after the `}` closing the brace at `index` (a JSX expression), or -1.
// A quote with no partner on its line is a plain character, as in `/'/g` or a
// comment's `don't`. Comments aren't parsed: `//` is as likely a regex or text.
function skipBraces (content, index) {
  let depth = 0;
  for (let at = index; at < content.length; at++) {
    const char = content[at];
    if (char === '"' || char === '\'') {
      const close = content.indexOf(char, at + 1);
      if (close !== -1 && !content.slice(at, close).includes('\n')) at = close;
    } else if (char === '`') {
      at = content.indexOf(char, at + 1);
      if (at === -1) return -1;
    } else if (char === '{') {
      depth++;
    } else if (char === '}' && --depth === 0) {
      return at + 1;
    }
  }
  return -1;
}

function readValue (content, index) {
  const quote = content[index];
  if (quote === '"' || quote === '\'') {
    const close = content.indexOf(quote, index + 1);
    return close === -1 ? null : { quote, valueStart: index + 1, valueEnd: close, end: close + 1 };
  }
  if (quote === '{') {
    const end = skipBraces(content, index);
    return end === -1 ? null : { quote: '{', valueStart: index, valueEnd: end, end };
  }
  const match = matchAt(UNQUOTED_VALUE, content, index);
  return match && { quote: '', valueStart: index, valueEnd: index + match[0].length, end: index + match[0].length };
}

function readAttribute (content, index) {
  const name = matchAt(ATTR_NAME, content, index);
  if (!name) return null;
  const attr = { name: name[0], start: index, nameEnd: index + name[0].length, end: index + name[0].length };
  const equals = skipSpace(content, attr.end);
  if (content[equals] !== '=') return attr;
  const value = readValue(content, skipSpace(content, equals + 1));
  if (!value) return null;
  return { ...attr, ...value, value: content.slice(value.valueStart, value.valueEnd) };
}

// The opening tag at `start`, or null when it can't be read safely.
function readTag (content, start, name) {
  const attrs = [];
  let index = start + name.length + 1;
  for (;;) {
    index = skipSpace(content, index);
    const char = content[index];
    if (char === '>') return { name, start, end: index + 1, attrs, selfClosing: false };
    if (char === '/') {
      if (content[index + 1] === '>') return { name, start, end: index + 2, attrs, selfClosing: true };
      index++;
    } else if (char === '{') {
      index = skipBraces(content, index);
      if (index === -1) return null;
    } else {
      const attr = readAttribute(content, index);
      if (!attr) return null;
      attrs.push(attr);
      index = attr.end;
    }
  }
}

// `floor` protects the tags opened outside a comment or interpolation from closing
// tags written inside it.
function closeTag (stack, name, match, floor) {
  const at = stack.findLastIndex(tag => tag.name === name);
  if (at < floor) return;
  stack[at].closeStart = match.index;
  stack[at].closeEnd = match.index + match[0].length;
  stack.length = at;
}

/**
 * Every opening tag in `content`, in order. Markup inside an attribute value is part
 * of that value, not a tag. Each tag carries `owner`, its nearest ancestor other than
 * `<template>`, `closeStart`/`closeEnd` when it has a closing tag, `inScript`, and
 * `region`, the comment or interpolation it's written in, or null.
 * Comments, interpolations and script strings are scanned too, since templates
 * written there are still migrated, but what they open or close stays inside them.
 * `unreadable` on the result names the tags whose attributes couldn't be read.
 */
export function scanTags (content) {
  const tags = [];
  tags.unreadable = [];
  let stack = [];
  let region = null;
  NEXT.lastIndex = 0;
  let match = NEXT.exec(content);
  while (match) {
    const index = match.index;
    let next = index + 1;
    if (region && index >= region.end) {
      stack = region.outer;
      region = null;
    }
    const inert = !region && matchAt(REGION, content, index);
    if (inert) {
      region = { end: index + inert[0].length, outer: stack, floor: stack.length };
      stack = [...stack];
    }
    const closing = matchAt(CLOSING_TAG, content, index);
    const opening = !closing && matchAt(TAG_NAME, content, index);
    const tag = opening && readTag(content, index, opening[1]);
    if (opening && !tag) tags.unreadable.push(opening[1]);
    if (closing) {
      closeTag(stack, closing[1], closing, region?.floor ?? 0);
      next = index + closing[0].length;
    } else if (tag && !(region && tag.end > region.end)) {
      tag.owner = stack.findLast(entry => entry.name !== 'template') ?? null;
      tag.region = region;
      // In a comment or interpolation too, new quotes could end a string.
      tag.inScript = Boolean(region) || stack.some(entry => entry.name === 'script');
      tags.push(tag);
      if (!tag.selfClosing && !VOID_TAGS.has(tag.name)) stack.push(tag);
      next = tag.end;
    }
    NEXT.lastIndex = next;
    match = NEXT.exec(content);
  }
  return tags;
}

/** Apply non-overlapping `{ start, end, text }` edits. */
export function applyEdits (content, edits) {
  return [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce((result, { start, end, text }) => result.slice(0, start) + text + result.slice(end), content);
}

// Attribute text: `name="…"` written inside a static value. `class`, `href` and
// `to` are values the scripts read, so they are never hidden for it.
const ATTRIBUTE_IN_VALUE = /(?:^|\s)[A-Za-z][\w-]*=["']/;
const READ_OR_BOUND = /^(?::|@|#|v-|(?:class|href|to)$)/;

/**
 * Wrap a `transformContent` so it never sees markup quoted inside an attribute.
 * The transform returns a string, or an object holding `transformed`. With
 * `attributeText`, `name="…"` text in a static value is hidden too.
 */
export function leavingQuotedMarkup (transform, options) {
  return (content, ...args) => {
    const guarded = protectQuotedMarkup(content, options);
    const result = transform(guarded.content, ...args);
    return typeof result === 'string'
      ? guarded.restore(result)
      : { ...result, transformed: guarded.restore(result.transformed) };
  };
}

/**
 * Hide attribute values that hold markup, so a script that matches text can't rewrite
 * an example quoted inside an attribute. Line numbers are kept.
 * @returns {{ content: string, restore: (result: string) => string }}
 */
export function protectQuotedMarkup (content, { attributeText = false } = {}) {
  const values = [];
  const quotes = attr => MARKUP_IN_VALUE.test(attr.value) ||
    (attributeText && !READ_OR_BOUND.test(attr.name) && ATTRIBUTE_IN_VALUE.test(attr.value));
  const edits = scanTags(content)
    .flatMap(tag => tag.attrs)
    .filter(attr => attr.quote && attr.quote !== '{' && quotes(attr))
    .map(attr => {
      // A script that re-quotes an href or to still has to see the quote it holds.
      const held = /(?:^|:)(?:href|to)$/.test(attr.name) && attr.value.includes('"') ? '"' : '';
      const token = `\u0001${values.push(attr.value) - 1}${held}\u0001`;
      return { start: attr.valueStart, end: attr.valueEnd, text: token + '\n'.repeat(attr.value.split('\n').length - 1) };
    });
  return {
    content: applyEdits(content, edits),
    restore: result => result.replace(
      // eslint-disable-next-line no-control-regex
      /\u0001(\d+)"?\u0001(\n*)/g,
      (match, id, newlines) => values[id] + newlines.slice(values[id].split('\n').length - 1),
    ),
  };
}
