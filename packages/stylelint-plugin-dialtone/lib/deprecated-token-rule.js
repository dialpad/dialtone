const stylelint = require('stylelint');
const { DEPRECATED_TOKENS, PROPERTY_ROUTES } = require('./generated/deprecated-tokens.json');
const { classifyProperty, deprecationMessage, findTokenOccurrences } = require('./generated/token-occurrences.js');

const { utils: { report } } = stylelint;

/**
 * Reports each occurrence of a deprecated token the rule owns, once per occurrence,
 * with the replacement (or the gap) for the declaration's property.
 * @param {object} options
 * @param {import('postcss').Root} options.root
 * @param {import('stylelint').PostcssResult} options.result
 * @param {string} options.ruleName
 * @param {(message: string) => string} options.message  the rule's ruleMessages wrapper
 * @param {(name: string, record: object) => boolean} options.owns  which tokens this rule reports
 * @param {(property: string) => string|null} [options.contextFor]  defaults to the size-to-layout routes
 */
const routeOf = property => classifyProperty(property, PROPERTY_ROUTES);

function reportDeprecatedTokens ({ root, result, ruleName, message, owns, contextFor = routeOf }) {
  root.walkDecls((declaration) => {
    const valueStart = declaration.prop.length + (declaration.raws.between ?? ':').length;
    for (const occurrence of findTokenOccurrences(declaration.value)) {
      const record = DEPRECATED_TOKENS[occurrence.name];
      if (!record || !owns(occurrence.name, record)) continue;
      report({
        result,
        ruleName,
        node: declaration,
        index: valueStart + occurrence.start,
        endIndex: valueStart + occurrence.end,
        message: message(deprecationMessage(occurrence.name, record, {
          property: declaration.prop,
          context: contextFor(declaration.prop),
          canonical: occurrence.canonical,
        })),
      });
    }
  });
}

module.exports = { reportDeprecatedTokens };
