// Which icons package a file's DtIcon renders from, and which specifier reaches that
// same installed copy, so an imported icon component matches what DtIcon drew.

import fs from 'node:fs';
import path from 'node:path';
import { importMatches, scriptBlocks } from './script_blocks.mjs';

const ICONS_PACKAGE = '@dialpad/dialtone-icons';
const SOURCE_FILE = /\.(?:vue|[cm]?[jt]sx?)$/;
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'build', 'coverage', '.git', '.nuxt', '.output']);
const RE_EXPORT = new RegExp(`^export \\* from ['"]${ICONS_PACKAGE}/vue['"]|require\\(['"]${ICONS_PACKAGE}/vue['"]\\)`, 'm');
// A named import of an icon component from either package's icons entry.
const ICON_IMPORT = new RegExp(
  /import\s*\{[^}'"]*\bDtIcon[A-Z]\w*[^}'"]*\}\s*from\s*/.source +
  /['"](@[^'"]+?(?:\/dialtone-icons|\/icons)\/vue)['"]/.source,
  'g',
);

const appSpecifiers = new Map();
const nameLists = new Map();

export function exportName (name) {
  return `dt-icon-${name}`.toLowerCase()
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

function read (file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function readJson (file) {
  try {
    return JSON.parse(read(file));
  } catch {
    return null;
  }
}

function ancestors (dir) {
  const parent = path.dirname(dir);
  return parent === dir ? [dir] : [dir, ...ancestors(parent)];
}

export const packageName = specifier => specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');

// The installed package a file in `dir` would reach, by real path.
function installed (name, dir) {
  for (const current of ancestors(dir)) {
    const home = path.join(current, 'node_modules', name);
    const manifest = readJson(path.join(home, 'package.json'));
    if (manifest) return { home: fs.realpathSync(home), manifest };
  }
  return null;
}

function entryFile (found, subpath) {
  let target = found.manifest.exports?.[subpath];
  while (target && typeof target === 'object') target = target.import ?? target.default ?? target.require;
  return target ? path.join(found.home, target) : null;
}

// The nearest package.json, plus any above it that is a workspace root.
function declares (name, dir) {
  const manifests = ancestors(dir)
    .map(level => ({ level, manifest: readJson(path.join(level, 'package.json')) }))
    .filter(({ manifest }) => manifest);
  return manifests
    .filter(({ level, manifest }, index) => index === 0 || manifest.workspaces || fs.existsSync(path.join(level, 'pnpm-workspace.yaml')))
    .some(({ manifest }) => ['dependencies', 'devDependencies', 'peerDependencies'].some(field => manifest[field]?.[name]));
}

// The icon imports in a file's code: one in a comment or a string is not evidence.
function iconImports (content, filePath) {
  return scriptBlocks(content, filePath)
    .flatMap(block => importMatches(block.code, ICON_IMPORT).map(match => match[1]));
}

// Icon imports across the app holding `dir`, not counting packages nested inside it.
function appImports (dir) {
  const root = ancestors(dir).find(level => fs.existsSync(path.join(level, 'package.json')));
  if (!root) return [];
  if (appSpecifiers.has(root)) return appSpecifiers.get(root);
  const specifiers = [];
  const walk = current => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    if (current !== root && entries.some(entry => entry.name === 'package.json')) return;
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name)) walk(full);
      else if (entry.isFile() && SOURCE_FILE.test(entry.name)) specifiers.push(...iconImports(read(full) ?? '', full));
    }
  };
  walk(root);
  appSpecifiers.set(root, specifiers);
  return specifiers;
}

const byFrequency = specifiers => [...new Set(specifiers)]
  .map(specifier => [specifier, specifiers.filter(other => other === specifier).length])
  .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))
  .map(([specifier]) => specifier);

// The icons package `specifier` would load from a file in `dir`, or null.
function reaches (specifier, dir) {
  const found = installed(packageName(specifier), dir);
  if (!found) return null;
  if (packageName(specifier) === ICONS_PACKAGE) return entryFile(found, './vue') ? found : null;
  // A bundle that copies the icons, rather than re-exporting them, is another copy.
  const entry = entryFile(found, './icons/vue');
  return entry && RE_EXPORT.test(read(entry) ?? '') ? installed(ICONS_PACKAGE, found.home) : null;
}

function readNames (copy) {
  if (!nameLists.has(copy.home)) nameLists.set(copy.home, loadNames(copy));
  return nameLists.get(copy.home);
}

function loadNames (copy) {
  const list = /export default (\[[\s\S]*\])/.exec(read(path.join(copy.home, 'dist/icons.js')) ?? '')?.[1];
  const barrel = read(entryFile(copy, './vue'));
  if (!list || !barrel) return null;
  const names = new Set(JSON.parse(list));
  return name => names.has(name) && new RegExp(`\\b${exportName(name)}\\b`).test(barrel);
}

/**
 * @param {string} filePath the file being migrated
 * @param {string} dtIconSpecifier what the file imports DtIcon from
 * @param {string} content the file's content
 * @returns {{ specifier: string, version: string, has: (name: string) => boolean,
 *   sameCopy: (specifier: string) => boolean } | { problem: string, action: string }}
 */
export function iconSource (filePath, dtIconSpecifier, content) {
  const dir = path.dirname(path.resolve(filePath));
  const dialtoneName = packageName(dtIconSpecifier);
  const dialtone = installed(dialtoneName, dir);
  const source = dialtone && installed(ICONS_PACKAGE, dialtone.home);
  if (!source) {
    return {
      problem: `${ICONS_PACKAGE} isn't installed where ${dialtoneName} can use it`,
      action: 'Install the app\'s dependencies and rerun.',
    };
  }
  const { version } = source.manifest;
  if (!entryFile(source, './vue')) {
    return {
      problem: `${ICONS_PACKAGE} ${version} has no /vue entry point`,
      action: 'Upgrade Dialtone and its icons, then rerun.',
    };
  }

  const used = [...byFrequency(iconImports(content, filePath)), ...byFrequency(appImports(dir))]
    .filter(specifier => [ICONS_PACKAGE, dialtoneName].includes(packageName(specifier)));
  const candidates = [
    ...used,
    ...(declares(ICONS_PACKAGE, dir) ? [`${ICONS_PACKAGE}/vue`] : []),
    `${dialtoneName}/icons/vue`,
  ];
  const sameCopy = candidate => reaches(candidate, dir)?.home === source.home;
  const specifier = candidates.find(sameCopy);
  const has = specifier && readNames(source);
  if (has) return { specifier, version, has, sameCopy };
  if (specifier) {
    return {
      problem: `The icon names in ${ICONS_PACKAGE} ${version} couldn't be read`,
      action: 'Reinstall or upgrade the icons package and rerun.',
    };
  }

  const other = installed(ICONS_PACKAGE, dir);
  if (other && other.home !== source.home) {
    return {
      problem: `DtIcon renders ${ICONS_PACKAGE} ${version}, but this file would import ${other.manifest.version}`,
      action: 'Make the two the same version and rerun.',
    };
  }
  return {
    problem: `This app has no import path to ${ICONS_PACKAGE} ${version}`,
    action: `Add ${ICONS_PACKAGE} ${version} to package.json dependencies and rerun.`,
  };
}
