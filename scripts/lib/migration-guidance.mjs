// Pure functions behind scripts/generate-migration-guidance.mjs. They read the
// migration-helper configs as text and never evaluate them; only the drift test in
// scripts/tests/token-deprecations.test.mjs runs the helpers themselves.

// The published @dialpad/dialtone-css version whose dialtone-migrate has every helper
// fix and passed the old-install tests. While it is null, no message or guide names a
// command for these migrations.
export const HELPER_VERSION = '9.10.0';

export const GATED_MIGRATIONS = ['space-to-spacing', 'size-to-layout', 'success-to-positive'];

export function renderMigrationCommand (id, version = HELPER_VERSION) {
  if (version === null) return null;
  if (!GATED_MIGRATIONS.includes(id)) throw new Error(`No gated migration: ${id}`);
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Not an exact version: ${version}`);
  return `npx --package @dialpad/dialtone-css@${version} dialtone-migrate --only ${id} --dry-run`;
}

// ── Extraction ────────────────────────────────────────────────────────────────
// Each extractor accepts one bounded shape and throws on anything else, so a change
// in a source config's shape is noticed rather than misread.

export function extractMap (source, name) {
  const declarations = [...source.matchAll(new RegExp(`^const ${name} = \\{\\r?\\n([\\s\\S]*?)^\\};`, 'gm'))];
  if (declarations.length !== 1 || declarations[0][1].length > 16000) {
    throw new Error(`Expected one bounded flat map: ${name}`);
  }
  const entries = declarations[0][1].replace(/\/\/[^\n]*/g, '').split(',').map(entry => entry.trim());
  if (entries.at(-1) === '') entries.pop();
  if (entries.some(entry => entry === '')) throw new Error(`Empty map entry: ${name}`);
  if (entries.length === 0 || entries.length > 128) throw new Error(`Unexpected map size: ${name}`);
  const result = {};
  for (const entry of entries) {
    // Keys are numbers, identifiers, or a quoted color stop such as 'red-600'.
    const match = /^(?:(0|[1-9]\d*|[a-z][a-z0-9_]*)|'([a-z]+-[1-9]\d*)')\s*:\s*'([a-z0-9.-]+)'$/.exec(entry);
    const key = match && (match[1] ?? match[2]);
    if (!match || Object.hasOwn(result, key)) throw new Error(`Unsupported or duplicate map entry: ${name}`);
    result[key] = match[3];
  }
  return result;
}

// `const NAME = new Set([0, 50, 100]);` on one line, numbers only.
export function extractNumberSet (source, name) {
  const declarations = [...source.matchAll(new RegExp(`^const ${name} = new Set\\(\\[([0-9, ]*)\\]\\);$`, 'gm'))];
  if (declarations.length !== 1) throw new Error(`Expected one flat number set: ${name}`);
  const values = declarations[0][1].split(',').map(value => value.trim());
  if (values.some(value => !/^(?:0|[1-9]\d*)$/.test(value)) || new Set(values).size !== values.length) {
    throw new Error(`Unsupported or duplicate set entry: ${name}`);
  }
  return new Set(values.map(Number));
}

// Source patterns in success-to-positive.mjs. Concatenated single-quoted strings,
// one per line: '-a|' + '-b|' + '-c';
const SUFFIX_BLOCK = /^const SUFFIX_ALTERNATION =\r?\n((?:[ \t]+'[a-z|-]+' \+\r?\n)*[ \t]+'[a-z|-]+');$/gm;
const ROLE_EXPR = /from: new RegExp\(`var\\\\\(--dt-color-\(([a-z|]+)\)-\$\{SUCCESS_WITH_SUFFIX\}\\\\\)`, 'g'\)/g;
const LITERAL_EXPR = /from: \/var\\\(--dt-([a-z-]+)\\\)\/g,\r?\n\s+to: \(\) => 'var\(--dt-([a-z-]+)\)',/g;
const CLASS_EXPR = /from: new RegExp\(`\$\{CLASS_BOUNDARY_START\}d-\(fc\|bgc\|bc\)-\$\{SUCCESS_WITH_SUFFIX\}/g;
const ANY_FROM = /\bfrom\s*:/g;

// What success-to-positive.mjs renames: the suffixes and roles of its variable
// expression, and its whole-token literals for component tokens.
export function extractSuccessRules (source) {
  const alternation = [...source.matchAll(SUFFIX_BLOCK)];
  if (alternation.length !== 1) throw new Error('Expected one SUFFIX_ALTERNATION in success-to-positive');
  const suffixes = [...alternation[0][1].matchAll(/'([^']*)'/g)].map(match => match[1]).join('').split('|');
  if (suffixes.some(suffix => !/^(?:-[a-z]+)+$/.test(suffix))) throw new Error('Unsupported success suffix');

  const variable = [...source.matchAll(ROLE_EXPR)];
  if (variable.length !== 1) throw new Error('Expected one success variable expression');
  const roles = variable[0][1].split('|');

  const literals = {};
  for (const [, from, to] of source.matchAll(LITERAL_EXPR)) {
    if (!from.endsWith('-success') || to !== `${from.slice(0, -'success'.length)}positive` || Object.hasOwn(literals, from)) {
      throw new Error(`Unsupported success literal: ${from}`);
    }
    literals[from] = to;
  }
  if (Object.keys(literals).length === 0) throw new Error('Expected success component literals');
  // Every rule must be one the extractor read, or a swap it makes would read as manual.
  const known = variable.length + [...source.matchAll(CLASS_EXPR)].length + Object.keys(literals).length;
  if ([...source.matchAll(ANY_FROM)].length !== known) throw new Error('Unsupported success rule shape');
  return { suffixes, roles, literals };
}

// The property routes size-to-layout.mjs picks a token's replacement by, in its
// priority order, as [context, regex source]. A property matches a route when its
// normalized name ends in the route's pattern; one that matches none falls back to
// layout. Each pattern is a run of single-quoted strings joined by +, one per line,
// with line comments between them.
const ROUTE_LINE = /^ {2}\[new RegExp\(`\(\?:\$\{([A-Z]+)_PROPS\}\)\$`\), to([A-Z][a-z]+)\],$/;
const ROUTE_LOOKUP = [
  '  const name = property.replace(/^[@$]/, \'--\').replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);',
  '  const route = ROUTES.find(([props]) => props.test(name))?.[1] ?? toLayout;',
];

export function extractPropertyRoutes (source) {
  const block = [...source.matchAll(/^const ROUTES = \[\r?\n((?:.*\r?\n)*?)\];$/gm)];
  if (block.length !== 1) throw new Error('Expected one ROUTES list in size-to-layout');
  const routes = block[0][1].split(/\r?\n/).filter(Boolean).map(line => {
    const match = ROUTE_LINE.exec(line);
    if (!match || match[1].toLowerCase() !== match[2].toLowerCase()) throw new Error(`Unsupported route: ${line}`);
    return match[1];
  });
  if (ROUTE_LOOKUP.some(line => !source.split(/\r?\n/).includes(line))) {
    throw new Error('size-to-layout no longer looks routes up the way the lint projection assumes');
  }
  return routes.map(name => {
    const props = [...source.matchAll(new RegExp(`^const ${name}_PROPS =\\r?\\n((?:[ \\t]+(?:\\/\\/[^\\n]*|'[^'\\\\\\n]*' \\+)\\r?\\n)*[ \\t]+'[^'\\\\\\n]*');$`, 'gm'))];
    if (props.length !== 1) throw new Error(`Expected one ${name}_PROPS pattern`);
    const pattern = [...props[0][1].matchAll(/^[ \t]+'([^']*)'/gm)].map(match => match[1]).join('');
    new RegExp(pattern);
    return [name.toLowerCase(), pattern];
  });
}

// The guide each migration's messages link to. Space tokens with no migration (the
// percents and space.base) use the layout and spacing guide.
export const MIGRATION_GUIDES = {
  'size-to-layout': 'https://dialtone.dialpad.com/guides/migration/layout-and-spacing-tokens/',
  'space-to-spacing': 'https://dialtone.dialpad.com/guides/migration/layout-and-spacing-tokens/',
  'success-to-positive': 'https://dialtone.dialpad.com/guides/migration/success-to-positive/',
};

// ── Token access ──────────────────────────────────────────────────────────────

export const cssName = path => `--dt-${path.replaceAll('.', '-')}`;

export function getToken (json, path) {
  let node = json;
  for (const key of path.split('.')) {
    if (node === null || typeof node !== 'object' || !Object.hasOwn(node, key)) return undefined;
    node = node[key];
  }
  return node && typeof node === 'object' && 'value' in node ? node : undefined;
}

// Every token in a file, as [path, token], in file order.
export function listTokens (json, prefix = []) {
  if (json === null || typeof json !== 'object') return [];
  if ('value' in json) return [[prefix.join('.'), json]];
  return Object.entries(json).flatMap(([key, child]) => key.startsWith('$') ? [] : listTokens(child, [...prefix, key]));
}

// ── Dimensions ────────────────────────────────────────────────────────────────

// Resolves `{ref}`, `{ref} * n` and px or % literals over the given files, later
// files winning. Anything else throws, as does a path that any of `elsewhere` (sets
// outside these files, keyed by name) also defines, since a theme could then resolve
// it differently.
export function createDimensionResolver (files, elsewhere = {}) {
  const lookup = path => {
    for (const [set, json] of Object.entries(elsewhere)) {
      if (getToken(json, path)) throw new Error(`${path} is also defined in ${set}; cannot compare it per theme`);
    }
    for (const json of [...files].reverse()) {
      const token = getToken(json, path);
      if (token) return token;
    }
    throw new Error(`Unknown token: ${path}`);
  };
  const resolve = (path, seen = []) => {
    if (seen.includes(path)) throw new Error(`Circular reference: ${[...seen, path].join(' → ')}`);
    const value = String(lookup(path).value).trim();
    let match;
    if ((match = /^(-?\d*\.?\d+)(px|%)$/.exec(value))) return { amount: Number(match[1]), unit: match[2] };
    if ((match = /^\{([a-z0-9.-]+)\}(?:\s*\*\s*(-?\d*\.?\d+))?$/.exec(value))) {
      const { amount, unit } = resolve(match[1], [...seen, path]);
      return { amount: amount * Number(match[2] ?? 1), unit };
    }
    throw new Error(`Unsupported dimension for ${path}: ${value}`);
  };
  return path => resolve(path);
}

export const formatDimension = ({ amount, unit }) => `${Number(amount.toFixed(4))}${unit}`;

function dimensionChange (resolve, from, to) {
  const [a, b] = [resolve(from), resolve(to)];
  if (a.unit === b.unit && Math.abs(a.amount - b.amount) < 1e-9) return undefined;
  const [left, right] = [formatDimension(a), formatDimension(b)];
  if (left === right) throw new Error(`${from} and ${to} differ, but print the same`);
  return `${left} → ${right}`;
}

// ── Colours ───────────────────────────────────────────────────────────────────

// The file chain Style Dictionary builds for each theme in $themes.json: its source
// sets, then its enabled sets, each in tokenSetOrder, later files winning. Keep it in
// step with the set ordering in packages/dialtone-tokens/build-sd-transforms.js.
export function themeChains (themes, tokenSetOrder) {
  return themes.map(theme => ({
    label: theme.group === 'dp' ? theme.name : `${theme.group} ${theme.name}`,
    dp: theme.group === 'dp',
    sets: ['source', 'enabled'].flatMap(state => tokenSetOrder.filter(set => theme.selectedTokenSets[set] === state)),
  }));
}

const modifierOf = token => token.$extensions?.['studio.tokens']?.modify;

const describeColour = token => {
  const modify = modifierOf(token);
  return `${token.value.slice(1, -1)}${modify ? ` α${Number(modify.value).toFixed(2)}` : ''}`;
};

// The token's definition that wins in the chain. Which modifier applies when a later
// set drops an earlier one depends on how the build merges sets, so it isn't guessed.
function lastDefinition (chain, files, path) {
  const defined = chain.sets.map(set => getToken(files[set], path)).filter(Boolean);
  if (defined.some(modifierOf) && !modifierOf(defined.at(-1))) {
    throw new Error(`${path}: a later set drops its modifier in theme ${chain.label}`);
  }
  return defined.at(-1);
}

// How the two tokens differ in one theme's chain, or undefined when the swap is exact.
function chainDifference (chain, files, from, to) {
  const [a, b] = [lastDefinition(chain, files, from), lastDefinition(chain, files, to)];
  if (!a || !b) throw new Error(`${from} or ${to} is missing in theme ${chain.label}`);
  const [modA, modB] = [modifierOf(a), modifierOf(b)];
  if (a.value === `{${to}}` && !modA) return undefined;
  for (const [token, modify] of [[a, modA], [b, modB]]) {
    if (!/^\{[a-z0-9.-]+\}$/.test(token.value) || (modify && modify.type !== 'alpha')) {
      throw new Error(`Cannot compare ${from} with ${to} in theme ${chain.label}`);
    }
  }
  if (a.value === b.value && JSON.stringify(modA) === JSON.stringify(modB)) return undefined;
  const alphaOnly = a.value === b.value && modA && modB && modA.space === modB.space;
  const [left, right] = alphaOnly
    ? [modA, modB].map(modify => Number(modify.value).toFixed(2))
    : [describeColour(a), describeColour(b)];
  if (left === right) throw new Error(`${from} and ${to} differ in theme ${chain.label}, but print the same`);
  return `${alphaOnly ? 'alpha ' : ''}${left} → ${right}`;
}

// Compares a token with its replacement in every theme that includes any of the sets
// defining it. An alias to the replacement, or the same value with identical
// modifiers, is exact. Otherwise the difference is named: an alpha change alone as
// "alpha 0.60 → 0.85", anything else as both references. Themes with the same
// difference are named once, by their dp themes when they have any. Values that are
// not a reference with at most an alpha modifier throw.
export function colourChange ({ chains, files }, definingSets, from, to) {
  const groups = new Map();
  for (const chain of chains.filter(({ sets }) => sets.some(set => definingSets.includes(set)))) {
    const difference = chainDifference(chain, files, from, to);
    if (difference === undefined) continue;
    if (!groups.has(difference)) groups.set(difference, []);
    groups.get(difference).push(chain);
  }
  if (groups.size === 0) return undefined;
  return [...groups].map(([difference, members]) => {
    const dp = members.filter(member => member.dp);
    return `${(dp.length > 0 ? dp : members).map(member => member.label).join(', ')}: ${difference}`;
  }).join('; ');
}

// ── Records ───────────────────────────────────────────────────────────────────

export const DEPRECATED_TEXT = {
  replacement: 'Deprecated in Dialtone 10. The replacement depends on how the token is used.',
  none: 'Deprecated in Dialtone 10. No token replacement; review manually.',
};

const gap = (context, note) => ({ context, token: null, note });

function replacement (context, token, automated, valueChange) {
  return { context, token, automated, ...(valueChange && { valueChange }) };
}

// Builds replacements for one deprecated path, measuring each target against it.
const swapFor = (resolve, path) => (context, target, automated) =>
  replacement(context, target, automated, dimensionChange(resolve, path, target));

const spacingTarget = (spacing, negative) => `${spacing.replace(/^spacing-/, 'spacing.')}${negative ? '-negative' : ''}`;

// The per-context entries for one numeric size stop, in record order. Space borrows the
// layout entry.
function sizeContexts ({ stop, negative, maps, resolve, path }) {
  const own = formatDimension(resolve(path));
  const swap = swapFor(resolve, path);
  const spacing = maps.SIZE_SPACING_MAP[stop];
  const sizeFamily = (context, stops) => {
    if (negative) return gap(context, `no negative ${context} token`);
    return stops.has(Number(stop)) ? swap(context, `size.${context}.${stop}`, true) : gap(context, `no ${context} token at ${own}`);
  };
  return [
    spacing ? swap('spacing', spacingTarget(spacing, negative), true) : gap('spacing', `no spacing token at ${own}`),
    layoutEntry({ stop, negative, maps, swap, path, own, automated: true }),
    sizeFamily('border', maps.BORDER_STOPS),
    sizeFamily('radius', maps.RADIUS_STOPS),
  ];
}

function layoutEntry ({ stop, negative, maps, swap, path, own, automated }) {
  const beyond = maps.SIZE_BEYOND_LAYOUT_SCALE[stop];
  if (beyond) {
    const raw = `${negative ? '-' : ''}${beyond}`;
    if (raw !== own) throw new Error(`${path}: the helper's ${beyond} no longer matches the token's ${own}`);
    return { ...gap('layout', 'above the largest layout token (1024px); left in place for manual review'), raw };
  }
  if (negative) return gap('layout', 'no negative layout token');
  const target = maps.SIZE_LAYOUT_MAP[stop];
  return target ? swap('layout', `layout.${target}`, automated) : gap('layout', `no layout token at ${own}`);
}

const PERCENT = /^\d+-percent$/;
const STOP = /^(\d+)(-negative)?$/;

function sizeRecord (key, { maps, resolve }) {
  const path = `size.${key}`;
  if (PERCENT.test(key)) {
    return { migration: 'size-to-layout', replacements: [swapFor(resolve, path)('any', `layout.${key}`, true)] };
  }
  const [, stop, negative] = STOP.exec(key);
  return { migration: 'size-to-layout', replacements: sizeContexts({ stop, negative, maps, resolve, path }) };
}

function spaceRecord (key, { maps, resolve }) {
  const path = `space.${key}`;
  const swap = swapFor(resolve, path);
  if (key === 'base') return { migration: null, replacements: [gap('any', 'internal; use a spacing.* stop')] };
  if (PERCENT.test(key)) return { migration: null, replacements: [swap('any', `layout.${key}`, false)] };
  const [, stop, negative] = STOP.exec(key);
  const spacing = maps.SPACE_TOKEN_MAP[stop];
  if (spacing) return { migration: 'space-to-spacing', replacements: [swap('spacing', spacingTarget(spacing, negative), true)] };
  // No spacing stop: borrow the size routing for layout, never automated.
  const own = formatDimension(resolve(path));
  return {
    migration: 'space-to-spacing',
    replacements: [gap('spacing', `no spacing token at ${own}`), layoutEntry({ stop, negative, maps, swap, path, own, automated: false })],
  };
}

// The positive token a success token renames to, and whether success-to-positive makes
// that swap for its canonical var() form.
export function successReplacement (path, rules) {
  const target = path.replace(/(^|[.-])success(?=$|-)/, '$1positive');
  if (target === path) throw new Error(`Not a success token: ${path}`);
  const name = path.replaceAll('.', '-');
  const variable = /^color-([a-z]+)-success(.*)$/.exec(name);
  const automated = variable
    ? rules.roles.includes(variable[1]) && (variable[2] === '' || rules.suffixes.includes(variable[2]))
    : Object.hasOwn(rules.literals, name) && rules.literals[name] === target.replaceAll('.', '-');
  return { target, automated };
}

/**
 * Computes the deprecation record for every inventoried token.
 * @param {object} input
 * @param {object} input.maps  helper maps: SPACE_TOKEN_MAP, SIZE_SPACING_MAP, SIZE_LAYOUT_MAP,
 *   SIZE_BEYOND_LAYOUT_SCALE, BORDER_STOPS, RADIUS_STOPS
 * @param {object} input.success  extractSuccessRules output
 * @param {Record<string, object>} input.files  every parsed token set, keyed by set name (tokens/<name>.json)
 * @param {object[]} input.themes  tokens/$themes.json
 * @param {string[]} input.tokenSetOrder  from tokens/$metadata.json
 * @returns {Map<string, Map<string, { deprecated: string, record: object }>>} per set, per token path
 */
export function computeDeprecations ({ maps, success, files, themes, tokenSetOrder }) {
  const { root, 'base/default': base, ...elsewhere } = files;
  const resolve = createDimensionResolver([root, base], elsewhere);
  const colours = { chains: themeChains(themes, tokenSetOrder), files };
  const result = new Map();
  const add = (file, path, deprecated, record) => {
    for (const { token } of record.replacements) {
      if (token === null) continue;
      if (!Object.values(files).some(json => getToken(json, token))) throw new Error(`${path}: replacement ${token} does not exist`);
    }
    if (!result.has(file)) result.set(file, new Map());
    result.get(file).set(path, { deprecated, record: { deprecation: record } });
  };
  const neutralText = record => (record.replacements.some(entry => entry.token)
    ? DEPRECATED_TEXT.replacement
    : DEPRECATED_TEXT.none);

  for (const key of Object.keys(base.size)) {
    if (!STOP.test(key) && !PERCENT.test(key)) continue;
    const record = sizeRecord(key, { maps, resolve });
    add('base/default', `size.${key}`, neutralText(record), record);
  }
  for (const key of Object.keys(base.space)) {
    const record = spaceRecord(key, { maps, resolve });
    add('base/default', `space.${key}`, neutralText(record), record);
  }
  const spaceBase = spaceRecord('base', { maps, resolve });
  add('root', 'space.base', neutralText(spaceBase), spaceBase);

  // One record per path, the same in every set that defines it, covering every theme.
  const successSets = ['theme/dp/default', 'theme/dp/dark', 'components/badge/default'];
  const successRecords = new Map();
  for (const set of successSets) {
    for (const [path, token] of listTokens(files[set])) {
      if (!/(^|[.-])success(?=$|-)/.test(path)) continue;
      if (typeof token.$deprecated !== 'string') throw new Error(`${set} ${path}: success token without $deprecated`);
      if (!successRecords.has(path)) {
        const { target, automated } = successReplacement(path, success);
        const defining = successSets.filter(candidate => getToken(files[candidate], path));
        const valueChange = colourChange(colours, defining, path, target);
        successRecords.set(path, { migration: 'success-to-positive', replacements: [replacement('any', target, automated, valueChange)] });
      }
      add(set, path, token.$deprecated, successRecords.get(path));
    }
  }
  return result;
}

export const HELPER_ROOT = 'packages/dialtone-css/lib/build/js/dialtone_migration_helper';
export const TOKEN_ROOT = 'packages/dialtone-tokens/tokens';

// Everything computeDeprecations reads, given a function that reads a repo-relative
// file as text.
export function readDeprecationInputs (read) {
  const size = read(`${HELPER_ROOT}/configs/size-to-layout.mjs`);
  const { tokenSetOrder } = JSON.parse(read(`${TOKEN_ROOT}/$metadata.json`));
  return {
    maps: {
      SPACE_TOKEN_MAP: extractMap(read(`${HELPER_ROOT}/configs/space-to-spacing.mjs`), 'MAP'),
      SIZE_SPACING_MAP: extractMap(size, 'SPACING_MAP'),
      SIZE_LAYOUT_MAP: extractMap(size, 'LAYOUT_MAP'),
      SIZE_BEYOND_LAYOUT_SCALE: extractMap(size, 'BEYOND_LAYOUT_SCALE'),
      BORDER_STOPS: extractNumberSet(size, 'BORDER_STOPS'),
      RADIUS_STOPS: extractNumberSet(size, 'RADIUS_STOPS'),
    },
    success: extractSuccessRules(read(`${HELPER_ROOT}/configs/success-to-positive.mjs`)),
    files: Object.fromEntries(tokenSetOrder.map(set => [set, JSON.parse(read(`${TOKEN_ROOT}/${set}.json`))])),
    themes: JSON.parse(read(`${TOKEN_ROOT}/$themes.json`)),
    tokenSetOrder,
  };
}

// Writes each token's $deprecated and $extensions.dt, keeping every other key and the
// key order. Returns the file's new JSON text.
export function applyDeprecations (json, deprecations) {
  const copy = structuredClone(json);
  for (const [path, { deprecated, record }] of deprecations) {
    const token = getToken(copy, path);
    if (!token) throw new Error(`Missing token: ${path}`);
    token.$deprecated = deprecated;
    token.$extensions = { ...token.$extensions, dt: { ...token.$extensions?.dt, ...record } };
  }
  return `${JSON.stringify(copy, null, 2)}\n`;
}

// The lint plugins' view of every deprecated token, keyed by CSS name: the
// per-context replacements as CSS names, the migration and its guide, and the
// command once one is published, for tokens the migration makes at least one swap for.
export function lintProjection (deprecations, version = HELPER_VERSION) {
  const tokens = {};
  for (const records of deprecations.values()) {
    for (const [path, { record: { deprecation } }] of records) {
      const migrates = deprecation.replacements.some(entry => entry.token && entry.automated === true);
      const command = deprecation.migration && migrates && renderMigrationCommand(deprecation.migration, version);
      tokens[cssName(path)] = {
        migration: deprecation.migration,
        guide: MIGRATION_GUIDES[deprecation.migration ?? 'space-to-spacing'],
        replacements: deprecation.replacements.map(entry => ({ ...entry, token: entry.token && cssName(entry.token) })),
        ...(command && { command }),
      };
    }
  }
  return Object.fromEntries(Object.entries(tokens).sort(([a], [b]) => a.localeCompare(b)));
}

// What CLI and MCP render the command from: every gated migration's command, null
// while no version is set.
export function commandProjection (version = HELPER_VERSION) {
  return {
    _generated: 'node scripts/generate-migration-guidance.mjs; do not edit.',
    helperVersion: version,
    commands: Object.fromEntries(GATED_MIGRATIONS.map(id => [id, renderMigrationCommand(id, version)])),
  };
}
