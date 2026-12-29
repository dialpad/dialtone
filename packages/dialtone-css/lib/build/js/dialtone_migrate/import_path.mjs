// Which module a migration should import DtStack or DtText from. A path is only
// returned when the app already imports the component that way, or the installed
// package has it; otherwise the answer is null and the caller leaves the file alone.

import fs from 'node:fs';
import path from 'node:path';

const PACKAGES = '@dialpad/dialtone(?:-vue|-next)?';
const SOURCE_FILE = /\.(?:vue|[cm]?[jt]sx?)$/;
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'build', 'coverage', '.git', '.nuxt', '.output']);
// `import …clause… from 'specifier'`; type-only imports bind nothing at run time.
const IMPORT = /^[ \t]*import\s+(?!type[\s{])([^'";]*?)\s*\bfrom\s*['"]([^'"]+)['"]/gm;
const COMMENTS = /\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|^[ \t]*\/\/.*$/gm;

const evidenceByRoot = new Map();

function readJson (file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function ancestors (dir) {
  const parent = path.dirname(dir);
  return parent === dir ? [dir] : [dir, ...ancestors(parent)];
}

// npm aliases of the Dialtone packages that a manifest declares.
function aliasesIn (manifest) {
  return ['dependencies', 'devDependencies', 'peerDependencies']
    .flatMap(field => Object.entries(manifest?.[field] ?? {}))
    .filter(([, spec]) => new RegExp(`^npm:${PACKAGES}(?:@|$)`).test(spec))
    .map(([name]) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}

function parseImports (source) {
  return [...source.replace(COMMENTS, '').matchAll(IMPORT)].map(([, clause, specifier]) => ({
    specifier,
    named: (/\{([^}]*)\}/.exec(clause)?.[1] ?? '').split(',').map(name => name.trim()),
  }));
}

// The same Dialtone entry point, pointed at `component`, or null for other imports.
// The bundle's bare entry exports nothing, so it is not evidence.
function sameStyle (specifier, component, aliases) {
  const names = [PACKAGES, ...aliases].join('|');
  const match = new RegExp(`^(${names})(\\/vue3?)?(\\/lib\\/[\\w-]+)?$`).exec(specifier);
  if (!match) return null;
  const [, name, entry = '', lib] = match;
  if (name === '@dialpad/dialtone' && !entry) return null;
  return lib ? `${name}${entry}/lib/${component.slice(2).toLowerCase()}` : `${name}${entry}`;
}

// The imports in every source file of the app at `root`, not counting packages
// nested inside it, which resolve their own dependencies.
function appImports (root) {
  if (evidenceByRoot.has(root)) return evidenceByRoot.get(root);
  const imports = [];
  const walk = dir => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    if (dir !== root && entries.some(entry => entry.name === 'package.json')) return;
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name)) walk(full);
      else if (entry.isFile() && SOURCE_FILE.test(entry.name)) imports.push(...parseImports(fs.readFileSync(full, 'utf8')));
    }
  };
  walk(root);
  evidenceByRoot.set(root, imports);
  return imports;
}

function exportTarget (exports, subpath) {
  if (typeof exports === 'string') return subpath === '.' ? exports : null;
  const pattern = Object.keys(exports)
    .filter(key => key.includes('*') && subpath.startsWith(key.split('*')[0]) && subpath.endsWith(key.split('*')[1]))
    .sort((a, b) => b.length - a.length)[0];
  let target = exports[subpath] ?? (subpath === '.' && !Object.keys(exports)[0].startsWith('.') ? exports : exports[pattern]);
  while (target && typeof target === 'object') target = target.import ?? target.default ?? target.require;
  if (!target || exports[subpath]) return target ?? null;
  const [before, after] = pattern.split('*');
  return target.replace('*', subpath.slice(before.length, subpath.length - after.length));
}

// Whether the installed package a file in `dir` would reach has this entry point.
function resolves (specifier, dir) {
  const parts = specifier.split('/');
  const name = parts.splice(0, specifier.startsWith('@') ? 2 : 1).join('/');
  for (const current of ancestors(dir)) {
    const home = path.join(current, 'node_modules', name);
    const manifest = readJson(path.join(home, 'package.json'));
    if (!manifest) continue;
    if (!manifest.exports) return false;
    const target = exportTarget(manifest.exports, parts.length ? `./${parts.join('/')}` : '.');
    return Boolean(target) && fs.existsSync(path.join(home, target));
  }
  return false;
}

// The one most frequent candidate, or null on a tie or when there are none.
function majority (candidates) {
  const counts = new Map();
  for (const candidate of candidates) counts.set(candidate, (counts.get(candidate) ?? 0) + 1);
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1]);
  return first && first[1] !== second?.[1] ? first[0] : null;
}

/**
 * The specifier to import `component` from in the file at `filePath`: `packageName`
 * verbatim when given, else what this file, then this app, already uses.
 * @returns {string|null} null when it can't tell
 */
export function detectImportPath (content, { component, filePath, packageName }) {
  if (packageName) return packageName;
  const dir = filePath && path.dirname(path.resolve(filePath));
  const levels = dir ? ancestors(dir) : [];
  const root = levels.find(level => fs.existsSync(path.join(level, 'package.json')));
  const aliases = root ? aliasesIn(readJson(path.join(root, 'package.json'))) : [];
  const app = root ? appImports(root) : [];
  const explicit = app
    .filter(({ specifier, named }) => named.includes(component) && !specifier.startsWith('.'))
    .map(({ specifier }) => specifier);
  const styles = imports => imports.map(({ specifier }) => sameStyle(specifier, component, aliases)).filter(Boolean);
  const usable = candidate => explicit.includes(candidate) || (dir && resolves(candidate, dir));

  for (const candidates of [styles(parseImports(content)), explicit, styles(app)]) {
    const choice = majority(candidates.filter(usable));
    if (choice) return choice;
  }
  return null;
}

/** What to tell the author when no path could be worked out. */
export function unresolvedImportMessage (component) {
  return `Left unchanged: couldn't tell which path this app imports ${component} from. ` +
    `Rerun with --package <import path>, or --no-import if ${component} is registered globally.`;
}
