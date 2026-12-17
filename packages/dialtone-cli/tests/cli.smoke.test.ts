import { describe, test, expect, onTestFinished } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CLI = fileURLToPath(new URL('../build/index.js', import.meta.url));
// Any debug tag, not just the ones silenceDebug knows, so a new core tag that leaks fails here.
const DEBUG_TAG = /DEBUG\]|\[FILTER\]/;

// Runs the built CLI, by default on its bundled data, so results don't depend on what's installed.
// stderr can also carry an "Update available" notice, so stderr checks use toContain.
function run(args: string[], { cwd = process.cwd(), bundled = true, env = {} as NodeJS.ProcessEnv } = {}) {
  const r = spawnSync(process.execPath, [CLI, ...(bundled ? ['--bundled'] : []), ...args], {
    cwd,
    encoding: 'utf-8',
    // spawnSync blocks, so the test timeout can't interrupt it. This bounds a hung CLI.
    timeout: 15000,
    // A developer's own DIALTONE_DEBUG=1 would otherwise print the debug lines the last test checks for.
    env: { ...process.env, DIALTONE_DEBUG: '', ...env },
  });
  // Surface a timeout or spawn failure as itself, not as a wrong exit code.
  if (r.error) throw r.error;
  return r;
}

function write(path: string, content: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(content));
}

// A temp app that doesn't declare @dialpad/dialtone, with only @dialpad/dialtone-vue installed,
// the way pnpm installs it: the package lives under node_modules/.pnpm and is symlinked into place.
function appWithDialtoneVue(verifiedEntry = true): string {
  const root = mkdtempSync(join(tmpdir(), 'dialtone-cli-smoke-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, '.git')); // so a package.json above tmpdir can't declare Dialtone for it
  write(join(root, 'package.json'), { name: 'fixture-app' });
  const vue = join(root, 'node_modules/.pnpm/@dialpad+dialtone-vue@4.0.2/node_modules/@dialpad/dialtone-vue');
  // Like the real package: the data file sits in dist/, reached through the exports map.
  write(join(vue, 'package.json'), { name: '@dialpad/dialtone-vue', version: '4.0.2', exports: { '.': { import: './dist/dialtone-vue.js' }, './component-documentation.json': './dist/component-documentation.json' } });
  write(join(vue, 'dist/component-documentation.json'), [{ displayName: 'DtButton' }]);
  if (verifiedEntry) writeFileSync(join(vue, 'dist/dialtone-vue.js'), "import button from './button.js'; export { button as DtButton };");
  mkdirSync(join(root, 'node_modules/@dialpad'));
  symlinkSync(vue, join(root, 'node_modules/@dialpad/dialtone-vue'), 'dir');
  return root;
}

// Longer than the spawn timeout, so a hung CLI fails as ETIMEDOUT.
describe('dialtone CLI (built)', { timeout: 30_000 }, () => {
  test('update advice preserves stdout and does not choose an installation mode', () => {
    const directory = mkdtempSync(join(tmpdir(), 'dialtone-update-notice-'));
    onTestFinished(() => rmSync(directory, { recursive: true, force: true }));
    const registry = join(directory, 'registry.mjs');
    writeFileSync(registry, "globalThis.fetch = async () => new Response(JSON.stringify({ version: '99.0.0' }));\n");
    const result = run(['token', '--name=--dt-spacing-100', '--format', 'json'], {
      env: { NODE_OPTIONS: `--import=${pathToFileURL(registry).href}` },
    });
    expect(result.status).toBe(0);
    expect(() => JSON.parse(result.stdout)).not.toThrow();
    expect(result.stderr).toContain('https://dialtone.dialpad.com/guides/cli/#update-the-cli');
    expect(result.stderr).not.toMatch(/\bnpm (?:install|update)\b/);
  });

  test.each(['component', 'prompt'])('%s: a non-exact name exits 1 with empty stdout and candidates on stderr', (command) => {
    const r = run([command, 'list', '--format', 'json']);
    expect(r.status).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('No component named "list". Did you mean:');
  });

  test.each(['component', 'prompt'])('%s: a deprecated exact name keeps JSON stdout clean and warns on stderr', (command) => {
    const r = run([command, 'DtIcon', '--format', 'json']);
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).name).toBe('DtIcon');
    expect(r.stderr).toContain('Note: DtIcon is deprecated.');
  });

  // prompt builds its JSON import field itself, not through a formatter, so formatters.test.ts can't cover it.
  test('prompt --format json uses the source-verified standalone route on bundled data', () => {
    const r = run(['prompt', 'DtButton', '--format', 'json']);
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).import).toBe("import { DtButton } from '@dialpad/dialtone-vue'");
  });

  test('prompt --format json keeps slots as names and marks the deprecated ones beside them', () => {
    const json = JSON.parse(run(['prompt', 'DtButton', '--format', 'json']).stdout);
    expect(json.slots).toContain('icon');
    expect(json.slots.every((slot: unknown) => typeof slot === 'string')).toBe(true);
    expect(json.deprecatedSlots).toEqual({ icon: 'Use startIcon, endIcon, blockStartIcon or blockEndIcon' });
  });

  test('prompt --format json imports from the project\'s own @dialpad/dialtone-vue', () => {
    const r = run(['prompt', 'DtButton', '--format', 'json'], { cwd: appWithDialtoneVue(), bundled: false });
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).import).toBe("import { DtButton } from '@dialpad/dialtone-vue'");
    expect(JSON.parse(r.stdout).identity.imports[0]).toMatchObject({ verification: 'installed-export', version: '4.0.2' });
  });

  test('every command still runs on installed component data with unreadable parts', () => {
    const cwd = appWithDialtoneVue();
    const data = join(cwd, 'node_modules/@dialpad/dialtone-vue/dist/component-documentation.json');
    for (const content of [[null, { displayName: 'DtButton', props: [null, { name: 'kind' }], events: {} }], {}]) {
      write(data, content);
      for (const args of [['component', 'DtButton', '--prop', 'kind'], ['search', 'button'], ['prompt', 'DtButton'], ['token', '--name=--dt-spacing-100']]) {
        expect(run(args, { cwd, bundled: false }).status, `${JSON.stringify(content)} ${args.join(' ')}`).toBe(0);
      }
    }
  });

  test('prompt JSON withholds imports when the installed export entry cannot be verified', () => {
    const r = run(['prompt', 'DtButton', '--format', 'json'], { cwd: appWithDialtoneVue(false), bundled: false });
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).import).toBeNull();
    expect(JSON.parse(r.stdout).identity).toMatchObject({ kind: 'unknown', imports: [] });
  });

  test('reads the project\'s own @dialpad/dialtone-vue when Node preserves symlinks', () => {
    // Node then resolves files through the pnpm symlink instead of the package's real path.
    const r = run(['prompt', 'DtButton', '--format', 'json'], { cwd: appWithDialtoneVue(), bundled: false, env: { NODE_PRESERVE_SYMLINKS: '1' } });
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).import).toBe("import { DtButton } from '@dialpad/dialtone-vue'");
  });

  test('names the project\'s own @dialpad/dialtone-vue as the data source on stderr', () => {
    const r = run(['prompt', 'DtButton'], { cwd: appWithDialtoneVue(), bundled: false });
    expect(r.status).toBe(0);
    expect(r.stderr).toContain('Using local Dialtone data: @dialpad/dialtone-vue@4.0.2 (utilities: bundled, tokens: bundled, icons: bundled, docs: bundled)');
  });

  test('token --name accepts a canonical CSS token identifier', () => {
    const r = run(['token', '--name=--dt-spacing-100', '--values', '--format', 'json']);
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).name).toBe('--dt-spacing-100');
  });

  test('token --name with a name that does not exist exits 1, even when it contains a property word', () => {
    const r = run(['token', '--name=--dt-layout-height-24px', '--values', '--format', 'json']);
    expect(r.status).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('No token found matching "--dt-layout-height-24px".');
  });

  test('explicit legacy token warns and preserves qualified migration metadata in JSON', () => {
    const r = run(['token', '--name=--dt-space-400', '--values', '--format', 'json']);
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout)).toMatchObject({ name: '--dt-space-400', metadata: { deprecated: true, alternatives: ['--dt-spacing-100'] } });
    expect(r.stderr).toContain('--dt-spacing-100');
  });

  test('a deprecated size token keeps the JSON name list and gives per-context advice on stderr', () => {
    const r = run(['token', '--name=--dt-size-300', '--format', 'json']);
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout)[0]).toBe('--dt-size-300');
    expect(r.stderr).toContain('spacing → --dt-spacing-50');
    expect(r.stderr).toContain('layout → no token: no layout token at 4px');
  });

  test('--values carries the per-context entries in JSON and prints them in minimal output', () => {
    const json = run(['token', '--name=--dt-size-300', '--values', '--format', 'json']);
    expect(JSON.parse(json.stdout).metadata).toMatchObject({ migration: 'size-to-layout', replacementsByContext: expect.arrayContaining([{ context: 'spacing', token: '--dt-spacing-50', automated: true }]) });
    const minimal = run(['token', '--name=--dt-size-300', '--values']);
    expect(minimal.stdout).toContain('  Deprecated: Deprecated in Dialtone 10.');
    expect(minimal.stdout).toContain('    spacing → --dt-spacing-50');
  });

  test('docs JSON retains known directives and reports missing identifiers on stderr', () => {
    const r = run(['docs', 'v-dt-tooltip and v-dt-nope', '--format', 'json']);
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).map(record => record.docId)).toEqual(['directives/tooltip']);
    expect(r.stderr).toContain('No directive documentation found for "nope".');
  });

  test.each([
    { args: ['--props', '--describe'] },
    { args: ['--prop', 'kind'] },
  ])('component prop warnings survive readable options $args', ({ args }) => {
    const result = run(['component', 'DtLink', ...args]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Deprecated: Use tone');
  });

  test('props-only Markdown output includes the deprecation notice in its table', () => {
    const result = run(['component', 'DtLink', '--props', '--format', 'markdown']);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/^\| Prop \| Type \| Description \| Values \|\r?\n/);
    expect(result.stdout).toContain('| kind | string | Deprecated: Use tone |  |');
  });

  test('single-prop JSON preserves tags without adding display text', () => {
    const result = run(['component', 'DtLink', '--prop', 'kind', '--format', 'json']);
    expect(result.status).toBe(0);
    const prop = JSON.parse(result.stdout);
    expect(prop).toMatchObject({ name: 'kind', tags: { deprecated: [{ description: 'Use tone', title: 'deprecated' }] } });
    expect(result.stdout).not.toContain('Deprecated:');
  });

  test('nondeprecated single-prop output has no warning', () => {
    const result = run(['component', 'DtLink', '--prop', 'href']);
    expect(result.status).toBe(0);
    expect(result.stdout).not.toContain('Deprecated');
  });

  test('prints no debug lines by default', () => {
    const r = run(['search', 'button']);
    expect(r.status).toBe(0);
    expect(r.stderr).not.toMatch(DEBUG_TAG);
  });

  test('broad search keeps concrete utility facts ahead of partial component hints', () => {
    const r = run(['search', 'padding 8px', '--format', 'json', '--limit', '0']);
    expect(r.status).toBe(0);
    const results = JSON.parse(r.stdout);
    const box = results.findIndex((result: { name: string }) => result.name === 'DtBox');
    const utility = results.findIndex((result: { type: string; name: string }) => result.type === 'utility-class' && result.name === 'd-p-100');
    expect(utility).toBeGreaterThanOrEqual(0);
    expect(box).toBeGreaterThan(utility);
    expect(results[0].type).toBe('utility-class');
    expect(r.stderr).not.toMatch(DEBUG_TAG);
  });

  test('docs exact-ID selection is additive and returns the full record in the existing JSON array shape', () => {
    const exact = run(['docs', '--id', 'examples/button-disabled-tooltip', '--format', 'json']);
    expect(exact.status).toBe(0);
    const records = JSON.parse(exact.stdout);
    expect(records).toHaveLength(1);
    expect(records[0].content).toContain('aria-label="Place Call (with tooltip)"');
    expect(records[0].content).toContain('aria-disabled="true"');
    expect(records[0].content).toContain('app.use(DtTooltipDirective)');
    const unknown = run(['docs', '--id', 'examples/unknown']);
    expect(unknown.status).toBe(1);
    const recovery = unknown.stderr.split('\n').find(line => line.includes('Available example IDs')) ?? '';
    const ids = recovery.match(/examples\/\S+?(?=, |\.(?:\s|$)|$)/g) ?? [];
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThanOrEqual(3);
    for (const id of ids) expect(run(['docs', '--id', id, '--format', 'json']).status).toBe(0);
    expect(run(['docs', 'button', '--id', 'examples/button-default']).status).toBe(1);
  });

  test('component examples point to exact example IDs with CLI syntax', () => {
    const r = run(['component', 'DtButton', '--examples']);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('examples/button-default: dialtone docs --id examples/button-default');
    expect(r.stdout).not.toContain('get_documentation');
    expect(run(['component', 'DtStack', '--examples']).stdout).not.toContain('examples/button-');
    expect(run(['docs', 'how do I show a tooltip on a disabled button']).stdout).toContain('examples/button-disabled-tooltip');
  });

  test('utility discovery provides its selected source example command', () => {
    expect(run(['utility', 'd-ww-normal']).stdout)
      .toContain('examples/utility-word-wrap-normal: dialtone docs --id examples/utility-word-wrap-normal');
  });

  test('utility output marks a deprecated class in minimal and markdown', () => {
    expect(run(['utility', 'd-stack8']).stdout).toMatch(/^d-stack8: Deprecated: .+\n  Docs: https:\/\//m);
    expect(run(['utility', 'd-stack8', '--format', 'markdown']).stdout).toMatch(/^- \*\*d-stack8\*\* — .+\n  - Deprecated: .+\n  - Docs: https:\/\//m);
    expect(run(['utility', 'd-fw-bold']).stdout).toContain('\n  Use instead: d-headline-*, d-body-*');
    expect(run(['utility', 'd-fw-bold', '--format', 'markdown']).stdout).toContain('Use instead: d-headline-\\*, d-body-\\*');
    const unflagged = run(['utility', 'd-stack--row']).stdout;
    expect(unflagged).toMatch(/^  d-stack--row\s/m);
    expect(unflagged).not.toContain('Deprecated');
  });
});

test('docs context has bounded native continuation while ordinary JSON remains an array', () => {
  const id = 'examples/toggle-base-styles';
  const first = run(['docs', '--id', id, '--context', '--limit', '1', '--format', 'json']);
  expect(first.status).toBe(0);
  const result = JSON.parse(first.stdout);
  expect(result.match).toBe('exact');
  expect(result.items).toHaveLength(1);
  expect(result.continuation).toMatchObject({ tool: 'dialtone docs', arguments: { id, context: true, limit: 1, offset: 1 } });
  const next = run(['docs', '--id', id, '--context', '--limit', '1', '--offset', '1', '--format', 'json']);
  expect(next.status).toBe(0);
  expect(JSON.parse(next.stdout).items[0]).not.toEqual(result.items[0]);
  const plain = run(['docs', '--id', id, '--format', 'json']);
  expect(Array.isArray(JSON.parse(plain.stdout))).toBe(true);
  const search = run(['docs', 'toggle accessibility', '--limit', '1']);
  expect(search.stdout).toMatch(/dialtone docs --id '?components\/toggle#/);
  for (const args of [['--context'], ['--offset', '1', '--id', id]]) {
    expect(run(['docs', ...args]).status).toBe(1);
  }
});

test.each([
  { mode: 'search', args: ['toggle'] },
  { mode: 'exact ID', args: ['--id', 'examples/toggle-base-styles'] },
  { mode: 'context', args: ['--id', 'examples/toggle-base-styles', '--context'] },
])('docs rejects unsupported formats in $mode mode', ({ args }) => {
  const result = run(['docs', ...args, '--format', 'yaml']);
  expect(result.status).toBe(1);
  expect(result.stdout).toBe('');
  expect(result.stderr).toContain('--format');
  expect(result.stderr).toContain('yaml');
  expect(result.stderr).toMatch(/minimal.*markdown.*json/);
});

test.each(['0x10', '1e1', ' 5 ', '', '1.5', '10abc', '01'])('docs rejects malformed pagination %j', (value) => {
  for (const args of [
    ['docs', 'toggle', '--limit', value],
    ['docs', '--id', 'examples/toggle-base-styles', '--context', '--limit', value],
    ['docs', '--id', 'examples/toggle-base-styles', '--context', '--offset', value],
  ]) {
    const result = run(args);
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(args.includes('--offset') ? '--offset' : '--limit');
  }
});

test.skipIf(!existsSync('/bin/zsh'))('printed documentation section arguments work with zsh extendedglob', () => {
  const prefix = 'dialtone docs --id ';
  const search = run(['docs', 'toggle accessibility', '--limit', '1']);
  const command = search.stdout.split('\n').find(line => line.startsWith(prefix) && line.includes('components/toggle#'));
  expect(command).toBeDefined();
  const result = spawnSync('/bin/zsh', ['-f', '-o', 'extendedglob', '-c', `print -r -- ${command!.slice(prefix.length)}`], { encoding: 'utf8' });
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toMatch(/^components\/toggle#/);
});

test('missing documentation context explains recovery on stderr and retains JSON no-match', () => {
  const id = 'components/not-a-real-context-id';
  const result = run(['docs', '--id', id, '--context', '--format', 'json']);
  expect(result.status).toBe(1);
  expect(JSON.parse(result.stdout)).toMatchObject({ match: 'no-match', items: [] });
  expect(result.stderr).toContain(id);
  expect(result.stderr).toContain('dialtone docs');
});
