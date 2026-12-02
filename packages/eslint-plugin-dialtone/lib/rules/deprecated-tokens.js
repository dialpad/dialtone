/**
 * @fileoverview Detects deprecated Dialtone design tokens in inline styles, style
 * bindings and script strings, and names the replacement for the property each one
 * is used with, or the gap when there is none.
 * @author Dialtone Team
 */
'use strict';

const { DEPRECATED_TOKENS, PROPERTY_ROUTES } = require('../generated/deprecated-tokens.json');
const { contextFor, deprecationMessage, findTokenOccurrences, maskInactive } = require('../generated/token-occurrences.js');

// Cheap checks on text with comments and strings blanked: a reference (spaces after
// `var(` still count) and a `property:` declaration.
const MARKER = /var\(\s*--dt-/i;
const DECLARATION = /(?:^|[;{}])\s*-{0,2}[A-Za-z][\w-]*\s*:/;

// CSS text as declarations, split at `;`, `{` and `}` outside parentheses, so a selector
// is never read as a property. Text with no `property:` is an entry with no property.
function declarations (text) {
  const masked = maskInactive(text);
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index <= masked.length; index++) {
    const char = masked[index];
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if ((depth === 0 && ';{}'.includes(char)) || index === masked.length) {
      parts.push([start, index]);
      start = index + 1;
    }
  }
  return parts.map(([from, to]) => {
    const match = /^\s*(-{0,2}[A-Za-z][\w-]*)\s*:/.exec(masked.slice(from, to));
    return match
      ? { property: match[1], value: text.slice(from + match[0].length, to) }
      : { property: undefined, value: text.slice(from, to) };
  });
}

function reportValue (context, node, value, property, helperSkips = false) {
  for (const occurrence of findTokenOccurrences(value)) {
    const record = DEPRECATED_TOKENS[occurrence.name];
    if (!record) continue;
    context.report({
      node,
      messageId: 'deprecatedToken',
      data: {
        message: deprecationMessage(occurrence.name, record, {
          property,
          context: contextFor(occurrence.name, property, PROPERTY_ROUTES),
          canonical: occurrence.canonical,
          helperSkips,
        }),
      },
    });
  }
}

// CSS text: as declarations when it has any, else as a bare value of `key`, if given.
function reportCssText (context, node, text, key) {
  const masked = maskInactive(text);
  if (!MARKER.test(masked)) return;
  if (DECLARATION.test(masked)) {
    for (const { property, value } of declarations(text)) reportValue(context, node, value, property);
  } else {
    reportValue(context, node, text, key?.name, key?.quoted);
  }
}

const stringValue = node => {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'TemplateElement') return node.value?.cooked ?? null;
  return null;
};

// Expressions a string can sit in and still be the whole value of an object key.
const VALUE_WRAPPERS = new Set(['TemplateLiteral', 'ConditionalExpression', 'LogicalExpression']);

// The object key a string is the value of (`{ paddingTop: '…' }`, also through a template
// literal, a ternary branch or `||`), if any. A quoted key (`'padding-top'`) is one the
// size-to-layout helper doesn't recognise, so it leaves that token alone.
function propertyKey (node) {
  let value = node.type === 'TemplateElement' ? node.parent : node;
  while (VALUE_WRAPPERS.has(value.parent?.type) && value.parent.test !== value) value = value.parent;
  const parent = value.parent;
  if (parent?.type !== 'Property' || parent.value !== value || parent.computed) return undefined;
  if (parent.key.type === 'Identifier') return { name: parent.key.name, quoted: false };
  return typeof parent.key.value === 'string' ? { name: parent.key.value, quoted: true } : undefined;
}

function checkString (context, node) {
  const text = stringValue(node);
  if (text !== null) reportCssText(context, node, text, propertyKey(node));
}

// Every string inside a `:style` binding expression.
function checkExpression (context, node) {
  if (!node || typeof node !== 'object') return;
  if (stringValue(node) !== null) {
    checkString(context, node);
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    if (key === 'parent') continue;
    for (const item of Array.isArray(child) ? child : [child]) {
      if (item && typeof item === 'object' && typeof item.type === 'string') checkExpression(context, item);
    }
  }
}

const isStyleBinding = node => node.directive &&
  node.key.name?.name === 'bind' &&
  (node.key.argument?.name === 'style' || node.key.argument?.rawName === 'style');

module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Detects deprecated design tokens in styles and strings and names the replacement for the property.',
      recommended: false,
      url: 'https://github.com/dialpad/dialtone/blob/staging/packages/eslint-plugin-dialtone/docs/rules/deprecated-tokens.md',
    },
    fixable: null,
    schema: [],
    messages: {
      deprecatedToken: '{{message}}',
    },
  },

  create (context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    const defineTemplateBodyVisitor = sourceCode.parserServices?.defineTemplateBodyVisitor;

    // Strings in <script> blocks and in plain .js/.ts files.
    const scriptVisitor = {
      Literal: node => checkString(context, node),
      TemplateElement: node => checkString(context, node),
    };

    if (!defineTemplateBodyVisitor) return scriptVisitor;

    return defineTemplateBodyVisitor(
      {
        VAttribute (node) {
          if (isStyleBinding(node)) {
            checkExpression(context, node.value?.expression);
            return;
          }
          // A static attribute's value (style="…" or any other) is read like any CSS text.
          const text = !node.directive && node.value?.value;
          if (typeof text === 'string') reportCssText(context, node, text);
        },
      },
      scriptVisitor,
    );
  },
};
