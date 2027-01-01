import { afterEach, expect, test } from 'vitest';
import { cp, mkdtemp, mkdir, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { createConsumerFixture, sha256 } from '../../../scripts/retrieval/fixtures.mjs';
import { discoverProjectData, resolveData, resolveProjectData } from '../src/node-data-resolver.js';
import { getComponentDetail, searchComponents, componentDocumentation } from '../src/index.js';
import { normalizeDeprecatedValues } from '../src/deprecation-entry.js';

let parent: string;
afterEach(async () => { if (parent) await rm(parent, { recursive: true, force: true, maxRetries: 5 }); });
const records = [{ displayName: 'DtButton', props: [{ name: 'legacy-prop' }] }];
async function fixture(profile = 'dt9-legacy', data: unknown = records) {
  parent = await mkdtemp(join(tmpdir(), 'dialtone-project-data-'));
  const app = await createConsumerFixture(parent, profile, { packages: {
    '@dialpad/dialtone': { 'dist/vue3/component-documentation.json': data },
  } });
  const pkg = join(app.dependencyRoot, 'node_modules/@dialpad/dialtone');
  const manifest = JSON.parse(await readFile(join(pkg, 'package.json'), 'utf8'));
  manifest.exports['./vue'] = './dist/vue3/entry.js';
  await writeFile(join(pkg, 'package.json'), JSON.stringify(manifest));
  await writeFile(join(pkg, 'dist/vue3/entry.js'), "import local from './button.js'; export { local as DtButton };\n");
  return { ...app, pkg };
}

test('installed selection hashes actual bytes, verifies exports, and keeps missing domains qualified', async () => {
  const app = await fixture();
  const context = resolveProjectData(app.dependencyRoot);
  expect(context.data.components[0].identity).toMatchObject({ kind: 'public', imports: [{ name: 'DtButton', verification: 'installed-export', version: '9.185.0' }] });
  expect(context.componentExports).toEqual(['DtButton']);
  const bytes = await readFile(join(app.pkg, 'dist/vue3/component-documentation.json'));
  expect(context.provenance.domains.components).toMatchObject({
    selection: 'installed', version: '9.185.0', hash: sha256(bytes),
  });
  expect(context.provenance.domains.tokens).toMatchObject({ selection: 'bundled', fallbackReason: 'missing-or-unreadable-dataset' });
  expect(context.provenance.domains.documentation.selection).toBe('bundled');
  await mkdir(join(app.dependencyRoot, '.git'));
  expect(resolveProjectData(app.dependencyRoot, parent).provenance.domains.icons.fallbackReason).toBe('package-not-declared-by-umbrella');
});

test('nested dependency roots are explicit and hoisting needs its own authorized boundary', async () => {
  const app = await fixture('nested-umbrella');
  expect(resolveProjectData(app.invocationRoot).provenance.domains.components.fallbackReason).toBe('project-root-or-manifest-unavailable');
  expect(resolveProjectData(app.dependencyRoot).data.sources.components.kind).toBe('local');
  await rename(join(app.dependencyRoot, 'node_modules'), join(app.directory, 'node_modules'));
  expect(resolveProjectData(app.dependencyRoot).data.sources.components.kind).toBe('bundled');
  expect(resolveProjectData(app.dependencyRoot, app.directory).data.sources.components.kind).toBe('local');
  await mkdir(join(app.dependencyRoot, '.git'));
  expect(resolveProjectData(app.dependencyRoot, app.directory).provenance.domains.components.fallbackReason).toBe('package-not-found-within-lookup-boundary');
  await rename(join(app.directory, 'node_modules'), join(parent, 'uninstalled-node-modules'));
  expect(resolveProjectData(app.dependencyRoot, app.directory).provenance.domains.components.fallbackReason).toBe('package-not-found-within-lookup-boundary');
});

test('a declared umbrella never borrows stray standalone or undeclared installations', async () => {
  const app = await fixture();
  const stray = join(app.dependencyRoot, 'node_modules/@dialpad/dialtone-vue');
  await mkdir(stray, { recursive: true });
  await writeFile(join(stray, 'package.json'), JSON.stringify({ name: '@dialpad/dialtone-vue', version: '4.3.1' }));
  await writeFile(join(stray, 'component-documentation.json'), JSON.stringify([{ displayName: 'DtStray' }]));
  expect(resolveProjectData(app.dependencyRoot).data.components.map(record => record.displayName)).toEqual(['DtButton']);
  await writeFile(join(app.dependencyRoot, 'package.json'), '{}');
  const context = resolveProjectData(app.dependencyRoot);
  expect(context.provenance.domains.components.fallbackReason).toBe('package-not-declared');
  expect(context.data.components.some(record => record.identity?.imports.some(route => route.verification === 'source-export'))).toBe(true);
});

test('symlinked packages are accepted inside the boundary and refused outside it', async () => {
  const app = await fixture();
  const stored = join(app.dependencyRoot, 'node_modules/.pnpm/local-package');
  await mkdir(join(stored, '..'), { recursive: true });
  await rename(app.pkg, stored);
  await symlink(stored, app.pkg);
  expect(resolveProjectData(app.dependencyRoot).data.sources.components.kind).toBe('local');
  const metadata = join(stored, 'dist/vue3/component-documentation.json');
  const escaped = join(app.dependencyRoot, 'outside-package-data.json');
  await rename(metadata, escaped);
  await symlink(escaped, metadata);
  expect(resolveProjectData(app.dependencyRoot).provenance.domains.components.fallbackReason).toBe('outside-lookup-boundary');
  await rm(metadata);
  await rename(escaped, metadata);
  await rm(app.pkg);
  const outside = join(parent, 'other-package');
  await rename(stored, outside);
  await symlink(outside, app.pkg);
  expect(resolveProjectData(app.dependencyRoot).provenance.domains.components).toMatchObject({ selection: 'bundled', fallbackReason: 'outside-lookup-boundary' });
  // Refused by where it is, before anything in it is read.
  await writeFile(join(outside, 'package.json'), '{');
  expect(resolveProjectData(app.dependencyRoot).provenance.domains.components.fallbackReason).toBe('outside-lookup-boundary');
});

// The MCP server waits out an install in one process, and Node remembers where a link first led.
test('a package relinked to another folder is read from there by the same process', async () => {
  const app = await fixture();
  const store = (name: string) => join(app.dependencyRoot, 'node_modules/.pnpm', name);
  await mkdir(join(app.dependencyRoot, 'node_modules/.pnpm'), { recursive: true });
  await rename(app.pkg, store('old'));
  await cp(store('old'), store('new'), { recursive: true });
  const manifest = JSON.parse(await readFile(join(store('new'), 'package.json'), 'utf8'));
  await writeFile(join(store('new'), 'package.json'), JSON.stringify({ ...manifest, version: '9.186.0' }));
  await symlink(store('old'), app.pkg);
  expect(resolveProjectData(app.dependencyRoot).provenance.domains.components.version).toBe('9.185.0');
  await rm(app.pkg);
  await symlink(store('new'), app.pkg);
  expect(resolveProjectData(app.dependencyRoot).provenance.domains.components).toMatchObject({ selection: 'installed', version: '9.186.0' });
});

test.each([null, { displayName: 'DtButton' }, [{ displayName: 'DtButton', props: {} }], [{ displayName: 'DtButton', props: [{ name: 'kind', values: 'primary' }] }], [{ displayName: 'DtButton', schemaVersion: 99 }]])('malformed component data falls back to qualified bundled metadata: %j', async data => {
  const app = await fixture('dt9-legacy', data);
  const context = resolveProjectData(app.dependencyRoot);
  expect(context.componentExports).toBeNull();
  expect(context.data.sources.components.kind).toBe('bundled');
  expect(context.data.components.some(record => record.identity?.kind === 'public')).toBe(true);
  expect(context.provenance.domains.components.fallbackReason).toBe('malformed-or-unsupported-dataset');
});

test('invalid explicit configuration preserves bundled discovery and source-qualified identity', () => {
  const context = resolveProjectData();
  expect(context.configured).toBe(false);
  expect(context.provenance.domains.components.fallbackReason).toBe('project-root-not-configured');
  expect(context.data.components.some(record => record.identity?.imports.length)).toBe(true);
  expect(resolveProjectData(undefined, '/absolute/workspace').provenance.domains.components.fallbackReason).toBe('project-root-required');
  const invalid = resolveProjectData('relative/app');
  expect(invalid.configured).toBe(true);
  for (const selected of [context, invalid]) {
    expect(selected.provenance.domains.documentation.fallbackReason).toBeNull();
    expect(selected.provenance.domains.componentDocumentation.fallbackReason).toBeNull();
  }
  expect(invalid.provenance.domains.components.fallbackReason).toBe('project-and-lookup-roots-must-be-absolute');
  for (const query of ['spinner', 'blank slate', 'flip switch']) {
    expect(searchComponents(query, invalid.data.components, componentDocumentation).results)
      .toEqual(searchComponents(query, context.data.components, componentDocumentation).results);
  }
  expect(getComponentDetail({ component: 'DtButton' }, invalid.data.components).match).toBe('exact');
  expect(getComponentDetail({ component: 'DtMadeUp' }, invalid.data.components).match).toBe('no-match');
  expect(invalid.data.components.flatMap(record => record.identity?.imports ?? [])
    .every(route => route.verification === 'source-export')).toBe(true);
});

test('workspace-root declarations apply only inside the explicit authorized boundary', async () => {
  const app = await fixture('nested-umbrella');
  await rename(join(app.dependencyRoot, 'node_modules'), join(app.directory, 'node_modules'));
  await rename(join(app.dependencyRoot, 'package.json'), join(app.directory, 'package.json'));
  await writeFile(join(app.dependencyRoot, 'package.json'), '{}');
  expect(resolveProjectData(app.dependencyRoot).data.sources.components.kind).toBe('bundled');
  const selected = resolveProjectData(app.dependencyRoot, app.directory);
  expect(selected.data.sources.components).toMatchObject({ kind: 'local', version: '10.5.1' });
  expect(selected.provenance.domains.documentation.fallbackReason).toBeNull();
  await mkdir(join(app.dependencyRoot, '.git'));
  expect(resolveProjectData(app.dependencyRoot, app.directory).data.sources.components.kind).toBe('bundled');
});

test('opted-in discovery selects the nearest declaring app above the working directory', async () => {
  const app = await fixture();
  const nested = join(app.dependencyRoot, 'src/components');
  await mkdir(nested, { recursive: true });
  expect(discoverProjectData(nested).provenance.domains.components).toMatchObject({ selection: 'installed', version: '9.185.0' });
  expect(discoverProjectData(relative(process.cwd(), nested)).provenance.domains.components.selection).toBe('installed');
  // A symlinked working directory walks up from its target, not from the link's parents.
  await symlink(nested, join(parent, 'link'));
  expect(discoverProjectData(join(parent, 'link')).provenance.domains.components.selection).toBe('installed');
  // The app's own manifest counts when it sits at the repository root.
  await mkdir(join(app.dependencyRoot, '.git'));
  expect(discoverProjectData(nested).provenance.domains.components.selection).toBe('installed');
  // A repository boundary between the working directory and the app ends the search.
  await mkdir(join(app.dependencyRoot, 'src/.git'));
  const stopped = discoverProjectData(nested);
  expect(stopped.provenance.domains.components).toMatchObject({ selection: 'bundled', fallbackReason: 'no-installed-dialtone-found' });
  expect(stopped.data.warnings).toEqual([expect.stringContaining('No package.json declaring Dialtone')]);
});

test('opted-in discovery reads parent-folder dependencies inside the repository, and only the app\'s own outside one', async () => {
  const app = await fixture('nested-umbrella');
  await rename(join(app.dependencyRoot, 'node_modules'), join(app.directory, 'node_modules'));
  expect(discoverProjectData(app.dependencyRoot).provenance.domains.components.selection).toBe('bundled');
  await mkdir(join(app.directory, '.git'));
  expect(discoverProjectData(app.dependencyRoot).provenance.domains.components).toMatchObject({ selection: 'installed', version: '10.5.1' });
});

test('invalid JSON is distinguished from a missing installed dataset', async () => {
  const app = await fixture();
  await writeFile(join(app.pkg, 'dist/vue3/component-documentation.json'), '{');
  expect(resolveProjectData(app.dependencyRoot).provenance.domains.components.fallbackReason).toBe('malformed-or-unsupported-dataset');
});

test('standalone, CSS-only and icons-only installs select only their installed domains', async () => {
  parent = await mkdtemp(join(tmpdir(), 'dialtone-project-data-'));
  const standalone = await createConsumerFixture(parent, 'standalone-vue3-legacy', { packages: {
    '@dialpad/dialtone-vue': { 'dist/component-documentation.json': [{ displayName: 'emoji_picker' }] },
  } });
  const pkg = join(standalone.dependencyRoot, 'node_modules/@dialpad/dialtone-vue');
  const manifest = JSON.parse(await readFile(join(pkg, 'package.json'), 'utf8'));
  manifest.exports['.'] = './dist/entry.js';
  await writeFile(join(pkg, 'package.json'), JSON.stringify(manifest));
  await writeFile(join(pkg, 'dist/entry.js'), "import local from './picker.js'; export { local as DtEmojiPicker };\n");
  const selected = resolveProjectData(standalone.dependencyRoot);
  expect(selected.data.components[0].displayName).toBe('DtEmojiPicker');
  expect(selected.data.components[0].identity?.imports[0].from).toBe('@dialpad/dialtone-vue');
  const cssOnly = await createConsumerFixture(parent, 'standalone-vue3-legacy', { packages: {
    '@dialpad/dialtone-css': {
      'lib/dist/dialtone-docs.json': { 'd-local': { values: [{ prop: 'padding', value: '1rem' }] } },
      'lib/dist/tokens-docs.json': { '--dt-local': { default: { value: '1rem' } } },
    },
  } });
  const css = resolveProjectData(cssOnly.dependencyRoot);
  expect(css.data.sources.utilities.kind).toBe('local');
  expect(css.data.sources.tokens.kind).toBe('local');
  expect(css.data.sources.components.kind).toBe('bundled');
  const partial = await createConsumerFixture(parent, 'partial-install', { packages: {
    '@dialpad/dialtone-icons': { 'dist/keywords-icons.json': { categories: { ui: { bell: ['notification'] } } } },
  } });
  const result = resolveProjectData(partial.dependencyRoot);
  expect(result.provenance.domains.icons).toMatchObject({ selection: 'installed', version: '5.2.0' });
  expect(result.data.sources.components.kind).toBe('bundled');
  expect(result.componentExports).toBeNull();
  await writeFile(join(partial.dependencyRoot, 'node_modules/@dialpad/dialtone-icons/dist/keywords-icons.json'), JSON.stringify({ schemaVersion: 99, categories: {} }));
  expect(resolveProjectData(partial.dependencyRoot).data.sources.icons.kind).toBe('bundled');
});

test('both readers drop a malformed deprecation field from that token only', async () => {
  const entries = [
    { context: 'spacing', token: '--dt-spacing-50', automated: true, source: 'newer data' },
    { context: 'layout', token: null, note: 'no layout token at 4px', automated: 'no' },
  ];
  const tokens = {
    '--dt-size-300': { base: { value: '4px' }, metadata: { deprecated: true, alternatives: [], replacementsByContext: entries, migration: 'size-to-layout' } },
    '--dt-size-400': { base: { value: '8px' }, metadata: { deprecated: true, alternatives: [], replacementsByContext: [{ context: 'layout', token: null }], migration: 7 } },
    '--dt-space-400': { base: { value: '8px' }, metadata: { deprecated: true, alternatives: ['--dt-spacing-100'] } },
    '--dt-space-500': { base: { value: '16px' }, metadata: { deprecated: true, alternatives: ['--dt-spacing-200'], replacementsByContext: [{ context: '', token: '' }] } },
  };
  parent = await mkdtemp(join(tmpdir(), 'dialtone-project-data-'));
  const app = await createConsumerFixture(parent, 'dt9-legacy', { packages: {
    '@dialpad/dialtone': { 'dist/css/tokens-docs.json': tokens },
  } });
  const mcp = resolveProjectData(app.dependencyRoot);
  expect(mcp.provenance.domains.tokens.selection).toBe('installed');
  for (const data of [mcp.data, resolveData(false, app.dependencyRoot)]) {
    expect(data.sources.tokens).toMatchObject({ kind: 'local', package: '@dialpad/dialtone' });
    // A malformed optional field goes; the entry, its unknown keys and the other entries stay.
    expect(data.tokens['--dt-size-300'].metadata).toEqual({
      ...tokens['--dt-size-300'].metadata,
      replacementsByContext: [entries[0], { context: 'layout', token: null, note: 'no layout token at 4px' }],
    });
    // A gap without a note is unusable, so the whole list goes; so does a non-string migration.
    expect(data.tokens['--dt-size-400'].metadata).toEqual({ deprecated: true, alternatives: [] });
    expect(data.tokens['--dt-space-400']).toEqual(tokens['--dt-space-400']);
    // Blank labels or targets aren't advice, so the token keeps its flat alternatives.
    expect(data.tokens['--dt-space-500'].metadata).toEqual({ deprecated: true, alternatives: ['--dt-spacing-200'] });
  }
});

test('both readers drop a malformed deprecated-value field or entry and still load the installed set', async () => {
  const gap = { value: 'inverted', replacement: null, note: 'Use the v-dt-mode directive instead.', source: 'newer data' };
  const kind = { name: 'kind', values: ['primary', 'inverted', 'muted', 'old'], deprecatedValues: [
    { ...gap, automated: 'no' },
    { value: 'muted', replacement: null },
    { value: '', replacement: 'primary' },
    { value: 'old', replacement: 'primary', valueChange: 7 },
  ] };
  const app = await fixture('dt9-legacy', [{ displayName: 'DtButton', props: [kind, { name: 'size', deprecatedValues: 'sm' }] }]);
  for (const data of [resolveProjectData(app.dependencyRoot).data, resolveData(false, app.dependencyRoot)]) {
    // The installed set is still selected, so the validity check doesn't read the field.
    expect(data.sources.components.kind).toBe('local');
    // A malformed field goes; so does an entry with no value, or a gap with no note. A non-array list goes.
    expect(data.components[0].props).toEqual([
      { ...kind, deprecatedValues: [gap, { value: 'old', replacement: 'primary' }] },
      { name: 'size' },
    ]);
    expect(normalizeDeprecatedValues(data.components)).toBe(data.components);
  }
});

test('the CLI reader, which skips the validity check, drops records and members it cannot read and keeps the rest', async () => {
  const around = { value: 'around', replacement: 'space-around' };
  const app = await fixture('dt9-legacy', [null, { props: [] }, { displayName: 'DtButton', props: {}, events: [null, { name: 'click' }] }, { displayName: 'DtStack', props: [null, { name: 'justify', deprecatedValues: [null, around] }] }, { displayName: 'DtBadge', schemaVersion: 2, identity: { aliases: {} } }]);
  const { components } = resolveData(false, app.dependencyRoot);
  expect(components.map(({ displayName, props, events }) => ({ displayName, props, events }))).toEqual([
    { displayName: 'DtButton', props: undefined, events: [{ name: 'click' }] },
    { displayName: 'DtStack', props: [{ name: 'justify', deprecatedValues: [around] }], events: undefined },
    { displayName: 'DtBadge', props: undefined, events: undefined },
  ]);
  expect(searchComponents('justify', components).results.map(result => result.name)).toEqual(['DtStack']);
});

test('the CLI reader falls back to bundled components when the installed file is not a list', async () => {
  const app = await fixture('dt9-legacy', {});
  expect(resolveData(false, app.dependencyRoot).sources.components.kind).toBe('bundled');
});
