/**
 * @fileoverview Detects deprecated accessible-name prop names on Dialtone Vue components.
 * Each one now takes the name of the ARIA attribute it sets, so `aria-label="…"` binds the prop.
 */
'use strict';

//------------------------------------------------------------------------------
// Constants
//------------------------------------------------------------------------------

/**
 * Maps component tags to their deprecated prop names (kebab-case) and replacements (kebab-case).
 * Mirrors the `@deprecated` aliases in packages/dialtone-vue/components.
 */
const DEPRECATED_PROPS = {
  'dt-collapsible': { 'aria-labelled-by': 'aria-labelledby' },
  'dt-segmented-control-item': { label: 'aria-label' },
  'dt-tab': { label: 'aria-label' },
  'dt-tab-group': { label: 'aria-label' },
  'dt-tab-overflow': { label: 'aria-label' },
};

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------

const toKebabCase = str => str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const toCamelCase = str => str.replace(/-([a-z])/g, (_, char) => char.toUpperCase());

/**
 * The attribute's prop name as written, kebab-case or camelCase, for static and v-bind attributes.
 * Static keys need rawName: vue-eslint-parser lowercases name (ariaLabelledBy → arialabelledby).
 */
function writtenPropName (attr) {
  if (!attr.directive) return attr.key.rawName ?? attr.key.name;
  if (attr.key.name.name !== 'bind' || attr.key.argument?.type !== 'VIdentifier') return null;
  return attr.key.argument.rawName ?? attr.key.argument.name;
}

//------------------------------------------------------------------------------
// Rule Definition
//------------------------------------------------------------------------------

module.exports = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Detects deprecated accessible-name prop names on Dialtone components.',
      recommended: false,
      url: 'https://github.com/dialpad/dialtone/blob/staging/packages/eslint-plugin-dialtone/docs/rules/deprecated-accessible-name-props.md',
    },
    fixable: 'code',
    schema: [],
    messages: {
      deprecatedProp: '{{ oldProp }} on <{{ component }}> is deprecated. Use {{ newProp }} instead.',
    },
  },

  create (context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();
    return sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement (node) {
        const rawName = node.rawName || node.name;
        const component = rawName.includes('-') ? rawName : toKebabCase(rawName);
        const propsMap = DEPRECATED_PROPS[component];
        if (!propsMap) return;

        const written = node.startTag.attributes.map(attr => ({ attr, name: writtenPropName(attr) }));
        const passedKebab = new Set(written.filter(({ name }) => name).map(({ name }) => toKebabCase(name)));

        for (const { attr, name } of written) {
          const replacement = name && propsMap[toKebabCase(name)];
          if (!replacement) continue;

          // Keep the consumer's casing: kebab stays kebab, camelCase stays camelCase.
          const newProp = name.includes('-') || name === name.toLowerCase() ? replacement : toCamelCase(replacement);
          const nameNode = attr.directive ? attr.key.argument : attr.key;
          context.report({
            node: attr,
            messageId: 'deprecatedProp',
            data: { component, oldProp: name, newProp },
            // Renaming beside the new name would pass it twice; leave that to the consumer.
            fix: passedKebab.has(replacement) ? null : fixer => fixer.replaceText(nameNode, newProp),
          });
        }
      },
    });
  },
};
