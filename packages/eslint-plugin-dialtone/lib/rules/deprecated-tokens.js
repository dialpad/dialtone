/**
 * @fileoverview Detects deprecated Dialtone design tokens in inline styles, style
 * bindings and script strings, and names the replacement for the property each one
 * is used with, or the gap when there is none.
 * @author Dialtone Team
 */
'use strict';

const { DEPRECATED_TOKENS, PROPERTY_ROUTES } = require('../generated/deprecated-tokens.json');
const { contextFor, deprecationMessage, findTokenOccurrences } = require('../generated/token-occurrences.js');

// A cheap check before parsing; spaces after `var(` still count.
const MARKER = /var\(\s*--dt-/i;
const DECLARATION = /(?:^|;)\s*-{0,2}[A-Za-z][\w-]*\s*:/;

// Inline-style text as declarations, split at semicolons outside parentheses. Text
// with no `property:` (a bare value) is one entry with no property.
function declarations (text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index <= text.length; index++) {
    const char = text[index];
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if ((char === ';' && depth === 0) || index === text.length) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  return parts.map(part => {
    const match = /^\s*(-{0,2}[A-Za-z][\w-]*)\s*:([\s\S]*)$/.exec(part);
    return match ? { property: match[1], value: match[2] } : { property: undefined, value: part };
  });
}

function reportValue (context, node, value, property) {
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
        }),
      },
    });
  }
}

function reportStyleText (context, node, text) {
  for (const { property, value } of declarations(text)) reportValue(context, node, value, property);
}

const stringValue = node => {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'TemplateElement') return node.value?.cooked ?? null;
  return null;
};

// Expressions a string can sit in and still be the whole value of an object key.
const VALUE_WRAPPERS = new Set(['TemplateLiteral', 'ConditionalExpression', 'LogicalExpression']);

// The object key a string is the value of (`{ paddingTop: '…' }`, also through a template
// literal, a ternary branch or `||`), if any.
function propertyKey (node) {
  let value = node.type === 'TemplateElement' ? node.parent : node;
  while (VALUE_WRAPPERS.has(value.parent?.type) && value.parent.test !== value) value = value.parent;
  const parent = value.parent;
  if (parent?.type !== 'Property' || parent.value !== value || parent.computed) return undefined;
  if (parent.key.type === 'Identifier') return parent.key.name;
  return typeof parent.key.value === 'string' ? parent.key.value : undefined;
}

// Inline-style text as declarations; otherwise a bare value of its object key, if any.
function checkString (context, node) {
  const text = stringValue(node);
  if (text === null || !MARKER.test(text)) return;
  if (DECLARATION.test(text)) reportStyleText(context, node, text);
  else reportValue(context, node, text, propertyKey(node));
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
          const text = !node.directive && node.value?.value;
          if (typeof text !== 'string' || !MARKER.test(text)) return;
          // Static style="…" has declarations; any other attribute's value has no property.
          if (node.key.name === 'style') reportStyleText(context, node, text);
          else reportValue(context, node, text, undefined);
        },
      },
      scriptVisitor,
    );
  },
};
