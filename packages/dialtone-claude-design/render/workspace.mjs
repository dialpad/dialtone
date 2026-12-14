// The Dialtone build this package renders with: the umbrella package's dist/ (built by `nx run dialtone:build`) and
// the icons package, both from the workspace this package sits in. They come from the commit that is checked out, so
// the generator renders the same commit it reads.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const WORKSPACE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ICONS_ROOT = path.join(WORKSPACE_ROOT, 'packages/dialtone-icons');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const exportOf = (root, subpath, condition) => path.join(root, readJson(path.join(root, 'package.json')).exports[subpath][condition]);

function built (file) {
  if (!fs.existsSync(file)) throw new Error(`${path.relative(WORKSPACE_ROOT, file)} is missing: run pnpm nx run dialtone:build first`);
  return file;
}

export const dialtone = {
  version: readJson(path.join(WORKSPACE_ROOT, 'package.json')).version,
  vueImport: () => built(exportOf(WORKSPACE_ROOT, './vue', 'import')),
  vueRequire: () => built(exportOf(WORKSPACE_ROOT, './vue', 'require')),
  documentation: () => built(path.join(WORKSPACE_ROOT, 'dist/vue3/component-documentation.json')),
};

export const icons = {
  version: readJson(path.join(ICONS_ROOT, 'package.json')).version,
  vueImport: () => built(exportOf(ICONS_ROOT, './vue', 'import')),
  vueRequire: () => built(exportOf(ICONS_ROOT, './vue', 'require')),
  svgDir: () => built(path.join(ICONS_ROOT, 'dist/svg/icons')),
  keywords: () => built(path.join(ICONS_ROOT, 'dist/keywords-icons.json')),
};

// Resolves packages as the umbrella package does, so code loaded beside Dialtone's build (the Combinator bundle) gets
// the same vue and icons.
export const workspaceRequire = createRequire(path.join(WORKSPACE_ROOT, 'package.json'));
