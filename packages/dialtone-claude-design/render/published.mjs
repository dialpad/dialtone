// The published Dialtone this package renders and styles with: the @dialpad/dialtone tarball npm holds for the source
// commit's version, and the @dialpad packages its components import at runtime (icons, emojis) at the versions it pins,
// unpacked under the work folder. Their other dependencies (vue, Floating UI…) resolve from this workspace's install,
// which the commit's lockfile pins.
//
// generate.mjs fetches them and sets DIALTONE_PUBLISHED_DIR, so the render scripts it starts read the same copies.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

// The public registry, whatever a local .npmrc says (a GitHub Packages scope, a mirror).
const REGISTRY = 'https://registry.npmjs.org/';
// The @dialpad packages the umbrella's components import at runtime, fetched at its pins.
const RUNTIME_DEPENDENCIES = ['@dialpad/dialtone-icons', '@dialpad/dialtone-emojis'];

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
// npm prefers a scope's registry (@dialpad:registry) to --registry, so both are set.
const npm = (...args) => execFileSync('npm', [...args, '--registry', REGISTRY, `--@dialpad:registry=${REGISTRY}`], { encoding: 'utf8' }).trim();

// Unpacks name@version into <dir>/node_modules/<name> after checking the tarball against the registry's integrity, and
// returns { name, version, integrity }.
function fetchOne (dir, name, version) {
  const target = path.join(dir, 'node_modules', name);
  const integrity = npm('view', `${name}@${version}`, 'dist.integrity');
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  const packed = npm('pack', `${name}@${version}`, '--pack-destination', dir, '--silent');
  const tarball = path.join(dir, packed.split('\n').at(-1));
  const got = `sha512-${crypto.createHash('sha512').update(fs.readFileSync(tarball)).digest('base64')}`;
  if (got !== integrity) {
    throw new Error(`${name}@${version}: the tarball's integrity ${got} isn't the registry's ${integrity}`);
  }
  execFileSync('tar', ['-xzf', tarball, '-C', target, '--strip-components=1']);
  fs.rmSync(tarball);
  return { name, version, integrity };
}

// Fetches @dialpad/dialtone@version and its runtime @dialpad dependencies into <dir>; returns what it fetched.
export function fetchPublished (dir, version) {
  fs.mkdirSync(dir, { recursive: true });
  const umbrella = fetchOne(dir, '@dialpad/dialtone', version);
  const pins = readJson(path.join(dir, 'node_modules/@dialpad/dialtone/package.json')).dependencies;
  return [umbrella, ...RUNTIME_DEPENDENCIES.map(name => fetchOne(dir, name, pins[name]))];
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
