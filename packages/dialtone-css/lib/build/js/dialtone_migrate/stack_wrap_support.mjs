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

// Finds the installed version of each package that ships DtStack, nearest first, the
// way Node resolves a bare import from `dir`, including aliases such as
// `@dialpad/dialtone-next` (keyed by install name, read by manifest name). A declared
// range in a project's own package.json is not an install, so it never counts. A
// DtStack package's own manifest counts, for runs inside its source. The walk stops
// at the repository root, so an install outside the project never stands in for one.
function installedVersions (dir) {
  const found = new Map();
  for (let current = dir; ; current = path.dirname(current)) {
    const own = readManifest(path.join(current, 'package.json'));
    for (const [installName, manifest] of [[own?.name, own], ...installedUnder(current)]) {
      if (!WRAP_SINCE[manifest?.name] || !manifest.version || found.has(installName)) continue;
      found.set(installName, { name: manifest.name, version: manifest.version });
    }
    if (fs.existsSync(path.join(current, '.git')) || path.dirname(current) === current) return found;
  }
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
 * @param {string[]} classes - the element's static classes
 * @param {string[]} styles - the text of its style and :style values
 */
export function wrapCompetitor (classes, styles) {
  const competing = classes.find(cls => COMPETING_CLASS.test(cls)) ??
    (styles.some(style => COMPETING_STYLE.test(style)) && 'a style');
  if (!competing) return null;
  return {
    supported: false,
    reason: `${competing} also sets flex-wrap and would win over the wrap prop`,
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
    result = { supported: false, reason: `${label} ${version} has no DtStack wrap prop (added in ${WRAP_SINCE[name].join('.')})`, action: VERSION_ACTION };
  }
  cache.set(resolved, result);
  return result;
}
