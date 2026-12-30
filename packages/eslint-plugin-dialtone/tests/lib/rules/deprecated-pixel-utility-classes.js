/**
 * @fileoverview Tests for deprecated-pixel-utility-classes rule.
 * @author Joshua Hynes
 */
'use strict';

const rule = require('../../../lib/rules/deprecated-pixel-utility-classes'),
  RuleTester = require('eslint').RuleTester;

const ruleTester = new RuleTester({
  languageOptions: {
    parser: require('vue-eslint-parser'),
    parserOptions: { ecmaVersion: 'latest' },
  },
});

ruleTester.run('deprecated-pixel-utility-classes', rule, {
  valid: [
    // New token-stop-based classes (with hyphen)
    { code: '<template><div class="d-h-25 d-w-100" /></template>' },
    { code: '<template><div class="d-p-100 d-m-200" /></template>' },
    { code: '<template><div class="d-mt-100 d-pl-200" /></template>' },
    { code: '<template><div class="d-g-100 d-rg-200" /></template>' },
    { code: '<template><div class="d-t-100 d-l-200" /></template>' },
    { code: '<template><div class="d-mt-n100" /></template>' },
    { code: '<template><div class="d-size-100" /></template>' },
    // Off-scale pixel-indexed classes from DLT-3330 (not deprecated — these are the target)
    { code: '<template><div class="d-w-1px d-h-2px d-size-8px" /></template>' },
    { code: '<template><div class="d-wmn-20px d-hmx-24px" /></template>' },
    { code: '<template><div class="d-wmn-0 d-w0p d-w01 foo-d-w0" /></template>' },
    // Percentage classes (not deprecated)
    { code: '<template><div class="d-h100p d-w50p" /></template>' },
    // Viewport classes (not deprecated)
    { code: '<template><div class="d-h100vh d-w100vw" /></template>' },
    { code: '<template><div class="d-h-dvh d-w-dvw" /></template>' },
    // Keyword classes (not deprecated)
    { code: '<template><div class="d-h-auto d-w-fit-content" /></template>' },
    // Character width classes (not deprecated)
    { code: '<template><div class="d-w60ch d-w75ch" /></template>' },
    // Non-utility classes
    { code: '<template><div class="d-d-flex d-fc-primary" /></template>' },
    // Logical property aliases
    { code: '<template><div class="d-mis-100 d-pbs-200" /></template>' },
    // Custom (non-Dialtone) classes that end with a legacy-looking suffix must not match.
    // `\b` treats `-` as a non-word char, so the previous regex wrongly matched inside these.
    { code: '<template><div class="foo-d-h16" /></template>' },
    { code: '<template><div class="my-d-p8 app-d-mt16" /></template>' },
    { code: '<template><div class="d-h-25 foo-d-h16" /></template>' },
  ],

  invalid: [
    // Sizing
    {
      code: '<template><div class="d-h16" /></template>',
      output: '<template><div class="d-h-25" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    {
      code: '<template><div class="d-w64" /></template>',
      output: '<template><div class="d-w-100" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    {
      code: '<template><div class="d-hmn96 d-wmx512" /></template>',
      output: '<template><div class="d-hmn-150 d-wmx-800" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Zero sizing
    {
      code: '<template><div class="d-h0 d-w0 d-hmn0 d-wmn0 d-hmx0 d-wmx0" /></template>',
      output: '<template><div class="d-h-0 d-w-0 d-hmn-0 d-wmn-0 d-hmx-0 d-wmx-0" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Margin
    {
      code: '<template><div class="d-m8" /></template>',
      output: '<template><div class="d-m-100" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    {
      code: '<template><div class="d-mt16 d-ml8" /></template>',
      output: '<template><div class="d-mt-200 d-ml-100" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Negative margin
    {
      code: '<template><div class="d-mtn8" /></template>',
      output: '<template><div class="d-mt-n100" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Negative 20 (regression: NEGATIVE_PIXELS must include 20 since NEGATIVE_SPACING_MAP does)
    {
      code: '<template><div class="d-mn20 d-tn20" /></template>',
      output: '<template><div class="d-m-n250 d-t-n250" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Padding
    {
      code: '<template><div class="d-p8 d-pt16" /></template>',
      output: '<template><div class="d-p-100 d-pt-200" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Gap
    {
      code: '<template><div class="d-g8 d-rg16" /></template>',
      output: '<template><div class="d-g-100 d-rg-200" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Position
    {
      code: '<template><div class="d-t8 d-l16" /></template>',
      output: '<template><div class="d-t-100 d-l-200" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Negative position
    {
      code: '<template><div class="d-tn8" /></template>',
      output: '<template><div class="d-t-n100" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Mixed old and new (only old is rewritten)
    {
      code: '<template><div class="d-h-25 d-p8" /></template>',
      output: '<template><div class="d-h-25 d-p-100" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Off-scale small-value sizing classes (DLT-3330 targets these — autofix uses Npx suffix)
    {
      code: '<template><div class="d-w1" /></template>',
      output: '<template><div class="d-w-1px" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    {
      code: '<template><div class="d-h2" /></template>',
      output: '<template><div class="d-h-2px" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    {
      code: '<template><div class="d-hmn8" /></template>',
      output: '<template><div class="d-hmn-8px" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    {
      code: '<template><div class="d-wmx20" /></template>',
      output: '<template><div class="d-wmx-20px" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    {
      code: '<template><div class="d-h24 d-w24" /></template>',
      output: '<template><div class="d-h-24px d-w-24px" /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Unquoted attribute (HTML5 valid, vue-eslint-parser accepts). Autofix must not add quotes.
    {
      code: '<template><div class=d-h16 /></template>',
      output: '<template><div class=d-h-25 /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Single-quoted attribute — preserves single quotes.
    {
      code: '<template><div class=\'d-p8\' /></template>',
      output: '<template><div class=\'d-p-100\' /></template>',
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    // Large spacing values (96px, 128px) — deprecated but no token-stop equivalent in the
    // spacing scale. Detected so consumers know to migrate manually; no autofix emitted
    // because the old SPACING_LAYOUT_MAP fallback produced d-mt-150 (~12px) instead of
    // a layout-backed class, silently regressing 96px/128px to 12px/16px.
    {
      code: '<template><div class="d-mt96" /></template>',
      output: null,
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    {
      code: '<template><div class="d-pt128" /></template>',
      output: null,
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
    {
      code: '<template><div class="d-t96" /></template>',
      output: null,
      errors: [{ messageId: 'deprecatedPixelClass' }],
    },
  ],
});
