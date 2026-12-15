import fs from 'node:fs';
import path from 'node:path';

// DtStack's `wrap` prop first shipped in these releases.
const WRAP_SINCE = {
  '@dialpad/dialtone': [10, 6, 0],
  '@dialpad/dialtone-vue': [4, 4, 0],
};
const PACKAGES = Object.keys(WRAP_SINCE);

function readManifest (file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function hasWrap (version, since) {
  const match = /^(\d+)\.(\d+)\.(\d+)(-)?/.exec(version ?? '');
  if (!match) return false;
  for (let index = 0; index < 3; index++) {
    const difference = Number(match[index + 1]) - since[index];
    if (difference) return difference > 0;
  }
  // A prerelease of the first release with the prop predates it.
  return !match[4];
}

function installedUnder (dir) {
  const scope = path.join(dir, 'node_modules', '@dialpad');
  let entries = [];
  try {
    entries = fs.readdirSync(scope);
  } catch { /* no @dialpad installs here */ }
  return entries.map(entry => [`@dialpad/${entry}`, readManifest(path.join(scope, entry, 'package.json'))]);
}

const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies'];
const ALIAS_SPEC = new RegExp(`^npm:(${PACKAGES.map(name => name.replace('/', '\\/')).join('|')})@`);

// npm aliases of a DtStack package a manifest declares, such as
// "dialtone-legacy": "npm:@dialpad/dialtone@9": [[alias, package], ...].
function aliasesIn (manifest) {
  return DEPENDENCY_FIELDS.flatMap(field => Object.entries(manifest?.[field] ?? {}))
    .flatMap(([alias, spec]) => {
      const match = ALIAS_SPEC.exec(spec);
      return match ? [[alias, match[1]]] : [];
    });
}

// Finds the installed version of each package that ships DtStack, nearest first, the
// way Node resolves a bare import from `dir`: every install under node_modules/@dialpad
// (aliases such as @dialpad/dialtone-next included, read by manifest name) and every npm
// alias a package.json on the way declares. A declared alias with no install counts as
// an unknown version. A declared range is not an install, so it never counts. A DtStack
// package's own manifest counts, for runs inside its source. The walk stops at the
// repository root, so an install outside the project never stands in for one.
function installedVersions (dir) {
  const found = new Map();
  const declared = new Map();
  for (let current = dir; ; current = path.dirname(current)) {
    const own = readManifest(path.join(current, 'package.json'));
    for (const [alias, name] of aliasesIn(own)) if (!declared.has(alias)) declared.set(alias, name);
    const aliased = [...declared.keys()].map(alias =>
      [alias, readManifest(path.join(current, 'node_modules', alias, 'package.json'))]);
    for (const [installName, manifest] of [[own?.name, own], ...installedUnder(current), ...aliased]) {
      if (!WRAP_SINCE[manifest?.name] || !manifest.version || found.has(installName)) continue;
      found.set(installName, { name: manifest.name, version: manifest.version });
    }
    if (fs.existsSync(path.join(current, '.git')) || path.dirname(current) === current) break;
  }
  for (const [alias, name] of declared) if (!found.has(alias)) found.set(alias, { name, version: null });
  return found;
}

const VERSION_ACTION = 'Use the wrap prop once your DtStack has it.';
// d-fw-wrap is !important and the prop's d-stack--wrap is not, so a flex-flow class,
// a responsive flex-wrap class or a style that sets flex-wrap would win over the prop.
// Font-family d-ff-* and font-weight d-fw-* classes share the prefixes; they don't count.
const COMPETING_CLASS = new RegExp([
  /^[\w-]+:d-fw-(?:wrap-reverse|nowrap|unset)$/.source,
  /^(?:[\w-]+:)?d-ff-(?:row|column)-/.source,
  /^(?:[\w-]+:)?d-f-flow-unset$/.source,
].join('|'));
const COMPETING_STYLE = /flex-?(?:wrap|flow)/i;

/**
 * Why replacing d-fw-wrap with the wrap prop could change what renders, or null.
 * Bindings can't be read, so any :style binding counts, and so does a competing class
 * in any quoted string of a :class binding.
 * @param {{ classes: string[], styles: string[], styleBindings: string[], classBindings: string[] }} element -
 *   static classes, static style values, and the expression text of :style and :class bindings
 */
export function wrapCompetitor ({ classes, styles, styleBindings, classBindings }) {
  const boundClasses = classBindings.flatMap(binding =>
    [...binding.matchAll(/(['"`])(.*?)\1/g)].flatMap(match => match[2].split(/\s+/)));
  const competing = [...classes, ...boundClasses].find(cls => COMPETING_CLASS.test(cls)) ||
    (styleBindings.length ? 'a :style binding' : null) ||
    (styles.some(style => COMPETING_STYLE.test(style)) ? 'a style' : null);
  if (!competing) return null;
  return {
    supported: false,
    reason: `${competing} can set flex-wrap and would win over the wrap prop`,
    action: 'Reconcile the flex-wrap values, then use the wrap prop.',
  };
}

const cache = new Map();

/**
 * Whether DtStack, as installed for files in `dir`, has the `wrap` prop. Every
 * installed DtStack package must have it, since a file may import from either.
 * @returns {{ supported: boolean, reason?: string, action?: string }}
 */
export function stackWrapSupport (dir) {
  const resolved = path.resolve(dir);
  if (cache.has(resolved)) return cache.get(resolved);
  const installs = [...installedVersions(resolved)];
  const old = installs.find(([, { name, version }]) => !hasWrap(version, WRAP_SINCE[name]));
  let result = { supported: true };
  if (!installs.length) {
    result = { supported: false, reason: `no installed ${PACKAGES.join(' or ')} found from ${resolved}`, action: VERSION_ACTION };
  } else if (old) {
    const [installName, { name, version }] = old;
    const label = installName === name ? name : `${installName} (${name})`;
    const reason = version
      ? `${label} ${version} has no DtStack wrap prop (added in ${WRAP_SINCE[name].join('.')})`
      : `${label} is declared but not installed, so its version is unknown`;
    result = { supported: false, reason, action: VERSION_ACTION };
  }
  cache.set(resolved, result);
  return result;
}
