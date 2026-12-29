// A tolerant tag scanner the migration scripts use to tell markup they own from
// everything else: attribute names from values, and a Dialtone tag's slots from
// those of a component nested inside it. It reports offsets and never rewrites.

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const TAG_NAME = /<([A-Za-z][\w:.-]*)(?=[\s/>])/y;
const CLOSING_TAG = /<\/([A-Za-z][\w:.-]*)\s*>/y;
const ATTR_NAME = /[^\s=<>/"'`{}]+/y;
const UNQUOTED_VALUE = /[^\s>]+/y;
const SPACE = /\s*/y;
// Quoted markup: a tag written inside another tag's attribute value.
const MARKUP_IN_VALUE = /<\/?[A-Za-z]/;

export const isDialtoneTag = name => /^(?:dt-|Dt[A-Z])/.test(name ?? '');

function matchAt (pattern, content, index) {
  pattern.lastIndex = index;
  return pattern.exec(content);
}

const skipSpace = (content, index) => index + matchAt(SPACE, content, index)[0].length;

// The index after the `}` closing the brace at `index` (a JSX expression), or -1.
function skipBraces (content, index) {
  let depth = 0;
  for (let at = index; at < content.length; at++) {
    const char = content[at];
    if (char === '"' || char === '\'' || char === '`') {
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

function closeTag (stack, name, match) {
  const at = stack.map(tag => tag.name).lastIndexOf(name);
  if (at === -1) return;
  stack[at].closeStart = match.index;
  stack[at].closeEnd = match.index + match[0].length;
  stack.length = at;
}

/**
 * Every opening tag in `content`, in order. Markup inside an attribute value is part
 * of that value, not a tag. Each tag carries `owner`, its nearest ancestor other than
 * `<template>`, and `closeStart`/`closeEnd` when it has a closing tag. Comments and
 * script strings are scanned too, since templates written there are still migrated.
 */
export function scanTags (content) {
  const tags = [];
  const stack = [];
  let commentEnd = -1;
  let index = content.indexOf('<');
  while (index !== -1) {
    let next = index + 1;
    if (content.startsWith('<!--', index)) {
      const close = content.indexOf('-->', index + 4);
      commentEnd = close === -1 ? content.length : close;
    }
    const closing = matchAt(CLOSING_TAG, content, index);
    const opening = !closing && matchAt(TAG_NAME, content, index);
    const tag = opening && readTag(content, index, opening[1]);
    if (closing) {
      closeTag(stack, closing[1], closing);
      next = index + closing[0].length;
    } else if (tag && !(index < commentEnd && tag.end > commentEnd)) {
      tag.owner = stack.findLast(entry => entry.name !== 'template') ?? null;
      tags.push(tag);
      if (!tag.selfClosing && !VOID_TAGS.has(tag.name)) stack.push(tag);
      next = tag.end;
    }
    index = content.indexOf('<', next);
  }
  return tags;
}

/** Apply non-overlapping `{ start, end, text }` edits. */
export function applyEdits (content, edits) {
  return [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce((result, { start, end, text }) => result.slice(0, start) + text + result.slice(end), content);
}

/**
 * Wrap a `transformContent` so it never sees markup quoted inside an attribute.
 * The transform returns a string, or an object holding `transformed`.
 */
export function leavingQuotedMarkup (transform) {
  return (content, ...args) => {
    const guarded = protectQuotedMarkup(content);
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
export function protectQuotedMarkup (content) {
  const values = [];
  const edits = scanTags(content)
    .flatMap(tag => tag.attrs)
    .filter(attr => attr.quote && attr.quote !== '{' && MARKUP_IN_VALUE.test(attr.value))
    .map(attr => {
      const token = `\u0001${values.push(attr.value) - 1}\u0001`;
      return { start: attr.valueStart, end: attr.valueEnd, text: token + '\n'.repeat(attr.value.split('\n').length - 1) };
    });
  return {
    content: applyEdits(content, edits),
    restore: result => result.replace(
      // eslint-disable-next-line no-control-regex
      /\u0001(\d+)\u0001(\n*)/g,
      (match, id, newlines) => values[id] + newlines.slice(values[id].split('\n').length - 1),
    ),
  };
}
