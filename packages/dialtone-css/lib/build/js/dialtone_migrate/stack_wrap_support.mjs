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

const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
const ALIAS_SPEC = new RegExp(`^npm:(${PACKAGES.map(name => name.replace('/', '\\/')).join('|')})(?:@(.*))?$`);

// The DtStack packages a manifest declares, by the folder name they install under:
// [{ key, name, range }], where an npm alias such as "dialtone-legacy":
// "npm:@dialpad/dialtone@9" has key dialtone-legacy, and a range of null when it has none.
function declaredIn (manifest) {
  const declared = new Map();
  for (const [key, spec] of DEPENDENCY_FIELDS.flatMap(field => Object.entries(manifest?.[field] ?? {}))) {
    if (typeof spec !== 'string' || declared.has(key)) continue;
    const alias = ALIAS_SPEC.exec(spec);
    if (alias) declared.set(key, { key, name: alias[1], range: alias[2] ?? null });
    else if (WRAP_SINCE[key]) declared.set(key, { key, name: key, range: spec });
  }
  return [...declared.values()];
}

// The leading major of a plain range such as ^9.92.0, ~10.6 or 10.16.0, or null.
function rangeMajor (range) {
  const match = /^[\^~=v]*(\d+)(?:\.(?:\d+|x|\*)){0,2}(?:-[\w.-]+)?$/.exec(range.trim());
  return match ? Number(match[1]) : null;
}

const major = version => Number(/^\d+/.exec(version)?.[0]);

// The installed packages a bare import from levels[0] can reach, by folder name, nearest
// first as Node resolves them: every node_modules/@dialpad entry and every npm alias a
// package.json on the way declares. The walk goes to the filesystem root, past any
// repository or worktree root, since Node's resolution does.
function reachableInstalls (levels) {
  const aliases = new Set(levels.flatMap(({ own }) => declaredIn(own).map(({ key }) => key)));
  const found = new Map();
  levels.forEach(({ dir }, index) => {
    let scoped = [];
    try {
      scoped = fs.readdirSync(path.join(dir, 'node_modules', '@dialpad')).map(entry => `@dialpad/${entry}`);
    } catch { /* no @dialpad installs here */ }
    for (const key of new Set([...scoped, ...aliases])) {
      const manifest = readManifest(path.join(dir, 'node_modules', key, 'package.json'));
      if (manifest && !found.has(key)) found.set(key, { name: manifest.name, version: manifest.version, dir, index });
    }
  });
  return found;
}

const label = (key, name) => key === name ? name : `${key} (${name})`;
const versionOf = (key, install) => ({ label: label(key, install.name), ...install });

// The install that a declaration in `where` (at walk level `deciding`) counts, or { reason }.
function declaredInstall ({ key, name, range }, install, where, deciding) {
  const declaredAs = `${label(key, name)} is declared`;
  if (range === null) return { reason: `${declaredAs} in ${where} with no version range, so its version is unknown` };
  if (install?.name !== name || !install.version) {
    return { reason: `${declaredAs} as ${range} in ${where} but not installed, so its version is unknown` };
  }
  if (install.index > deciding && rangeMajor(range) !== major(install.version)) {
    return {
      reason: `${declaredAs} as ${range} in ${where}, and the install farther up, ` +
        `${install.version} in ${install.dir}, doesn't match it`,
    };
  }
  return { version: versionOf(key, install) };
}

// The DtStack versions a file in `dir` can import, as [{ label, name, version, dir }], or
// { reason } when one can't be known. The nearest package.json that declares a DtStack
// package decides: what it declares must be installed beside it, or farther up on the
// same major as the declared range. Any other DtStack install a file could reach counts
// too. A DtStack package's own manifest counts, for runs inside its source.
function importableVersions (dir) {
  const levels = [];
  for (let current = dir; ; current = path.dirname(current)) {
    levels.push({ dir: current, own: readManifest(path.join(current, 'package.json')) });
    if (path.dirname(current) === current) break;
  }
  const deciding = levels.findIndex(({ own }) => WRAP_SINCE[own?.name] || declaredIn(own).length);
  if (deciding === -1) return { reason: `no package.json from ${dir} up declares ${PACKAGES.join(' or ')}` };
  const { dir: declaringDir, own } = levels[deciding];
  const installs = reachableInstalls(levels);
  const versions = WRAP_SINCE[own.name] ? [versionOf(own.name, { ...own, dir: declaringDir })] : [];
  const declared = declaredIn(own);
  for (const entry of declared) {
    const { reason, version } = declaredInstall(entry, installs.get(entry.key), path.join(declaringDir, 'package.json'), deciding);
    if (reason) return { reason };
    versions.push(version);
  }
  const counted = new Set([own.name, ...declared.map(({ key }) => key)]);
  for (const [key, install] of installs) {
    if (WRAP_SINCE[install.name] && install.version && !counted.has(key)) versions.push(versionOf(key, install));
  }
  return { versions };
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
// Template-engine syntax outside .vue files can make a class or style conditional.
const TEMPLATE_SYNTAX = /\{\{|\{%|\{#|<%|\$\{/;

export const SET_WRAP_BY_HAND = 'Set the wrap prop and remove d-fw-wrap manually.';
const RECONCILE = 'Reconcile the flex-wrap values, then use the wrap prop.';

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

function propName (name) {
  return name.replace(/^(?::|\.|v-bind:|v-model:)/, '').split('.')[0];
}

const QUOTES = '\'"`';

/**
 * The class strings in a :class expression made only of quoted strings, objects with
 * quoted keys and arrays of those, or null when it holds anything else, such as an
 * identifier, a conditional or an interpolated template string.
 */
export function readableClasses (expression) {
  const classes = [];
  let index = 0;
  const space = () => { while (/\s/.test(expression[index] ?? '')) index++; };
  const stringEnd = from => {
    for (let at = from + 1; at < expression.length; at++) {
      if (expression[at] === '\\') at++;
      else if (expression[at] === expression[from]) return at;
    }
    return -1;
  };
  const string = () => {
    if (!QUOTES.includes(expression[index] || '-')) return null;
    const end = stringEnd(index);
    const text = expression.slice(index + 1, end);
    if (end === -1 || text.includes('\\') || (expression[index] === '`' && text.includes('${'))) return null;
    index = end + 1;
    return text;
  };
  // An object value is any expression; skip it to the next , or } at its own depth.
  const skipValue = () => {
    for (let depth = 0; index < expression.length; index++) {
      const char = expression[index];
      if (QUOTES.includes(char)) {
        index = stringEnd(index);
        if (index === -1) return false;
      } else if ('([{'.includes(char)) depth++;
      else if (')]}'.includes(char) && depth) depth--;
      else if ((char === '}' || char === ',') && !depth) return true;
    }
    return false;
  };
  const value = () => {
    space();
    const open = expression[index];
    if (open === '[' || open === '{') {
      const close = open === '[' ? ']' : '}';
      for (index++, space(); expression[index] !== close; space()) {
        if (open === '[') {
          if (!value()) return false;
        } else {
          const key = string();
          space();
          if (key === null || expression[index] !== ':') return false;
          classes.push(key);
          index++;
          if (!skipValue()) return false;
        }
        space();
        if (expression[index] === ',') index++;
        else if (expression[index] !== close) return false;
      }
      index++;
      return true;
    }
    const text = string();
    if (text !== null) classes.push(text);
    return text !== null;
  };
  if (!value()) return null;
  space();
  return index === expression.length ? classes : null;
}

/**
 * Why d-fw-wrap on a tag with these attributes can't safely become the wrap prop, and
 * what to do by hand, or null. Anything that can set flex-wrap is reported first, since
 * removing d-fw-wrap by hand is wrong while it competes. Bindings and template syntax
 * can't be evaluated, so any :style binding, any :class binding that isn't made of
 * quoted strings, and any template syntax outside a .vue file counts as competing.
 * @param {object[]} attrs - from parseAttributes
 * @param {string} classValue - the static class value
 * @param {{ html?: boolean }} options - html: the tag is outside a .vue file
 */
export function wrapConflict (attrs, classValue, { html = false } = {}) {
  const valuesOf = name => attrs.filter(attr => name.test(attr.name)).map(attr => attr.value ?? '');
  const bound = valuesOf(/^(?::|v-bind:)class(?:\.|$)/).map(readableClasses);
  const classes = [classValue, ...bound.flat().filter(cls => cls !== null)].flatMap(value => value.split(/\s+/));
  const competing = classes.find(cls => COMPETING_CLASS.test(cls)) ||
    (html && attrs.some(attr => TEMPLATE_SYNTAX.test(`${attr.name}=${attr.value ?? ''}`)) ? 'template syntax in the tag' : null) ||
    (bound.includes(null) ? 'a :class binding the migration can\'t read' : null) ||
    (valuesOf(/^(?::|v-bind:)style(?:\.|$)/).length ? 'a :style binding' : null) ||
    (valuesOf(/^style$/).some(style => COMPETING_STYLE.test(style)) ? 'a style' : null);
  if (competing) return { reason: `${competing} can set flex-wrap and would win over the wrap prop`, action: RECONCILE };
  if (attrs.some(attr => attr.name === 'v-bind' || attr.name.includes('['))) {
    return { reason: 'Spread or dynamic argument may set wrap or class', action: SET_WRAP_BY_HAND };
  }
  if (attrs.some(attr => propName(attr.name) === 'wrap')) {
    return { reason: 'wrap is already set alongside d-fw-wrap', action: SET_WRAP_BY_HAND };
  }
  return null;
}

const cache = new Map();

/**
 * Whether DtStack, as a file in `dir` can import it, has the `wrap` prop. Every DtStack
 * package the file could import must have it, since a file may import from either.
 * @returns {{ supported: boolean, reason?: string, action?: string }}
 */
export function stackWrapSupport (dir) {
  const resolved = path.resolve(dir);
  if (cache.has(resolved)) return cache.get(resolved);
  const { reason, versions } = importableVersions(resolved);
  const old = versions?.find(({ name, version }) => !hasWrap(version, WRAP_SINCE[name]));
  let result = { supported: true };
  if (reason) {
    result = { supported: false, reason, action: VERSION_ACTION };
  } else if (old) {
    const where = old.dir === resolved ? '' : `, installed under ${old.dir}`;
    result = {
      supported: false,
      reason: `${old.label} ${old.version} has no DtStack wrap prop (added in ${WRAP_SINCE[old.name].join('.')})${where}`,
      action: VERSION_ACTION,
    };
  }
  cache.set(resolved, result);
  return result;
}
