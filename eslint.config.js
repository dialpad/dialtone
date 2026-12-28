import js from '@eslint/js';
import json from 'eslint-plugin-json';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    plugins: {
      json,
    },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
    rules: {
      camelcase: ['error', {
        properties: 'never', // Ignore snake_case in JSON properties, which are often params.
        allow: ['^opt_'], // Allow opt_varname arguments.
      }],
      'comma-dangle': ['error', 'always-multiline'],
      'max-len': ['error', {
        code: 120,
        tabWidth: 2,
        ignoreComments: true,
        ignoreStrings: true,
        ignoreTemplateLiterals: true,
      }],
      'prefer-promise-reject-errors': ['error', {
        allowEmptyReject: true,
      }],
      'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }],
      quotes: ['error', 'single', { allowTemplateLiterals: true }],
      complexity: ['warn', 8],
    },
  },
  {
    files: ['**/*.json'],
    plugins: {
      json,
    },
    processor: 'json/json',
    rules: {
      'json/*': 'error',
    },
  },
  {
    ignores: [
      'dist',
      'node_modules',
      '**/common/emoji/index.js',
      'packages/dialtone-vue/index.js',
      '**/common/storybook_utils.js',
      '**/components/emoji/emoji.test.js',
      '**/components/emoji_text_wrapper/emoji_text_wrapper.test.js',
      '**/components/icon/icon_constants.js',
      '**/components/illustration/illustration_constants.js',
      'packages/language-server/sample/*',
      // dialtone-emojis build output: the generated data and the package build.
      'packages/dialtone-emojis/{data,dist}/**',
      // The Claude Design generator's output and work folders.
      'packages/dialtone-claude-design/{out,out-b,.work,.work-b,release,render/.build}/**',
    ],
  },
  {
    // Claude Design generator code that runs in its headless browser: the render page and the functions the checks
    // pass to page.evaluate().
    files: [
      'packages/dialtone-claude-design/render/browser-*.{js,mjs}',
      'packages/dialtone-claude-design/{theme-check,check-cards,check,host-check}.mjs',
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  },
];
