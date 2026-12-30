// The pieces that decide which Dialtone answers: the installed-data check, the launcher and finder
// that the two registrations run, the --app path rules and the hand-off to the pinned version.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Linter } from 'eslint';
import { installedProblems, packageProblem } from '../src/setup/installed.ts';
import { findInstalledServer, resolveApp, shellArg } from '../src/setup/paths.ts';
import { FIND, launcherSource } from '../src/setup/launcher.ts';
import { iconsFiles, manifest, tempRepo, umbrellaFiles, vueFiles, cssFiles, write } from './setup-fixtures.mjs';

const server = fileURLToPath(new URL('../build/index.js', import.meta.url));

const app = (spec) => manifest({ '@dialpad/dialtone': spec });

test('installed check: a complete umbrella passes', (t) => {
  const root = tempRepo(t, { 'package.json': app('10.0.0'), ...umbrellaFiles('10.0.0') });
  const { problems, context } = installedProblems(root);
  assert.deepEqual(problems, []);
  assert.equal(context.provenance.domains.tokens.selection, 'installed');
});

test('installed check: a half install and a wrong version are named', (t) => {
  const root = tempRepo(t, { 'package.json': app('10.1.0'), ...umbrellaFiles('10.0.0') });
  assert.match(installedProblems(root).problems.join('\n'), /@dialpad\/dialtone 10\.0\.0 .*10\.1\.0/);
  const half = umbrellaFiles('10.1.0');
  delete half['node_modules/@dialpad/dialtone/dist/css/tokens-docs.json'];
  const partial = tempRepo(t, { 'package.json': app('^10.0.0'), ...half });
  assert.match(installedProblems(partial).problems.join('\n'), /tokens/);
});

test('installed check: required domains follow the declarations', (t) => {
  const vueOnly = tempRepo(t, { 'package.json': manifest({ '@dialpad/dialtone-vue': '^3.0.0' }), ...vueFiles('3.1.0') });
  assert.deepEqual(installedProblems(vueOnly).problems, []);
  const cssOnly = tempRepo(t, { 'package.json': manifest({ '@dialpad/dialtone-css': '8.0.0' }), ...cssFiles('8.0.0') });
  assert.deepEqual(installedProblems(cssOnly).problems, []);
  const icons = manifest({ '@dialpad/dialtone-icons': '^9.0.0' });
  const noIcons = tempRepo(t, { 'package.json': icons, ...iconsFiles('8.0.0') });
  assert.match(installedProblems(noIcons).problems.join('\n'), /dialtone-icons 8\.0\.0/);
});

test('installed check: catalog and workspace ranges are noted, not failed', (t) => {
  const root = tempRepo(t, { 'package.json': app('catalog:'), ...umbrellaFiles('10.0.0') });
  const result = installedProblems(root);
  assert.deepEqual(result.problems, []);
  assert.match(result.notes.join('\n'), /catalog:/);
});

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function startServer (cwd, waitMs, nodeArgs = []) {
  const child = spawn(process.execPath, [...nodeArgs, server, '--installed', '--require-installed'], {
    cwd,
    env: { ...process.env, DIALTONE_WAIT_UNTIL: String(Date.now() + waitMs) },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  return { child, stderr: () => stderr, closed: once(child, 'close') };
}

test('--require-installed exits non-zero, saying why, when the install never completes', async (t) => {
  const root = tempRepo(t, { 'package.json': app('10.0.0') });
  const run = startServer(root, 500);
  // A server that starts anyway must exit, not hang the test.
  run.child.stdin.end();
  const [code] = await run.closed;
  assert.equal(code, 1);
  assert.match(run.stderr(), /install dependencies, then reconnect/);
  assert.doesNotMatch(run.stderr(), /running on stdio/);
});

test('--require-installed starts once an install finishes while it waits', async (t) => {
  const files = umbrellaFiles('10.0.0');
  const late = 'node_modules/@dialpad/dialtone/dist/css/tokens-docs.json';
  const { [late]: tokens, ...first } = files;
  const root = tempRepo(t, { 'package.json': app('10.0.0'), ...first });
  const run = startServer(root, 20000);
  t.after(() => run.child.kill('SIGKILL'));
  await pause(1500);
  assert.doesNotMatch(run.stderr(), /running on stdio/);
  write(join(root, late), tokens);
  for (let i = 0; i < 100 && !/running on stdio/.test(run.stderr()); i += 1) await pause(100);
  assert.match(run.stderr(), /running on stdio/);
  run.child.stdin.end();
  await run.closed;
});

// A stand-in server at `version`, which answers with that version unless given another script.
const versionedServer = (version, script = `process.stdout.write('${version}');\n`) => ({
  'node_modules/@dialpad/dialtone-mcp-server/package.json':
    { name: '@dialpad/dialtone-mcp-server', version, type: 'module' },
  'node_modules/@dialpad/dialtone-mcp-server/build/index.js': script,
  'node_modules/@dialpad/dialtone-mcp-server/launcher/mcp-server.mjs': '//\n',
});

// Runs the launcher in an app declaring `spec` with server `version` installed.
function launch (t, spec, version, waitMs, { args = [], nodeArgs = [], files = {} } = {}) {
  const root = tempRepo(t, {
    '.dialtone/mcp-server.mjs': launcherSource('.'),
    'package.json': manifest({ '@dialpad/dialtone-mcp-server': spec }),
    ...versionedServer(version),
    ...files,
  });
  const until = Date.now() + waitMs;
  const child = spawn(process.execPath, [...nodeArgs, '.dialtone/mcp-server.mjs', ...args], {
    cwd: root, env: { ...process.env, DIALTONE_WAIT_UNTIL: String(until) },
  });
  let answer = '';
  child.stdout.on('data', (chunk) => { answer += chunk; });
  let errors = '';
  child.stderr.on('data', (chunk) => { errors += chunk; });
  const done = once(child, 'close').then(() => ({ answer, waited: Date.now() >= until }));
  return { root, done, errors: () => errors };
}

// Preloaded to report each read of the server's manifest. Read number `goneOn` fails, as in a reinstall.
const manifestReads = (goneOn = 0) => `data:text/javascript,${encodeURIComponent(`
  import fs from 'node:fs';
  import { syncBuiltinESMExports } from 'node:module';
  const real = fs.readFileSync;
  let reads = 0;
  fs.readFileSync = (path, ...rest) => {
    if (!/dialtone-mcp-server.package\\.json$/.test(path)) return real(path, ...rest);
    if (++reads === ${goneOn}) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    const content = real(path, ...rest);
    process.stderr.write('manifest read ' + reads + '\\n');
    return content;
  };
  syncBuiltinESMExports();
  process.on('exit', () => process.stderr.write('manifest reads: ' + reads));
`)}`;

test('the launcher waits for the declared server to replace an older one', async (t) => {
  const run = launch(t, '2.1.0', '2.0.0', 10000, { nodeArgs: ['--import', manifestReads()] });
  // The second read is the old server's version: replace it only once the launcher has seen that.
  for (let i = 0; i < 100 && !/manifest read 2\n/.test(run.errors()); i += 1) await pause(100);
  assert.match(run.errors(), /manifest read 2\n/);
  for (const [path, content] of Object.entries(versionedServer('2.1.0'))) write(join(run.root, path), content);
  assert.deepEqual(await run.done, { answer: '2.1.0', waited: false });
});

test('the launcher starts what is installed at the deadline when it never fits', async (t) => {
  const stale = [['2.1.0', '2.0.0'], ['^2.1.0', '2.0.0'], ['^2.0.0', '3.0.0'], ['~2.0.0', '2.1.0'],
    ['2.0.0-next.2', '2.0.0-next.1'], ['2.0.0', '2.1.0'],
    ['^0.2.0', '0.3.0'], ['^0.0.2', '0.0.3']];
  await Promise.all(stale.map(async ([spec, version]) => {
    assert.deepEqual(await launch(t, spec, version, 1500).done, { answer: version, waited: true }, spec);
  }));
});

test('the launcher starts at once on a build suffix or a prerelease range', async (t) => {
  const fitting = [['2.10.0', '2.10.0+ci.1'], ['^2.10.0', '2.10.0+ci.1'], ['^2.1.0-next.1', '2.0.0'], ['^0.2.0', '0.2.1']];
  await Promise.all(fitting.map(async ([spec, version]) => {
    assert.deepEqual(await launch(t, spec, version, 10000).done, { answer: version, waited: false }, `${spec} ${version}`);
  }));
  const unreadable = launch(t, '2.1.0', '2.0.0', 10000, { files: { 'package.json': '{' } });
  assert.deepEqual(await unreadable.done, { answer: '2.0.0', waited: false });
});

test('the launcher looks again when the server’s manifest is gone mid-read', async (t) => {
  const run = launch(t, '2.1.0', '2.1.0', 10000, { nodeArgs: ['--import', manifestReads(2)] });
  assert.deepEqual(await run.done, { answer: '2.1.0', waited: false });
  // Each look reads it twice: to see that it's complete, then for its version.
  assert.match(run.errors(), /manifest reads: 4$/);
});

test('the launcher starts at once when the server fits or the spec can’t be judged', async (t) => {
  const specs = ['2.10.0', '=2.10.0', '^2.9.0', '~2.10.0', 'catalog:', 'workspace:*', 'latest', '>=3'];
  await Promise.all(specs.map(async (spec) => {
    assert.deepEqual(await launch(t, spec, '2.10.0', 10000).done, { answer: '2.10.0', waited: false }, spec);
  }));
  // --check reports the mismatch itself.
  const check = launch(t, '2.1.0', '2.0.0', 10000, { args: ['--check'] });
  assert.deepEqual(await check.done, { answer: '2.0.0', waited: false });
});

// A stand-in for the installed server: reports how it was started.
const stubServer = versionedServer('2.0.0', 'const { DIALTONE_PROJECT_ROOT: roots = null } = process.env;\n' +
  'process.stdout.write(JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd(), roots }));\n');
const within = (prefix, files) =>
  Object.fromEntries(Object.entries(files).map(([path, content]) => [prefix + path, content]));
const runFind = (cwd, env = {}) => spawnSync(process.execPath, ['-e', FIND], {
  cwd, encoding: 'utf8', env: { ...process.env, DIALTONE_WAIT_UNTIL: String(Date.now() + 500), ...env },
});

// Preloaded to stand in for a reinstall: the server folder is gone the first time it is resolved.
const vanishOnce = `data:text/javascript,${encodeURIComponent(`
  import fs from 'node:fs';
  import { syncBuiltinESMExports } from 'node:module';
  const real = fs.realpathSync;
  let gone = false;
  fs.realpathSync = (path, ...rest) => {
    if (!gone && /@dialpad.dialtone-mcp-server$/.test(path)) {
      gone = true;
      throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    }
    return real(path, ...rest);
  };
  syncBuiltinESMExports();
`)}`;

test('a shell reads each printed app folder back unchanged', () => {
  for (const value of ['apps/web', 'apps/my app', 'apps/$HOME', 'apps/`id`', 'apps/a"b', 'apps/o\'brien']) {
    const printed = spawnSync('sh', ['-c', `printf %s ${shellArg(value)}`], { encoding: 'utf8' });
    assert.equal(printed.stdout, value, shellArg(value));
  }
});

test('a server folder replaced while it is being read is looked for again', async (t) => {
  const root = tempRepo(t, { '.dialtone/mcp-server.mjs': launcherSource('.'), ...stubServer });
  const launched = spawnSync(process.execPath, ['--import', vanishOnce, '.dialtone/mcp-server.mjs'], {
    cwd: root, encoding: 'utf8',
  });
  assert.equal(launched.status, 0, launched.stderr);
  assert.match(launched.stdout, /--require-installed/);

  const root2 = tempRepo(t, { 'package.json': app('10.0.0'), ...umbrellaFiles('10.0.0'), ...stubServer });
  const run = startServer(root2, 20000, ['--import', vanishOnce]);
  t.after(() => run.child.kill('SIGKILL'));
  const settled = () => /running on stdio/.test(run.stderr()) || run.child.exitCode !== null;
  for (let i = 0; i < 100 && !settled(); i += 1) await pause(100);
  assert.match(run.stderr(), /running on stdio/);
  run.child.stdin.end();
  await run.closed;
});

test('the registered command starts the installed server in the app, from the root and a subfolder', (t) => {
  const root = tempRepo(t, {
    '.dialtone/mcp-server.mjs': launcherSource('apps/web'),
    ...within('apps/web/', { 'package.json': app('10.0.0') }),
    ...stubServer,
  });
  mkdirSync(join(root, 'apps/web/src'));
  for (const cwd of [root, join(root, 'apps/web/src')]) {
    const result = runFind(cwd, { DIALTONE_PROJECT_ROOT: '/elsewhere' });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), {
      argv: ['--installed', '--require-installed'], cwd: join(root, 'apps/web'), roots: null,
    });
  }
});

test('the registered command never uses a launcher or server from outside its checkout', (t) => {
  const outer = tempRepo(t, { '.dialtone/mcp-server.mjs': launcherSource('.'), 'package.json': app('10.0.0'), ...stubServer });
  const bare = join(outer, 'nested');
  mkdirSync(join(bare, '.git'), { recursive: true });
  const fromBare = runFind(bare);
  assert.notEqual(fromBare.status, 0);
  assert.equal(fromBare.stdout, '');

  write(join(bare, '.dialtone/mcp-server.mjs'), launcherSource('.'));
  write(join(bare, 'package.json'), app('10.0.0'));
  const noServer = runFind(bare);
  assert.equal(noServer.status, 1);
  assert.equal(noServer.stdout, '');
  assert.match(noServer.stderr, /install dependencies, then reconnect/);
});

test('a nested launcher does not replace the checkout root launcher', (t) => {
  const root = tempRepo(t, { '.dialtone/mcp-server.mjs': launcherSource('.'), 'package.json': app('10.0.0'), ...stubServer });
  write(join(root, 'sub/.dialtone/mcp-server.mjs'), 'process.stdout.write("nested");\n');
  const result = runFind(join(root, 'sub'));
  assert.equal(JSON.parse(result.stdout).cwd, root);
});

test('outside git the first folder holding the launcher is used', (t) => {
  const root = tempRepo(t, { '.dialtone/mcp-server.mjs': launcherSource('.'), 'package.json': app('10.0.0'), ...stubServer }, { git: false });
  mkdirSync(join(root, 'a/b'), { recursive: true });
  assert.equal(JSON.parse(runFind(join(root, 'a/b')).stdout).cwd, root);
});

test('--app must stay inside the repository and cross no other checkout', (t) => {
  const root = tempRepo(t, { 'apps/web/package.json': app('10.0.0'), 'vendored/.git/HEAD': '', 'vendored/app/package.json': '{}' });
  const other = tempRepo(t, { 'package.json': '{}' });
  symlinkSync(other, join(root, 'linked'));
  assert.equal(resolveApp(root, 'apps/web'), join(root, 'apps/web'));
  assert.equal(resolveApp(root, undefined), root);
  for (const bad of ['..', other, 'linked', 'vendored/app', 'vendored', 'missing']) {
    assert.throws(() => resolveApp(root, bad), undefined, bad);
  }
});

test('the hand-off finds only a setup-capable server inside the repository', (t) => {
  const root = tempRepo(t, { 'apps/web/package.json': app('10.0.0'), ...stubServer });
  const found = findInstalledServer(join(root, 'apps/web'), root);
  assert.equal(found.version, '2.0.0');
  assert.equal(found.capable, true);
  const old = tempRepo(t, {
    'node_modules/@dialpad/dialtone-mcp-server/package.json': { name: '@dialpad/dialtone-mcp-server', version: '1.24.0' },
    'node_modules/@dialpad/dialtone-mcp-server/build/index.js': '//\n',
  });
  assert.equal(findInstalledServer(old, old).capable, false);
  write(join(old, 'node_modules/@dialpad/dialtone-mcp-server/build/index.js'), '');
  assert.equal(findInstalledServer(old, old), null);
  const linked = tempRepo(t, {});
  mkdirSync(join(linked, 'node_modules/@dialpad'), { recursive: true });
  symlinkSync(join(root, 'node_modules/@dialpad/dialtone-mcp-server'), join(linked, 'node_modules/@dialpad/dialtone-mcp-server'));
  assert.equal(findInstalledServer(linked, linked), null);
});

test('installed check: the server, the umbrella’s icons and prereleases must match what is declared', (t) => {
  const server = tempRepo(t, {
    'package.json': manifest({ '@dialpad/dialtone': '10.0.0', '@dialpad/dialtone-mcp-server': '2.1.0' }),
    ...umbrellaFiles('10.0.0'), ...stubServer,
  });
  assert.match(installedProblems(server).problems.join('\n'), /mcp-server 2\.0\.0 is installed/);
  const icons = tempRepo(t, { 'package.json': app('10.0.0'), ...umbrellaFiles('10.0.0'), ...iconsFiles('8.0.0') });
  assert.match(installedProblems(icons).problems.join('\n'), /dialtone-icons 8\.0\.0 is installed/);
  const beta = tempRepo(t, { 'package.json': app('^10.0.0'), ...umbrellaFiles('10.1.0-beta.1') });
  assert.match(installedProblems(beta).problems.join('\n'), /10\.1\.0-beta\.1/);
});

test('a launcher linked from another checkout still starts this checkout’s server', (t) => {
  const other = tempRepo(t, { '.dialtone/mcp-server.mjs': launcherSource('.'), 'package.json': app('10.0.0'), ...stubServer });
  const root = tempRepo(t, { 'package.json': app('10.0.0'), ...stubServer });
  mkdirSync(join(root, '.dialtone'));
  symlinkSync(join(other, '.dialtone/mcp-server.mjs'), join(root, '.dialtone/mcp-server.mjs'));
  assert.equal(JSON.parse(runFind(root).stdout).cwd, root);
  const direct = spawnSync(process.execPath, ['.dialtone/mcp-server.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(JSON.parse(direct.stdout).cwd, root, direct.stderr);
});

test('the launcher refuses a flag it does not know instead of starting the server', (t) => {
  const root = tempRepo(t, { '.dialtone/mcp-server.mjs': launcherSource('.'), 'package.json': app('10.0.0'), ...stubServer });
  const result = spawnSync(process.execPath, ['.dialtone/mcp-server.mjs', '--chek'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
});

test('installed check: every domain of a package must be the one declared version', () => {
  const at = (version) => ({ selection: 'installed', version });
  const domains = { utilityClasses: at('8.0.0'), tokens: at('9.0.0') };
  assert.match(packageProblem('@dialpad/dialtone-css', '8.0.0', domains), /8\.0\.0, 9\.0\.0/);
  assert.match(packageProblem('@dialpad/dialtone-css', 'catalog:', domains), /8\.0\.0, 9\.0\.0/);
});

// A rewritten launcher counts as edited, so `--check` would fail on an app's own lint-staged run.
test('eslint --fix leaves the launcher alone, with browser or Node globals', () => {
  const source = launcherSource('.');
  const browser = { console: 'readonly', setTimeout: 'readonly' };
  for (const globals of [browser, { ...browser, process: 'readonly' }]) {
    const result = new Linter().verifyAndFix(source, {
      languageOptions: { globals },
      linterOptions: { reportUnusedDisableDirectives: 'error' },
      rules: { 'no-undef': 'error' },
    });
    assert.deepEqual([result.output, result.messages], [source, []]);
  }
});

test('the launcher refuses an app folder that leads out of the checkout', (t) => {
  const other = tempRepo(t, { 'package.json': app('10.0.0') });
  const root = tempRepo(t, { '.dialtone/mcp-server.mjs': launcherSource('apps/web'), ...stubServer });
  mkdirSync(join(root, 'apps'));
  symlinkSync(other, join(root, 'apps/web'));
  const linked = runFind(root);
  assert.equal(linked.status, 1, linked.stdout);
  assert.equal(linked.stdout, '');
  rmSync(join(root, 'apps/web'));
  write(join(root, 'apps/web/package.json'), app('10.0.0'));
  mkdirSync(join(root, 'apps/web/.git'));
  write(join(root, '.dialtone/mcp-server.mjs'), launcherSource('apps/web'));
  const nested = spawnSync(process.execPath, ['.dialtone/mcp-server.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(nested.status, 1, nested.stdout);
});
