const path = require('path');

const fixLogicalProperties = path.resolve(__dirname, 'packages/stylelint-plugin-dialtone/bin/fix-logical-properties.js');
const claudeDesignScrub = path.resolve(__dirname, 'packages/dialtone-claude-design/scrub.mjs');
// The Claude Design role-check fixtures break the logical-property rule on purpose, so the fixer leaves them (and the
// package's templates, which its build checks against Dialtone's CSS) as written.
const keepAsWritten = /packages\/dialtone-claude-design\/(fixtures|templates)\//;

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
  // lint-staged splits a command string on spaces and strips plain quotes without unescaping, so each path is wrapped in
  // whichever quote it doesn't contain.
  '*.{vue,md,html}': (files) => {
    const fixable = files.filter(f => !keepAsWritten.test(f)).map(f => (f.includes('"') ? `'${f}'` : `"${f}"`));
    return fixable.length ? [`node ${fixLogicalProperties} ${fixable.join(' ')}`] : [];
  },
  // The Claude Design package's scrub check: no local path, private link or account id in what it publishes.
  '{packages/dialtone-claude-design/**,packages/dialtone-docs/src/content/workflows/workflow-claude-design.md,.github/workflows/claude-design.yml}': [
    `node ${claudeDesignScrub}`,
  ],
};
