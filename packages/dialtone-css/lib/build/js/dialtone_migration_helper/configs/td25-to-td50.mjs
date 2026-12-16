// Migration: removed `--td25` token and `.d-t-delay25` utility → `--td50` / `.d-t-delay50`.
//
// 25 ms has no replacement stop, so 50 ms is the nearest one. The delay changes.

// Left edge: the previous character must not be a name character, so `--my-td25`
// and `my-d-t-delay25` are left alone.
const START = '(?<![A-Za-z0-9_-])';

// Right edge: the next character must not continue the name, so `--td250`,
// `--td25-custom` and `d-t-delay25x` are left alone.
const END = '(?![A-Za-z0-9_-])';

export default {
  description:
    'Replaces the removed --td25 token and .d-t-delay25 utility. The delay changes from 25 ms to 50 ms.\n' +
    '- var(--td25) → var(--td50)\n' +
    '- d-t-delay25 → d-t-delay50\n',
  patterns: ['**/*.{css,less,scss,sass,styl,html,vue,md,js,ts,jsx,tsx}'],
  globbyConfig: {
    ignore: ['**/dialtone_migration_helper/tests/**'],
  },
  expressions: [
    {
      from: new RegExp(`${START}--td25${END}`, 'g'),
      to: '--td50',
    },
    {
      from: new RegExp(`${START}d-t-delay25${END}`, 'g'),
      to: 'd-t-delay50',
    },
  ],
};
