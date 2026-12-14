const stylelint = require('stylelint');
const { reportDeprecatedTokens } = require('../deprecated-token-rule');

const {
  createPlugin,
  utils: { ruleMessages, validateOptions },
} = stylelint;

const ruleName = '@dialpad/stylelint-plugin-dialtone/no-deprecated-success-tokens';

const messages = ruleMessages(ruleName, {
  deprecated: (message) => message,
});

const meta = {
  description: 'Detects success color tokens that have been renamed to positive.',
  url: 'https://github.com/dialpad/dialtone/blob/staging/packages/stylelint-plugin-dialtone/docs/rules/no-deprecated-success-tokens.md',
};

/** @type {import('stylelint').Rule} */
const ruleFunction = (primary) => {
  return (root, result) => {
    const validOptions = validateOptions(result, ruleName, {
      actual: primary,
    });

    if (!validOptions) return;

    // Every success token, including component tokens such as badge and inputs.
    reportDeprecatedTokens({
      root,
      result,
      ruleName,
      message: messages.deprecated,
      owns: (name, record) => record.migration === 'success-to-positive',
    });
  };
};

ruleFunction.ruleName = ruleName;
ruleFunction.messages = messages;
ruleFunction.meta = meta;

module.exports = createPlugin(ruleName, ruleFunction);
