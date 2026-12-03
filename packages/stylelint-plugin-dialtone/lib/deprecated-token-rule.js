const stylelint = require('stylelint');
const { DEPRECATED_TOKENS, PROPERTY_ROUTES } = require('./generated/deprecated-tokens.json');
const { contextFor, deprecationMessage, findTokenOccurrences } = require('./generated/token-occurrences.js');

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
 */
function reportDeprecatedTokens ({ root, result, ruleName, message, owns }) {
  root.walkDecls((declaration) => {
    const valueStart = declaration.prop.length + (declaration.raws.between ?? ':').length;
    // PostCSS drops comments from `value` and keeps the source text in `raws.value.raw`;
    // offsets must index the source. Like PostCSS's stringifier, use the raw text only while
    // it still matches the value, since an earlier plugin may have changed the value.
    const raw = declaration.raws.value;
    const source = raw?.value === declaration.value ? raw.raw : declaration.value;
    // Most declarations name no Dialtone token, so a substring check comes before parsing.
    if (!source.includes('--dt-')) return;
    for (const occurrence of findTokenOccurrences(source)) {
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
          context: contextFor(occurrence.name, declaration.prop, PROPERTY_ROUTES),
          canonical: occurrence.canonical,
        })),
      });
    }
  });
}

module.exports = { reportDeprecatedTokens };
