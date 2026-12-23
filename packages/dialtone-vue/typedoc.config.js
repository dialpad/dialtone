// You can see all available options here https://typedoc.org/guides/options/ or via `pnpm exec typedoc --help`

export default {
  entryPoints: ['common/*/index.js', 'components/Datepicker/FormatUtils.js'],

  // Non-public modules should be added here.
  exclude: [
    '**/*.test.js',
    'common/storybook_utils.js',
    'common/v_html.js',
    'common/mixins',
    'common/composables',
  ],
  out: 'functions/generated',
  githubPages: false,
  name: 'Date and Time',
  hideBreadcrumbs: true,
  hidePageHeader: true,
  entryPointStrategy: 'expand',
};
