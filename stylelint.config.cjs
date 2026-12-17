module.exports = {
  ignoreFiles: [
    '**/node_modules',
    '**/dist/**/*',
    'docs/.vuepress/**/*',
    'docs/assets/css/**/*',
    'docs/assets/fonts/**/*',
    '**/*.js',
    '**/*.cjs',
    '**/*.vue',
    '**/*.md',
  ],
  extends: [
    'stylelint-config-standard',
    'stylelint-config-rational-order',
    'stylelint-config-recommended-less',
  ],
  plugins: [
    'stylelint-less',
    'stylelint-no-px',
    '@dialpad/stylelint-plugin-dialtone',
  ],
  fix: true,
  customSyntax: 'postcss-less',
  rules: {
    'at-rule-no-unknown': [
      true,
      {
        ignoreAtRules: ['/^ff-/'],
      },
    ],
    'media-feature-range-notation': null,
    'property-no-unknown': null,
    'function-no-unknown': null,
    'import-notation': null,
    'at-rule-prelude-no-invalid': null, // disable for LESS @import syntax
    'declaration-property-value-no-unknown': null, // disable for LESS escaped strings and calculations

    'no-descending-specificity': null, // turn off for now, descending cases could be fixed on the last refactoring
    'function-calc-no-unspaced-operator': null, // otherwise it will be an error during build
    'alpha-value-notation': 'number',
    'hue-degree-notation': null,

    // override stylelint-config-standard rules
    'color-function-notation': null,
    'color-function-alias-notation': null,
    'custom-media-pattern': null,
    'custom-property-pattern': null,
    'media-feature-name-no-vendor-prefix': null,
    'property-no-vendor-prefix': null,
    'selector-class-pattern': null,
    'selector-no-vendor-prefix': null,
    'value-keyword-case': null,
    'value-no-vendor-prefix': null,
    'length-zero-no-unit': true,
    'declaration-block-no-redundant-longhand-properties': [
      true,
      {
        ignoreShorthands: ['/grid/'],
      },
    ],
    'block-no-redundant-nested-style-rules': null,
    'container-name-pattern': null,
    'layer-name-pattern': null,
    'lightness-notation': null,
    'at-rule-descriptor-no-unknown': null,
    'at-rule-descriptor-value-no-unknown': null,
    'at-rule-no-deprecated': null,
    'declaration-property-value-keyword-no-deprecated': null,
    'media-type-no-deprecated': null,
    'nesting-selector-no-missing-scoping-root': null,
    'no-invalid-position-declaration': null,
    'property-no-deprecated': null,
    'syntax-string-no-invalid': null,
    'less/color-no-invalid-hex': null,
    'less/no-duplicate-variables': null,
    'meowtec/no-px': [
      true,
      {
        message: 'Use dialtone tokens such as padding: var(--dt-spacing-100), inline-size: var(--dt-layout-600) or ' +
        'line-height: var(--dt-font-line-height-300) rather than directly setting px. See https://dialtone.dialpad.com/tokens/',
      },
    ],

    // dialtone plugin rules
    '@dialpad/stylelint-plugin-dialtone/no-deprecated-size-tokens': [true, { severity: 'warning', includeSpaceTokens: false }],
    '@dialpad/stylelint-plugin-dialtone/no-deprecated-space-tokens': [true, { severity: 'warning' }],
    'csstools/use-logical': 'always',
  },
};
