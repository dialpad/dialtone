const stylelint = require('stylelint');
const { reportDeprecatedTokens } = require('../deprecated-token-rule');

const {
  createPlugin,
  utils: { ruleMessages, validateOptions },
} = stylelint;

const ruleName = '@dialpad/stylelint-plugin-dialtone/no-deprecated-size-tokens';

const messages = ruleMessages(ruleName, {
  deprecated: (message) => message,
});

const meta = {
  description: 'Detects deprecated numeric size tokens and names the replacement for the declaration\'s property.',
  url: 'https://github.com/dialpad/dialtone/blob/staging/packages/stylelint-plugin-dialtone/docs/rules/no-deprecated-size-tokens.md',
};

/** @type {import('stylelint').Rule} */
const ruleFunction = (primary, secondaryOptions = {}) => {
  return (root, result) => {
    const validOptions = validateOptions(
      result,
      ruleName,
      { actual: primary },
      { actual: secondaryOptions, possible: { includeSpaceTokens: [true, false] }, optional: true },
    );

    if (!validOptions) return;

    // Space tokens stay included by default so existing size-only configs keep flagging them.
    const includeSpaceTokens = secondaryOptions.includeSpaceTokens ?? true;
    reportDeprecatedTokens({
      root,
      result,
      ruleName,
      message: messages.deprecated,
      owns: (name) => /^--dt-size-\d/.test(name) || (includeSpaceTokens && name.startsWith('--dt-space-')),
    });
  };
};

ruleFunction.ruleName = ruleName;
ruleFunction.messages = messages;
ruleFunction.meta = meta;

module.exports = createPlugin(ruleName, ruleFunction);
