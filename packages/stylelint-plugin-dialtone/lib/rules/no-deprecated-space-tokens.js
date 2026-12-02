const stylelint = require('stylelint');
const { reportDeprecatedTokens } = require('../deprecated-token-rule');

const {
  createPlugin,
  utils: { ruleMessages, validateOptions },
} = stylelint;

const ruleName = '@dialpad/stylelint-plugin-dialtone/no-deprecated-space-tokens';

const messages = ruleMessages(ruleName, {
  deprecated: (message) => message,
});

const meta = {
  description: 'Detects legacy space tokens and names the replacement for the declaration\'s property.',
  url: 'https://github.com/dialpad/dialtone/blob/staging/packages/stylelint-plugin-dialtone/docs/rules/no-deprecated-space-tokens.md',
};

/** @type {import('stylelint').Rule} */
const ruleFunction = (primary) => {
  return (root, result) => {
    const validOptions = validateOptions(result, ruleName, {
      actual: primary,
    });

    if (!validOptions) return;

    reportDeprecatedTokens({
      root,
      result,
      ruleName,
      message: messages.deprecated,
      owns: (name) => name.startsWith('--dt-space-'),
    });
  };
};

ruleFunction.ruleName = ruleName;
ruleFunction.messages = messages;
ruleFunction.meta = meta;

module.exports = createPlugin(ruleName, ruleFunction);
