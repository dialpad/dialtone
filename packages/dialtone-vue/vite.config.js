import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { globSync } from 'glob';
import { fileURLToPath } from 'node:url';
import dts from 'vite-plugin-dts';

function _getEntries (pathPrefix, globRegex) {
  return globSync(globRegex, {
    ignore: [
      '**/*.story.vue',
      '**/*.stories.js',
      '**/*.test.js',
      'common/storybook_utils.js',
      'common/v_html.js',
      'common/mixins/keyboard_list_navigation_tester.vue',
      'components/Plugins/*',
    ],
    maxDepth: 4,
  }).reduce((entries, path) => {
    const entryName = path
      .split('/')
      .slice(-2)
      .join('/')
      .replace(`${pathPrefix}/`, '')
      .replace(/\.(vue|js)/, '')
      .replaceAll('_', '-')
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .toLowerCase();

    entries[`${pathPrefix}/${entryName}`] = path;

    return entries;
  }, {});
}

const commonEntries = _getEntries('common', 'common/*/*.{js,vue}');
const componentEntries = _getEntries('lib', 'components/*/*.{js,vue}');
const directiveEntries = _getEntries('lib', 'directives/*/*.{js,vue}');

// https://vitejs.dev/config/
export default defineConfig({
  assetsInclude: ['**/*.ftl'],
  build: {
    target: 'es2020',
    sourcemap: true,
    minify: true,
    rolldownOptions: {
      external: [
        /^@dialpad/,
        /^@tiptap\/(?!vue-3|static-renderer)/,
        /^date-fns/,
        /^libphonenumber-js/,
        /^emoji-toolkit/,
        /^overlayscrollbars/,
        /^prosemirror/,
        'regex-combined-emojis',
        'deep-equal',
        'tippy.js',
        'vue',
      ],
      output: {
        minifyInternalExports: true,
        exports: 'named',
        // CommonJS output loads external dynamic imports (the emoji data) with a lazy require, so
        // consumers whose runner can't run native import() (e.g. Jest without ESM) keep working.
        dynamicImportInCjs: false,
      },
      treeshake: true,
    },
    lib: {
      entry: {
        'dialtone-vue': './index.js',

        ...commonEntries,
        ...componentEntries,
        ...directiveEntries,

        // Shared components
        'shared/sr_only_close_button': './common/sr_only_close_button.vue',

        // Dependencies
        'node_modules/@tiptap/vue-3': './entries/tiptap-vue.js',

        // Localization
        'localization/index': './localization/index.js',
        'localization/en-US': './localization/en-US.ftl?raw',
        'localization/zh-CN': './localization/zh-CN.ftl?raw',
        'localization/nl-NL': './localization/nl-NL.ftl?raw',
        'localization/fr-FR': './localization/fr-FR.ftl?raw',
        'localization/de-DE': './localization/de-DE.ftl?raw',
        'localization/it-IT': './localization/it-IT.ftl?raw',
        'localization/ja-JP': './localization/ja-JP.ftl?raw',
        'localization/ko-KR': './localization/ko-KR.ftl?raw',
        'localization/pt-BR': './localization/pt-BR.ftl?raw',
        'localization/ru-RU': './localization/ru-RU.ftl?raw',
        'localization/es-LA': './localization/es-LA.ftl?raw',
        'localization/sv-SE': './localization/sv-SE.ftl?raw',
      },
      formats: ['es', 'cjs'],
    },
  },
  plugins: [
    vue(),
    dts({ vue: true, parallel: true, compilerOptions: { skipLibCheck: true } }),
    {
      name: 'component-type-entries',
      apply: config => Boolean(config.build?.lib),
      generateBundle () {
        // Declarations follow source paths; public barrels follow the runtime entry names.
        for (const [entry, source] of Object.entries({ ...componentEntries, ...directiveEntries })) {
          if (!entry.endsWith('/index')) continue;
          this.emitFile({
            type: 'asset',
            fileName: `${entry}.d.ts`,
            source: `export * from '../../${source}';\n`,
          });
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  test: {
    name: 'dialtone-vue',
    globals: true,
    environment: 'jsdom',
    setupFiles: './tests/setupTests.js',
    exclude: ['common/custom-emoji.test.js'],
    include: [
      './{common,components,directives,localization}/**/*.test.js',
      './.storybook/**/*.test.js',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      reportsDirectory: './coverage',
      include: [
        'components/**/*.{js,vue}',
        'common/**/*.{js,vue}',
        'directives/**/*.{js,vue}',
        'localization/**/*.{js,vue}',
      ],
      exclude: [
        '**/*.test.js',
        '**/*.story.vue',
        '**/*.stories.js',
        '**/*.config.js',
        '**/*.config.cjs',
        '**/tests/**',
        '**/node_modules/**',
        '**/dist/**',
        '**/coverage/**',
        'common/storybook_utils.js',
        'common/v_html.js',
        'common/mixins/keyboard_list_navigation_tester.vue',
        'components/Plugins/*',
        '.storybook/**',
        'storybook-static/**',
      ],
      clean: true, // clean coverage directory before running tests
      skipFull: true, // skip full coverage report
      thresholds: { // will fail the build if coverage is below these thresholds
        global: {
          branches: 80,
          functions: 70,
          lines: 85,
          statements: 85,
        },
      },
    },
  },
});
