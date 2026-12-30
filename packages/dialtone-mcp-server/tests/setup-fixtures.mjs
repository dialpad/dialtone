// Throwaway apps with stub Dialtone packages, small enough that each test builds its own.
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export function write (path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
}

/** A temp checkout (real path) holding the given files; `.git` unless told otherwise. */
export function tempRepo (t, files = {}, { git = true } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'dt-setup-')));
  t.after(() => import('node:fs').then(({ rmSync }) => rmSync(root, { recursive: true, force: true })));
  if (git) mkdirSync(join(root, '.git'));
  for (const [path, content] of Object.entries(files)) write(join(root, path), content);
  return root;
}

const DATASETS = {
  components: [],
  utilities: {},
  tokens: {},
  icons: { categories: {} },
};

/** node_modules files of an installed umbrella at `version`, with its icons package. */
export function umbrellaFiles (version, prefix = '') {
  const at = `${prefix}node_modules/@dialpad/dialtone`;
  return {
    [`${at}/package.json`]: {
      name: '@dialpad/dialtone',
      version,
      exports: { './*': './dist/*' },
      dependencies: { '@dialpad/dialtone-icons': '9.0.0' },
    },
    [`${at}/dist/vue3/component-documentation.json`]: DATASETS.components,
    [`${at}/dist/css/dialtone-docs.json`]: DATASETS.utilities,
    [`${at}/dist/css/tokens-docs.json`]: DATASETS.tokens,
    ...iconsFiles('9.0.0', prefix),
  };
}

export function iconsFiles (version, prefix = '') {
  const at = `${prefix}node_modules/@dialpad/dialtone-icons`;
  return {
    [`${at}/package.json`]: { name: '@dialpad/dialtone-icons', version, exports: { './*': './*' } },
    [`${at}/keywords-icons.json`]: DATASETS.icons,
  };
}

export function vueFiles (version, prefix = '') {
  const at = `${prefix}node_modules/@dialpad/dialtone-vue`;
  return {
    [`${at}/package.json`]: { name: '@dialpad/dialtone-vue', version, exports: { './*': './*' } },
    [`${at}/component-documentation.json`]: DATASETS.components,
  };
}

export function cssFiles (version, prefix = '') {
  const at = `${prefix}node_modules/@dialpad/dialtone-css`;
  return {
    [`${at}/package.json`]: { name: '@dialpad/dialtone-css', version, exports: { './*': './*' } },
    [`${at}/lib/dist/dialtone-docs.json`]: DATASETS.utilities,
    [`${at}/lib/dist/tokens-docs.json`]: DATASETS.tokens,
  };
}

export const manifest = (devDependencies) => ({ name: 'app', version: '1.0.0', devDependencies });
