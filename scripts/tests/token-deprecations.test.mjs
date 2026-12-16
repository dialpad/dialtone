// Checks the deprecation records in the token source four ways: an inventory that
// does not depend on the flags, agreement with the live helper maps, hand-written
// expectations, and the helpers' actual output.
// Run: node --test scripts/tests/token-deprecations.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import sizeToLayout from '../../packages/dialtone-css/lib/build/js/dialtone_migration_helper/configs/size-to-layout.mjs';
import spaceToSpacing from '../../packages/dialtone-css/lib/build/js/dialtone_migration_helper/configs/space-to-spacing.mjs';
import successToPositive from '../../packages/dialtone-css/lib/build/js/dialtone_migration_helper/configs/success-to-positive.mjs';
import { migrateFileContents } from '../../packages/dialtone-css/lib/build/js/dialtone_migrate/config_migration.mjs';
import {
  commandProjection, computeDeprecations, createDimensionResolver, cssName, DEPRECATED_TEXT, formatDimension,
  GATED_MIGRATIONS, getToken, HELPER_VERSION, lintProjection, listTokens, readDeprecationInputs, renderMigrationCommand,
} from '../lib/migration-guidance.mjs';

// A config that never settles fails the test instead of hanging it.
const SETTLE = { maxPasses: 20 };
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const inputs = readDeprecationInputs(read);
const { files } = inputs;
const recordOf = token => token?.$extensions?.dt?.deprecation;
const isFlagged = token => token.$deprecated !== undefined || recordOf(token) !== undefined;

// ── 1. Inventory ──────────────────────────────────────────────────────────────

const STOPS = [
  0, 50, 100, 200, 300, 350, 400, 450, 500, 525, 550, 600, 625, 650, 700, 720, 730, 750, 760, 775, 800,
  825, 850, 875, 900, 905, 925, 950, 975, 1000, 1020, 1040, 1050, 1060, 1080, 1100, 1115, 1120, 1125, 1130, 1150, 1200,
];
const PERCENTS = [0, 5, 10, 20, 25, 30, 33, 40, 50, 60, 66, 70, 75, 80, 90, 95, 100];
const numericKeys = [
  ...STOPS.map(String),
  ...STOPS.filter(stop => stop !== 0).map(stop => `${stop}-negative`),
  ...PERCENTS.map(percent => `${percent}-percent`),
];
const COLOR_SUCCESS = {
  foreground: ['', '-strong', '-inverted', '-strong-inverted'],
  link: ['', '-hover', '-inverted', '-inverted-hover'],
  surface: ['', '-subtle', '-strong', '-opaque', '-subtle-opaque', '-inverted', '-subtle-inverted', '-opaque-inverted', '-subtle-opaque-inverted'],
  border: ['', '-subtle', '-strong', '-inverted', '-subtle-inverted', '-strong-inverted'],
};
const DARK_SUCCESS = {
  foreground: ['', '-strong', '-inverted', '-strong-inverted'],
  surface: ['-strong', '-opaque', '-subtle-opaque'],
  border: ['', '-subtle', '-strong', '-inverted', '-subtle-inverted', '-strong-inverted'],
};
const successPaths = groups => Object.entries(groups).flatMap(([role, suffixes]) => suffixes.map(suffix => `color.${role}.success${suffix}`));

const INVENTORY = {
  root: ['space.base'],
  'base/default': [...numericKeys.map(key => `size.${key}`), ...numericKeys.map(key => `space.${key}`)],
  'theme/dp/default': [...successPaths(COLOR_SUCCESS), 'inputs.color.border.success'],
  'theme/dp/dark': successPaths(DARK_SUCCESS),
  'components/badge/default': ['badge.color.background.success', 'badge.color.foreground.success'],
};

describe('token deprecations: inventory', () => {
  it('every inventoried token exists with its flag and its record', () => {
    const problems = [];
    for (const [set, paths] of Object.entries(INVENTORY)) {
      for (const path of paths) {
        const token = getToken(files[set], path);
        if (!token) problems.push(`${set} ${path}: missing`);
        else if (typeof token.$deprecated !== 'string') problems.push(`${set} ${path}: no $deprecated`);
        else if (!recordOf(token)) problems.push(`${set} ${path}: no record`);
      }
    }
    assert.deepEqual(problems, []);
  });

  it('nothing outside the inventory has a record, and only typography is otherwise flagged', () => {
    const problems = [];
    for (const [set, json] of Object.entries(files)) {
      for (const [path, token] of listTokens(json)) {
        if (!isFlagged(token) || INVENTORY[set]?.includes(path)) continue;
        // Typography's flags predate the records and stay out of scope.
        if (path.startsWith('typography.') && !recordOf(token)) continue;
        problems.push(`${set} ${path}`);
      }
    }
    assert.deepEqual(problems, []);
  });
});

// ── 2. Agreement with the live helper maps ───────────────────────────────────

describe('token deprecations: agreement with the helper maps', () => {
  it('every record and $deprecated text matches what the maps give', () => {
    const problems = [];
    for (const [set, expected] of computeDeprecations(inputs)) {
      for (const [path, { deprecated, record }] of expected) {
        const token = getToken(files[set], path);
        if (token?.$deprecated !== deprecated) problems.push(`${set} ${path}: $deprecated`);
        if (JSON.stringify(recordOf(token)) !== JSON.stringify(record.deprecation)) problems.push(`${set} ${path}: record`);
      }
    }
    assert.deepEqual(problems, []);
  });

  it('every replacement exists and is not itself deprecated', () => {
    const problems = [];
    for (const [set, paths] of Object.entries(INVENTORY)) {
      for (const path of paths) {
        for (const { token } of recordOf(getToken(files[set], path))?.replacements ?? []) {
          if (token === null) continue;
          const found = Object.values(files).map(json => getToken(json, token)).filter(Boolean);
          if (found.length === 0) problems.push(`${path} → ${token}: missing`);
          else if (found.some(isFlagged)) problems.push(`${path} → ${token}: deprecated`);
        }
      }
    }
    assert.deepEqual(problems, []);
  });

  // The helper's stop lists are kept by hand; a stop missing from them would read as a gap.
  it('no "no <context> token at <value>" gap has a stop at that value', () => {
    const resolve = createDimensionResolver([files.root, files['base/default']]);
    const FAMILIES = { spacing: 'spacing.', layout: 'layout.', border: 'size.border.', radius: 'size.radius.' };
    const stopsAt = Object.fromEntries(Object.entries(FAMILIES).map(([context, prefix]) => [context, new Map(
      listTokens(files['base/default'])
        .filter(([path]) => path.startsWith(prefix) && /^\d+(px)?(-negative)?$/.test(path.slice(prefix.length)))
        .map(([path]) => [formatDimension(resolve(path)), path]),
    )]));
    const problems = [];
    for (const [set, paths] of Object.entries(INVENTORY)) {
      for (const path of paths) {
        for (const { token, note } of recordOf(getToken(files[set], path))?.replacements ?? []) {
          const gap = token === null && /^no (spacing|layout|border|radius) token at (.+)$/.exec(note);
          if (gap && stopsAt[gap[1]].has(gap[2])) problems.push(`${path} ${gap[1]}: ${stopsAt[gap[1]].get(gap[2])} is ${gap[2]}`);
        }
      }
    }
    assert.deepEqual(problems, []);
  });
});

// ── 3. Hand-written expectations ─────────────────────────────────────────────

const gap = (context, note) => ({ context, token: null, note });
const EXPECTED = [
  ['base/default', 'size.300', DEPRECATED_TEXT.replacement, 'size-to-layout', [
    { context: 'spacing', token: 'spacing.50', automated: true },
    gap('layout', 'no layout token at 4px'),
    { context: 'border', token: 'size.border.300', automated: true },
    { context: 'radius', token: 'size.radius.300', automated: true },
  ]],
  ['base/default', 'size.50', DEPRECATED_TEXT.replacement, 'size-to-layout', [
    { context: 'spacing', token: 'spacing.1', automated: true, valueChange: '0.5px → 1px' },
    gap('layout', 'no layout token at 0.5px'),
    { context: 'border', token: 'size.border.50', automated: true },
    gap('radius', 'no radius token at 0.5px'),
  ]],
  ['base/default', 'size.825', DEPRECATED_TEXT.replacement, 'size-to-layout', [
    gap('spacing', 'no spacing token at 164px'),
    { context: 'layout', token: 'layout.250', automated: true, valueChange: '164px → 160px' },
    gap('border', 'no border token at 164px'),
    gap('radius', 'no radius token at 164px'),
  ]],
  ['base/default', 'size.1115', DEPRECATED_TEXT.none, 'size-to-layout', [
    gap('spacing', 'no spacing token at 1140px'),
    { ...gap('layout', 'above the largest layout token (1024px); left in place for manual review'), raw: '1140px' },
    gap('border', 'no border token at 1140px'),
    gap('radius', 'no radius token at 1140px'),
  ]],
  ['base/default', 'size.1115-negative', DEPRECATED_TEXT.none, 'size-to-layout', [
    gap('spacing', 'no spacing token at -1140px'),
    { ...gap('layout', 'above the largest layout token (1024px); left in place for manual review'), raw: '-1140px' },
    gap('border', 'no negative border token'),
    gap('radius', 'no negative radius token'),
  ]],
  ['base/default', 'size.300-negative', DEPRECATED_TEXT.replacement, 'size-to-layout', [
    { context: 'spacing', token: 'spacing.50-negative', automated: true },
    gap('layout', 'no negative layout token'),
    gap('border', 'no negative border token'),
    gap('radius', 'no negative radius token'),
  ]],
  ['base/default', 'space.400', DEPRECATED_TEXT.replacement, 'space-to-spacing', [
    { context: 'spacing', token: 'spacing.100', automated: true },
  ]],
  ['base/default', 'space.720', DEPRECATED_TEXT.replacement, 'space-to-spacing', [
    gap('spacing', 'no spacing token at 72px'),
    { context: 'layout', token: 'layout.100', automated: false, valueChange: '72px → 64px' },
  ]],
  // Borrows size.1115's layout gap unchanged, raw value included.
  ['base/default', 'space.1115', DEPRECATED_TEXT.none, 'space-to-spacing', [
    gap('spacing', 'no spacing token at 1140px'),
    { ...gap('layout', 'above the largest layout token (1024px); left in place for manual review'), raw: '1140px' },
  ]],
  ['base/default', 'size.50-percent', DEPRECATED_TEXT.replacement, 'size-to-layout', [
    { context: 'any', token: 'layout.50-percent', automated: true },
  ]],
  ['base/default', 'space.50-percent', DEPRECATED_TEXT.replacement, null, [
    { context: 'any', token: 'layout.50-percent', automated: false },
  ]],
  ['root', 'space.base', DEPRECATED_TEXT.none, null, [
    gap('any', 'internal; use a spacing.* stop'),
  ]],
  ['components/badge/default', 'badge.color.foreground.success', 'Use positive instead.', 'success-to-positive', [
    { context: 'any', token: 'badge.color.foreground.positive', automated: true },
  ]],
  ['theme/dp/dark', 'color.surface.success-subtle-opaque', 'Use positive-subtle-opaque instead.', 'success-to-positive', [
    {
      context: 'any',
      token: 'color.surface.positive-subtle-opaque',
      automated: true,
      valueChange: 'dark: alpha 0.60 → 0.85; prota-deuter dark: color.green.50 α0.60 → color.green.200 α0.30',
    },
  ]],
];

describe('token deprecations: hand-written expectations', () => {
  for (const [set, path, deprecated, migration, replacements] of EXPECTED) {
    it(`${set} ${path}`, () => {
      const token = getToken(files[set], path);
      assert.equal(token.$deprecated, deprecated);
      assert.deepEqual(recordOf(token), { migration, replacements });
    });
  }
});

// ── 4. The helpers' actual output ────────────────────────────────────────────
// Each case is a whole file, so it passes dialtone-migrate's minified-file filter.

const PROPERTY = { spacing: 'padding', layout: 'width', border: 'border-width', radius: 'border-radius', any: 'width' };
const cssFile = declaration => `.fixture {\n  ${declaration};\n}\n\n`;
const jsFile = value => `// fixture\nconst value = '${value}';\nexport default value;\n\n`;

// What a helper must leave in place of one var(): the record's token when automated,
// otherwise the original.
const expectedValue = (name, entry) => (entry.token && entry.automated ? `var(${cssName(entry.token)})` : `var(${name})`);

// size-to-layout's manual-review comment, which names the token it follows.
const TODO = / \/\* TODO: (--dt-[a-z0-9-]+) .*? \*\//g;

// Runs the helper twice. With TODO comments removed, the output must equal `expected`
// exactly, and the only TODO allowed is one naming `todo`.
function check (problems, config, file, label, expected, todo = null) {
  const once = migrateFileContents(config, file, SETTLE);
  const todos = [...once.matchAll(TODO)].map(match => match[1]);
  const rest = once.replace(TODO, '');
  if (rest !== expected) problems.push(`${label}: expected ${expected.trim()}, got ${rest.trim()}`);
  if (todos.join() !== (todo ?? '')) problems.push(`${label}: TODO for ${todos.join() || 'nothing'}, expected ${todo ?? 'none'}`);
  if (migrateFileContents(config, once, SETTLE) !== once) problems.push(`${label}: a second run changed it`);
}

const recordsIn = (set, prefix) => INVENTORY[set]
  .filter(path => path.startsWith(prefix))
  .map(path => [path, recordOf(getToken(files[set], path))]);

describe('token deprecations: helper output', () => {
  it('size-to-layout makes exactly the automated swaps, by context', () => {
    const problems = [];
    for (const [path, record] of recordsIn('base/default', 'size.')) {
      const name = cssName(path);
      const layout = record.replacements.find(entry => entry.context === 'layout');
      // Negative and above-scale references that stay in place get a TODO.
      const flagged = path.endsWith('-negative') || Boolean(layout?.raw);
      const todoFor = entry => (flagged && !(entry.token && entry.automated) ? name : null);
      for (const entry of record.replacements) {
        const property = PROPERTY[entry.context];
        check(problems, sizeToLayout, cssFile(`${property}: var(${name})`), `${path} ${entry.context}`,
          cssFile(`${property}: ${expectedValue(name, entry)}`), todoFor(entry));
      }
      // A property with no route, and a string outside any declaration, follow the layout entry.
      const fallback = layout ?? record.replacements[0];
      check(problems, sizeToLayout, cssFile(`top: var(${name})`), `${path} top`,
        cssFile(`top: ${expectedValue(name, fallback)}`), todoFor(fallback));
      check(problems, sizeToLayout, jsFile(`var(${name})`), `${path} string`,
        jsFile(expectedValue(name, fallback)), todoFor(fallback));
    }
    assert.deepEqual(problems, []);
  });

  it('size-to-layout routes shorthands, crossing rules and border-width custom properties by the records', () => {
    const value = (path, context) => expectedValue(cssName(path),
      recordOf(getToken(files['base/default'], path)).replacements.find(item => item.context === context));
    const problems = [];
    check(problems, sizeToLayout, cssFile('margin: var(--dt-size-500) var(--dt-size-825)'), 'shorthand',
      cssFile(`margin: ${value('size.500', 'spacing')} ${value('size.825', 'spacing')}`));
    check(problems, sizeToLayout, '.a { padding: 0 }\n.b { top: var(--dt-size-500); }\n\n\n', 'crossing rule',
      `.a { padding: 0 }\n.b { top: ${value('size.500', 'layout')}; }\n\n\n`);
    check(problems, sizeToLayout, cssFile('--badge-border-width: var(--dt-size-500)'), 'border-width custom property',
      cssFile(`--badge-border-width: ${value('size.500', 'border')}`));
    assert.deepEqual(problems, []);
  });

  it('space-to-spacing makes exactly the automated swaps', () => {
    const problems = [];
    for (const [path, record] of [...recordsIn('base/default', 'space.'), ...recordsIn('root', 'space.')]) {
      for (const entry of record.replacements) {
        const property = PROPERTY[entry.context];
        check(problems, spaceToSpacing, cssFile(`${property}: var(${cssName(path)})`), `${path} ${entry.context}`,
          cssFile(`${property}: ${expectedValue(cssName(path), entry)}`));
      }
    }
    assert.deepEqual(problems, []);
  });

  it('success-to-positive makes exactly the automated swaps', () => {
    const problems = [];
    for (const set of ['theme/dp/default', 'theme/dp/dark', 'components/badge/default']) {
      for (const [path, record] of recordsIn(set, '')) {
        const [entry] = record.replacements;
        check(problems, successToPositive, cssFile(`color: var(${cssName(path)})`), `${set} ${path}`,
          cssFile(`color: ${expectedValue(cssName(path), entry)}`));
      }
    }
    assert.deepEqual(problems, []);
  });

  it('success-to-positive migrates the opaque surface as a variable and as classes', () => {
    const file = [
      '<template>',
      '  <div class="d-bgc-success-subtle-opaque h:d-bgc-success-subtle-opaque" />',
      '</template>',
      '<style>',
      '.a { background: var(--dt-color-surface-success-subtle-opaque); }',
      '</style>',
      '',
    ].join('\n');
    assert.equal(migrateFileContents(successToPositive, file, SETTLE), file.replaceAll('success', 'positive'));
  });
});

// ── Command gate ──────────────────────────────────────────────────────────────

describe('migration command gate', () => {
  const deprecations = computeDeprecations(inputs);

  it('is pinned to the exact published helper version', () => {
    assert.equal(HELPER_VERSION, '9.10.0');
  });

  it('renders only the exact-version, scoped, dry-run form, and nothing without a version', () => {
    assert.equal(
      renderMigrationCommand('size-to-layout', '10.18.0'),
      'npx --package @dialpad/dialtone-css@10.18.0 dialtone-migrate --only size-to-layout --dry-run',
    );
    assert.equal(renderMigrationCommand('size-to-layout', null), null);
    assert.throws(() => renderMigrationCommand('size-to-layout', '^10.18.0'));
    assert.throws(() => renderMigrationCommand('color-stops', '10.18.0'));
  });

  it('renders the pinned form for each record the migration changes, and nothing for the rest', () => {
    const pinned = id => `npx --package @dialpad/dialtone-css@${HELPER_VERSION} dialtone-migrate --only ${id} --dry-run`;
    assert.deepEqual(commandProjection().commands, Object.fromEntries(GATED_MIGRATIONS.map(id => [id, pinned(id)])));
    const wrong = Object.entries(lintProjection(deprecations))
      .filter(([, record]) => {
        const migrates = record.migration && record.replacements.some(entry => entry.token && entry.automated === true);
        return record.command !== (migrates ? pinned(record.migration) : undefined);
      })
      .map(([name]) => name);
    assert.deepEqual(wrong, []);
  });

  it('names no command anywhere while no version is set', () => {
    const lint = Object.entries(lintProjection(deprecations, null)).filter(([, record]) => 'command' in record);
    assert.deepEqual(lint.map(([name]) => name), []);
    assert.deepEqual(commandProjection(null).commands, Object.fromEntries(GATED_MIGRATIONS.map(id => [id, null])));
  });

  it('every migration command written by hand is the pinned form', () => {
    // Guides, skills and tests copy the command: each copy must be the pinned form and end the
    // command, and with no version set none may remain. Generated outputs are checked above and
    // by the generator's --check, and changelogs keep history.
    const ids = GATED_MIGRATIONS.join('|');
    let found = '';
    try {
      found = execFileSync('git', ['grep', '-n', '-E', `@dialpad/dialtone-css@[^ \`<$][^ \`]* dialtone-migrate|dialtone-migrate --only ['"]?(${ids})`,
        '--', '.', ':!scripts/tests/token-deprecations.test.mjs', ':!**/lib/generated/**', ':!**/CHANGELOG.md',
        ':!packages/dialtone-query-core/src/migration-commands.json'], { cwd: new URL('../..', import.meta.url), encoding: 'utf8' });
    } catch (error) {
      if (error.status !== 1) throw error; // git grep exits 1 when nothing matches
    }
    const otherVersion = line => [...line.matchAll(/@dialpad\/dialtone-css@([^ `<$][^ `]*) dialtone-migrate/g)]
      .some(([, version]) => version !== HELPER_VERSION);
    // The pinned form ends the command: nothing but a closing quote or the line end may follow it.
    const notPinned = line => [...line.matchAll(new RegExp(`dialtone-migrate --only ['"]?(${ids})\\b`, 'g'))].some(match => {
      const command = renderMigrationCommand(match[1]);
      const start = match.index - (command ?? '').indexOf('dialtone-migrate');
      return !command || !line.startsWith(command, start) || !/^(?:$|[`'"])/.test(line.slice(start + command.length));
    });
    const wrong = found.split('\n').filter(line => line && (otherVersion(line) || notPinned(line)));
    assert.deepEqual(wrong, []);
  });

  it('every hand-written npx dialtone-migrat* command names a published bin', () => {
    // dialtone-migrate --only <id> runs each migration script; per-script commands that no
    // package publishes send npx to the registry for a package that doesn't exist. Changelogs
    // and dated PRDs keep history.
    const bins = packagePath => Object.keys(JSON.parse(read(packagePath)).bin);
    const published = new Set([...bins('package.json'), ...bins('packages/dialtone-css/package.json')]);
    let found = '';
    try {
      found = execFileSync('git', ['grep', '-n', '-o', '-E', 'npx dialtone-migrat[a-z-]+',
        '--', '.', ':!**/CHANGELOG.md', ':!docs/prd/**'], { cwd: new URL('../..', import.meta.url), encoding: 'utf8' });
    } catch (error) {
      if (error.status !== 1) throw error; // git grep exits 1 when nothing matches
    }
    const unpublished = found.split('\n').filter(Boolean)
      .filter(line => !published.has(line.slice(line.lastIndexOf('npx ') + 4)));
    assert.deepEqual(unpublished, []);
  });

  it('the token source and the CSS migration data name no command', () => {
    const outputs = [
      ...Object.keys(INVENTORY).map(set => `packages/dialtone-tokens/tokens/${set}.json`),
      'packages/dialtone-css/postcss/migration-guidance.json',
      'packages/eslint-plugin-dialtone/lib/generated/migration-guidance.json',
    ];
    assert.deepEqual(outputs.filter(path => /dialtone-migrat|npx /.test(read(path))), []);
  });
});
