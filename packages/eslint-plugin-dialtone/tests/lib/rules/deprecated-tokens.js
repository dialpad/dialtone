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
const run = migration => `. Run: npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --only ${migration} --dry-run`;
const sizeMessage = (advice, name, command) => ({
  messageId: 'deprecatedToken',
  data: { message: `"${name}" is deprecated in Dialtone 10. ${advice} Migration: size-to-layout, ${GUIDE}${command}` },
});
const sizeError = (advice, name = '--dt-size-300') => sizeMessage(advice, name, run('size-to-layout'));
// The migration won't rewrite this occurrence, so the message names no command.
const manualSizeError = (advice, name = '--dt-size-300') => sizeMessage(advice, name, '');

ruleTester.run('deprecated-tokens', rule, {
  valid: [
    { code: '<template><div style="padding: var(--dt-spacing-50)" /></template>' },
    { code: '<template><div :style="{ paddingTop: \'var(--dt-spacing-50)\' }" /></template>' },
    { code: 'const width = \'var(--dt-size-base)\';' },
    // A quoted CSS value stays quoted across an interpolation.
    { code: 'const css = `content: "${label} var(--dt-size-300)";`;' },
    // An interpolated name isn't a known token.
    { code: 'const width = `var(--dt-size-${stop})`;' },
    // A quoted CSS value stays quoted across concatenation.
    { code: 'const css = \'content: "\' + label + \' var(--dt-size-300)";\';' },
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
        manualSizeError('No token for width (layout): no layout token at 4px. Review manually.'),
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
      // Spaces inside var() still count; the migration skips that form, so it is manual.
      code: '<template><div style="padding: var( --dt-size-300 )" /></template>',
      errors: [manualSizeError('For padding (spacing), use "--dt-spacing-50" (manual: the migration rewrites only var(--dt-…) with no spaces or fallback).')],
    },
    {
      // A conditional value still belongs to its key.
      code: '<template><div :style="{ padding: dense ? \'var(--dt-size-300)\' : \'0\' }" /></template>',
      errors: [sizeError('For padding (spacing), use "--dt-spacing-50".')],
    },
    {
      // Declarations under a key that isn't a property are read as declarations.
      code: 'const props = { style: \'padding: var(--dt-size-300)\' };',
      errors: [sizeError('For padding (spacing), use "--dt-spacing-50".')],
    },
    {
      // A no-break space isn't CSS whitespace, so it doesn't start a declaration name.
      code: 'const css = \'color: red;\\u00A0padding: var(--dt-size-300)\';',
      errors: [manualSizeError('No token for this use (no known context, so layout): no layout token at 4px. Review manually.')],
    },
    {
      // A tagged template with an invalid escape has no cooked text; its raw text is read.
      code: 'const style = css`\\u{zz} padding: var(--dt-size-300)`;',
      errors: [sizeError('For padding (spacing), use "--dt-spacing-50".')],
    },
    {
      // A whole CSS rule: the selector isn't a property.
      code: 'const css = `.x { padding: var(--dt-size-300); }`;',
      errors: [sizeError('For padding (spacing), use "--dt-spacing-50".')],
    },
    {
      code: '<template><dt-popover content-style="padding: var(--dt-size-300)" /></template>',
      errors: [sizeError('For padding (spacing), use "--dt-spacing-50".')],
    },
    {
      code: '<template><div style="/* legacy */ padding: var(--dt-size-300)" /></template>',
      errors: [sizeError('For padding (spacing), use "--dt-spacing-50".')],
    },
    {
      code: '<template><div style="padding: var(/* legacy */ --dt-size-300)" /></template>',
      errors: [manualSizeError('For padding (spacing), use "--dt-spacing-50" (manual: the migration rewrites only var(--dt-…) with no spaces or fallback).')],
    },
    {
      // The helper doesn't rewrite a token under a quoted key, so the swap is manual.
      code: '<template><div :style="{ \'padding-top\': \'var(--dt-size-300)\' }" /></template>',
      errors: [manualSizeError('For padding-top (spacing), use "--dt-spacing-50" (manual).')],
    },
    {
      // Vue fallback arrays and concatenations are still the key's value.
      code: '<template><div :style="{ padding: [\'var(--dt-size-300)\', \'4px\'], margin: \'var(--dt-size-300) \' + extra }" /></template>',
      errors: [
        sizeError('For padding (spacing), use "--dt-spacing-50".'),
        sizeError('For margin (spacing), use "--dt-spacing-50".'),
      ],
    },
    {
      // success-to-positive renames the token whatever its key, so a quoted key doesn't make it manual.
      code: '<template><div :style="{ \'border-color\': \'var(--dt-color-border-success)\', \'min-width\': \'var(--dt-size-50-percent)\' }" /></template>',
      errors: [{
        messageId: 'deprecatedToken',
        data: { message: `"--dt-color-border-success" is deprecated in Dialtone 10. For border-color (any use), use "--dt-color-border-positive". Migration: success-to-positive, https://dialtone.dialpad.com/guides/migration/success-to-positive/${run('success-to-positive')}` },
      }, {
        messageId: 'deprecatedToken',
        data: { message: `"--dt-size-50-percent" is deprecated in Dialtone 10. For min-width (any use), use "--dt-layout-50-percent". Migration: size-to-layout, ${GUIDE}${run('size-to-layout')}` },
      }],
    },
    {
      // Space tokens in inset properties keep their spacing replacement, as in Stylelint.
      code: '<template><div :style="{ top: \'var(--dt-space-400)\' }" /></template>',
      errors: [{
        messageId: 'deprecatedToken',
        data: { message: `"--dt-space-400" is deprecated in Dialtone 10. For top (spacing), use "--dt-spacing-100". Migration: space-to-spacing, ${GUIDE}${run('space-to-spacing')}` },
      }],
    },
    {
      code: '<template><div style="padding: var(--dt-size-300, 4px)" /></template>',
      errors: [manualSizeError('For padding (spacing), use "--dt-spacing-50" (manual: the migration rewrites only var(--dt-…) with no spaces or fallback).')],
    },
  ],
});
