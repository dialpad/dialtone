const path = require('path');

const fixLogicalProperties = path.resolve(__dirname, 'packages/stylelint-plugin-dialtone/bin/fix-logical-properties.js');
const claudeDesignScrub = path.resolve(__dirname, 'packages/dialtone-claude-design/scrub.mjs');

module.exports = {
  '*.{js,mjs,cjs}': [
    'eslint --fix',
  ],
  '*.json': [
    'eslint --fix',
  ],
  '*.{less,css}': [
    `node ${fixLogicalProperties}`,
  ],
  // Every .vue, .md and .html file except the Claude Design role-check fixtures, which break the logical-property rule
  // on purpose, and the package's templates, which its build checks against Dialtone's CSS as written.
  '!(packages/dialtone-claude-design/{fixtures,templates}/**)*.{vue,md,html}': [
    `node ${fixLogicalProperties}`,
  ],
  // The Claude Design package's scrub check: no local path, private link or account id in what it publishes.
  '{packages/dialtone-claude-design/**,packages/dialtone-docs/src/content/workflows/workflow-claude-design.md,.github/workflows/claude-design.yml}': [
    `node ${claudeDesignScrub}`,
  ],
};
