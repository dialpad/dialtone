/**
 * @fileoverview Tests for deprecated-accessible-name-props rule.
 */
'use strict';

const rule = require('../../../lib/rules/deprecated-accessible-name-props'),
  RuleTester = require('eslint').RuleTester;

const ruleTester = new RuleTester({
  languageOptions: {
    parser: require('vue-eslint-parser'),
    ecmaVersion: 'latest',
  },
});

const error = (oldProp, component, newProp) => ({
  message: `${oldProp} on <${component}> is deprecated. Use ${newProp} instead.`,
});

ruleTester.run('deprecated-accessible-name-props', rule, {
  valid: [
    { code: '<template><dt-tab aria-label="Settings">x</dt-tab></template>' },
    { code: '<template><dt-collapsible aria-labelledby="heading">x</dt-collapsible></template>' },
    // label is visible text on these, not deprecated.
    { code: '<template><dt-input label="Name" /></template>' },
    { code: '<template><dt-breadcrumb-item label="Home" /></template>' },
    // An inherited object key isn't a deprecated prop.
    { code: '<template><dt-tab constructor="x" to-string="y">x</dt-tab></template>' },
    // .prop sets a DOM property on the root element, not the component's label prop.
    { code: '<template><dt-tab :label.prop="name">x</dt-tab></template>' },
    // The fixes' own output is clean, so a second pass changes nothing.
    { code: '<template><dt-tab :aria-label="label">x</dt-tab><dt-collapsible ariaLabelledby="h">y</dt-collapsible></template>' },
  ],

  invalid: [
    {
      code: '<template><dt-segmented-control-item label="Grid view">x</dt-segmented-control-item></template>',
      output: '<template><dt-segmented-control-item aria-label="Grid view">x</dt-segmented-control-item></template>',
      errors: [error('label', 'dt-segmented-control-item', 'aria-label')],
    },
    {
      code: '<template><DtTab :label="name">x</DtTab></template>',
      output: '<template><DtTab :aria-label="name">x</DtTab></template>',
      errors: [error('label', 'dt-tab', 'aria-label')],
    },
    {
      code: '<template><dt-collapsible ariaLabelledBy="heading">x</dt-collapsible></template>',
      output: '<template><dt-collapsible ariaLabelledby="heading">x</dt-collapsible></template>',
      errors: [error('ariaLabelledBy', 'dt-collapsible', 'ariaLabelledby')],
    },
    {
      code: '<template><dt-collapsible :aria-labelled-by="id">x</dt-collapsible></template>',
      output: '<template><dt-collapsible :aria-labelledby="id">x</dt-collapsible></template>',
      errors: [error('aria-labelled-by', 'dt-collapsible', 'aria-labelledby')],
    },
    {
      // Both names: a rename would pass aria-label twice, so it reports without a fix.
      code: '<template><dt-tab-group label="Old" aria-label="New">x</dt-tab-group></template>',
      output: null,
      errors: [error('label', 'dt-tab-group', 'aria-label')],
    },
    {
      // Same-name shorthand binds the variable `label`; the fix keeps that variable.
      code: '<template><dt-tab :label>x</dt-tab><dt-tab v-bind:label>y</dt-tab></template>',
      output: '<template><dt-tab :aria-label="label">x</dt-tab><dt-tab v-bind:aria-label="label">y</dt-tab></template>',
      errors: [error('label', 'dt-tab', 'aria-label'), error('label', 'dt-tab', 'aria-label')],
    },
    {
      // An object or dynamic binding may already pass aria-label: a rename could change which value wins.
      code: '<template><dt-tab v-bind="attrs" label="A">x</dt-tab><dt-tab :[key]="name" label="B">y</dt-tab></template>',
      output: null,
      errors: [error('label', 'dt-tab', 'aria-label'), error('label', 'dt-tab', 'aria-label')],
    },
  ],
});
