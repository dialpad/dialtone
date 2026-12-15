/**
 * @fileoverview Detects `d-fw-wrap` on DtStack where the `wrap` prop applies
 */
'use strict';

const { findStringLiterals } = require('../util/string-literals');
const { isUnderVPre } = require('../util/vue-attribute-helpers');

// The exact class token: d-fw-wrap-reverse and responsive md:d-fw-wrap have no prop equivalent.
const WRAP_CLASS_RE = /(?<=^|\s)d-fw-wrap(?=$|\s)/;

// Whether a template string with expressions encloses `node` (or is `node`): such a string,
// like `d-fw-wrap${suffix}` or `prefix-${'d-fw-wrap'}`, can't be read as a class list.
function inInterpolatedTemplate (node, root) {
  for (let current = node; current && current !== root.parent; current = current.parent) {
    if (current.type === 'TemplateLiteral' && current.expressions.length) return true;
  }
  return false;
}

// Whether a `:class` binding holds the token in one of its string values; comments and
// regular expressions in the binding don't count, and neither does any part of a template
// string with expressions.
function bindingHasWrapClass (expression) {
  const strings = [];
  findStringLiterals(expression, strings);
  return strings.some(({ node, value }) => !inInterpolatedTemplate(node, expression) && WRAP_CLASS_RE.test(value));
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Detects `d-fw-wrap` on `DtStack` that should use the `wrap` prop.',
      recommended: false,
      url: 'https://github.com/dialpad/dialtone/blob/staging/packages/eslint-plugin-dialtone/docs/rules/prefer-stack-wrap-prop.md',
    },
    fixable: null,
    schema: [],
    messages: {
      useWrapProp: 'Use the `wrap` prop instead of the `d-fw-wrap` class on <dt-stack>.',
      useWrapPropInBinding: '`d-fw-wrap` in a dynamic `:class` binding on <dt-stack>. Bind `:wrap` to the same condition instead.',
    },
  },

  create (context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    const defineTemplateBodyVisitor = sourceCode.parserServices?.defineTemplateBodyVisitor;
    if (!defineTemplateBodyVisitor) return {};

    return defineTemplateBodyVisitor({
      VElement (node) {
        const elementName = node.rawName || node.name;
        if ((elementName !== 'dt-stack' && elementName !== 'DtStack') || isUnderVPre(node)) return;

        for (const attr of node.startTag.attributes) {
          if (!attr.directive && attr.key.name === 'class' && WRAP_CLASS_RE.test(attr.value?.value ?? '')) {
            context.report({ node: attr, messageId: 'useWrapProp' });
          } else if (attr.directive && attr.key.name.name === 'bind' && attr.key.argument?.name === 'class' &&
            bindingHasWrapClass(attr.value?.expression)) {
            context.report({ node: attr, messageId: 'useWrapPropInBinding' });
          }
        }
      },
    });
  },
};
