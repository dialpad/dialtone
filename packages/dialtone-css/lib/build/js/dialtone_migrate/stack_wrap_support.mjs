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
  const levels = [];
  for (let current = dir; ; current = path.dirname(current)) {
    levels.push({ dir: current, own: readManifest(path.join(current, 'package.json')) });
    if (fs.existsSync(path.join(current, '.git')) || path.dirname(current) === current) break;
  }
  // Aliases first, from every level, so each one resolves to its nearest install.
  const declared = new Map(levels.flatMap(({ own }) => aliasesIn(own)).reverse());
  const found = new Map();
  for (const { dir: current, own } of levels) {
    const aliased = [...declared.keys()].map(alias =>
      [alias, readManifest(path.join(current, 'node_modules', alias, 'package.json'))]);
    for (const [installName, manifest] of [[own?.name, own], ...installedUnder(current), ...aliased]) {
      if (!WRAP_SINCE[manifest?.name] || !manifest.version || found.has(installName)) continue;
      found.set(installName, { name: manifest.name, version: manifest.version });
    }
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

export const SET_WRAP_BY_HAND = 'Set the wrap prop and remove d-fw-wrap manually.';

/**
 * Parses an opening tag's attributes from `start` (just after the tag name) without
 * reserializing them, or returns null when they can't be read safely.
 */
export function parseAttributes (text, start) {
  const attrs = [];
  const pattern = /\s+([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/y;
  let cursor = start;
  while (!/^\s*\/?\s*>$/.test(text.slice(cursor))) {
    pattern.lastIndex = cursor;
    const match = pattern.exec(text);
    if (!match) return null;
    attrs.push({ name: match[1], value: match[2] ?? match[3] ?? match[4], start: cursor, end: pattern.lastIndex,
      prefix: match[0].slice(0, match[0].indexOf(match[1])) });
    cursor = pattern.lastIndex;
  }
  return attrs;
}

export function propName (name) {
  return name.replace(/^(?::|\.|v-bind:|v-model:)/, '').split('.')[0];
}

/**
 * Why d-fw-wrap on a tag with these attributes can't safely become the wrap prop, and
 * what to do by hand, or null. A competing value is reported before an existing wrap,
 * since removing d-fw-wrap by hand is wrong while one competes.
 * @param {object[]} attrs - from parseAttributes
 * @param {string} classValue - the static class value
 */
export function wrapConflict (attrs, classValue) {
  if (attrs.some(attr => attr.name === 'v-bind' || attr.name.includes('['))) {
    return { reason: 'Spread or dynamic argument may set wrap or class', action: SET_WRAP_BY_HAND };
  }
  const valuesOf = name => attrs.filter(attr => name.test(attr.name)).map(attr => attr.value ?? '');
  const competitor = wrapCompetitor({
    classes: classValue.split(/\s+/),
    styles: valuesOf(/^style$/),
    styleBindings: valuesOf(/^(?::|v-bind:)style(?:\.|$)/),
    classBindings: valuesOf(/^(?::|v-bind:)class(?:\.|$)/),
  });
  if (competitor) return competitor;
  if (attrs.some(attr => propName(attr.name) === 'wrap')) {
    return { reason: 'wrap is already set alongside d-fw-wrap', action: SET_WRAP_BY_HAND };
  }
  return null;
}

// Why replacing d-fw-wrap with the wrap prop could change what renders, or null.
// Bindings can't be read, so any :style binding counts, and so does a competing class
// in any quoted string of a :class binding.
function wrapCompetitor ({ classes, styles, styleBindings, classBindings }) {
  const boundClasses = classBindings.flatMap(binding =>
    [...binding.matchAll(/(['"`])([\s\S]*?)\1/g)].flatMap(match => match[2].split(/\s+/)));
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
