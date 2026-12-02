/**
 * @fileoverview Tests for deprecated-tokens rule.
 * @author Dialtone Team
 */
'use strict';

const rule = require('../../../lib/rules/deprecated-tokens');
const RuleTester = require('eslint').RuleTester;

const ruleTester = new RuleTester({
  languageOptions: {
    parser: require('vue-eslint-parser'),
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
});

const GUIDE = 'https://dialtone.dialpad.com/guides/migration/layout-and-spacing-tokens/';
const sizeError = (advice, name = '--dt-size-300') => ({
  messageId: 'deprecatedToken',
  data: { message: `"${name}" is deprecated in Dialtone 10. ${advice} Migration: size-to-layout, ${GUIDE}` },
});

ruleTester.run('deprecated-tokens', rule, {
  valid: [
    { code: '<template><div style="padding: var(--dt-spacing-50)" /></template>' },
    { code: '<template><div :style="{ paddingTop: \'var(--dt-spacing-50)\' }" /></template>' },
    { code: 'const width = \'var(--dt-size-base)\';' },
  ],
  invalid: [
    {
      // An object key picks the context.
      code: '<template><div :style="{ paddingTop: \'var(--dt-size-300)\', width: \'var(--dt-size-500)\' }" /></template>',
      errors: [
        sizeError('For paddingTop (spacing), use "--dt-spacing-50".'),
        sizeError('For width (layout), use "--dt-layout-25".', '--dt-size-500'),
      ],
    },
    {
      code: '<template><div style="border-radius: var(--dt-size-300); width: var(--dt-size-300)" /></template>',
      errors: [
        sizeError('For border-radius (radius), use "--dt-size-radius-300".'),
        sizeError('No token for width (layout): no layout token at 4px. Review manually.'),
      ],
    },
    {
      code: 'const style = \'margin: var(--dt-size-300)\';',
      errors: [sizeError('For margin (spacing), use "--dt-spacing-50".')],
    },
    {
      // No property: the layout entry applies, as the helper's last-resort rule does.
      code: 'el.style.setProperty(\'--x\', \'var(--dt-size-500)\');',
      errors: [sizeError('For this use (no known context, so layout), use "--dt-layout-25".', '--dt-size-500')],
    },
    {
      code: '<template><div style="padding: var(--dt-size-300, 4px)" /></template>',
      errors: [sizeError('For padding (spacing), use "--dt-spacing-50" (manual: the migration rewrites only var(--dt-…) with no spaces or fallback).')],
    },
  ],
});
