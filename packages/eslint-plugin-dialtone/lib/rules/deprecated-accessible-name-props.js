/**
 * @fileoverview Detects deprecated accessible-name prop names on Dialtone Vue components.
 * Each one now takes the name of the ARIA attribute it sets, so `aria-label="…"` binds the prop.
 */
'use strict';

const DEPRECATED_PROPS = require('../util/accessible-name-renames');
const consumerComponents = require('../util/consumer-component-data');
const { componentPropsMap, tagNameToPascal } = require('../util/component-props-map');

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
  // .prop and .attr bind a DOM property or attribute on the root element, never a component prop.
  if (attr.key.modifiers.some(modifier => modifier.name === 'prop' || modifier.name === 'attr')) return null;
  return attr.key.argument.rawName ?? attr.key.argument.name;
}

// Own keys only: an attribute named `constructor` must not find Object.prototype's.
const ownValue = (map, key) => (Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined);

// v-bind="object" or :[dynamic]: either can pass the replacement name without the rule seeing it.
const isOpaqueBinding = attr => attr.directive && attr.key.name.name === 'bind' &&
  attr.key.argument?.type !== 'VIdentifier';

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
    // Empty when the consumer's metadata can't be read: then nothing is flagged, so the rule never suggests a prop
    // the installed version doesn't have.
    let propsByComponent;

    return sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement (node) {
        const rawName = node.rawName || node.name;
        const component = rawName.includes('-') ? rawName : toKebabCase(rawName);
        const propsMap = ownValue(DEPRECATED_PROPS, component);
        if (!propsMap) return;

        if (!propsByComponent) propsByComponent = componentPropsMap(consumerComponents(context));
        const installed = propsByComponent.get(tagNameToPascal(component));
        if (!installed) return;

        const attributes = node.startTag.attributes;
        const written = attributes.map(attr => ({ attr, name: writtenPropName(attr) }));
        const passedKebab = new Set(written.filter(({ name }) => name).map(({ name }) => toKebabCase(name)));
        const hasOpaqueBinding = attributes.some(isOpaqueBinding);

        for (const { attr, name } of written) {
          const replacement = name && ownValue(propsMap, toKebabCase(name));
          if (!replacement || !installed.has(toCamelCase(replacement))) continue;

          // Keep the consumer's casing: kebab stays kebab, camelCase stays camelCase.
          const newProp = name.includes('-') || name === name.toLowerCase() ? replacement : toCamelCase(replacement);
          const nameNode = attr.directive ? attr.key.argument : attr.key;
          // Same-name shorthand (:label) binds the variable `label`; keep binding it. The parser gives shorthand a
          // synthesized value, so look for the `=` instead.
          const shorthand = attr.directive && !sourceCode.getText(attr).includes('=');
          context.report({
            node: attr,
            messageId: 'deprecatedProp',
            data: { component, oldProp: name, newProp },
            // Leave it to the consumer when a rename could pass the new name twice or change which value wins.
            fix: passedKebab.has(replacement) || hasOpaqueBinding
              ? null
              : fixer => fixer.replaceText(nameNode, shorthand ? `${newProp}="${name}"` : newProp),
          });
        }
      },
    });
  },
};
