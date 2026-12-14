// The published Dialtone this package renders and styles with: the @dialpad/dialtone and @dialpad/dialtone-icons
// tarballs npm holds for the source commit's versions, unpacked under the work folder. Their own dependencies (vue,
// Floating UI…) resolve from this workspace's install, which the commit's lockfile pins.
//
// generate.mjs fetches them and sets DIALTONE_PUBLISHED_DIR, so the render scripts it starts read the same copies.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// Unpacks name@version into <dir>/node_modules/<name> (once), and returns <dir>.
export function fetchPublished (dir, versions) {
  for (const [name, version] of Object.entries(versions)) {
    const target = path.join(dir, 'node_modules', name);
    if (fs.existsSync(path.join(target, 'package.json')) && readJson(path.join(target, 'package.json')).version === version) continue;
    fs.rmSync(target, { recursive: true, force: true });
    fs.mkdirSync(target, { recursive: true });
    const packed = execFileSync('npm', ['pack', `${name}@${version}`, '--pack-destination', dir, '--silent'], { encoding: 'utf8' });
    const tarball = path.join(dir, packed.trim().split('\n').at(-1));
    execFileSync('tar', ['-xzf', tarball, '-C', target, '--strip-components=1']);
    fs.rmSync(tarball);
  }
  return dir;
}

function packageAt (root) {
  const pkg = readJson(path.join(root, 'package.json'));
  return {
    root,
    version: pkg.version,
    exportOf: (subpath, condition) => path.join(root, pkg.exports[subpath][condition]),
  };
}

const at = (name) => {
  const dir = process.env.DIALTONE_PUBLISHED_DIR;
  if (!dir) throw new Error('DIALTONE_PUBLISHED_DIR is unset: run generate.mjs, which fetches the published packages');
  return packageAt(path.join(dir, 'node_modules', name));
};

export const dialtone = {
  get version () { return at('@dialpad/dialtone').version; },
  vueImport: () => at('@dialpad/dialtone').exportOf('./vue', 'import'),
  vueRequire: () => at('@dialpad/dialtone').exportOf('./vue', 'require'),
  documentation: () => path.join(at('@dialpad/dialtone').root, 'dist/vue3/component-documentation.json'),
  tokensCss: (theme) => path.join(at('@dialpad/dialtone').root, 'dist/tokens/css', `tokens-${theme}.css`),
  noLayersCss: () => path.join(at('@dialpad/dialtone').root, 'dist/css/no-layers/dialtone.css'),
};

export const icons = {
  get version () { return at('@dialpad/dialtone-icons').version; },
  vueImport: () => at('@dialpad/dialtone-icons').exportOf('./vue', 'import'),
  svgDir: () => path.join(at('@dialpad/dialtone-icons').root, 'dist/svg/icons'),
  keywords: () => path.join(at('@dialpad/dialtone-icons').root, 'dist/keywords-icons.json'),
};

// Resolves packages as the published umbrella does, so code loaded beside it (the Combinator bundle) gets the same
// icons, and the same vue from the workspace.
export const publishedRequire = () => createRequire(path.join(at('@dialpad/dialtone').root, 'package.json'));
