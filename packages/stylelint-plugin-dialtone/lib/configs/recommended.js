'use strict';

const path = require('path');

const prefix = '@dialpad/stylelint-plugin-dialtone';

// Opt-in preset: `extends: ['@dialpad/stylelint-plugin-dialtone/recommended']`.
// Adding a rule here, or raising a severity, is a breaking change for anyone who
// extends it, so it ships in a major release.
module.exports = {
  plugins: [path.join(__dirname, '..', 'index.js')],
  rules: {
    // includeSpaceTokens: false leaves space tokens to the space rule: one warning per occurrence.
    [`${prefix}/no-deprecated-size-tokens`]: [true, { severity: 'warning', includeSpaceTokens: false }],
    [`${prefix}/no-deprecated-space-tokens`]: [true, { severity: 'warning' }],
    [`${prefix}/no-deprecated-success-tokens`]: [true, { severity: 'warning' }],
  },
};
