// `setup` and `setup --check` end to end against the built server, in throwaway apps with stub
// packages and a stub package manager, so nothing is downloaded.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { parse as parseToml } from 'smol-toml';
import { LOOKUP_TOOLS, RULE } from '../src/setup/targets.ts';
import { FIND } from '../src/setup/launcher.ts';
import { manifest, tempRepo, umbrellaFiles, vueFiles, write } from './setup-fixtures.mjs';

const server = fileURLToPath(new URL('../build/index.js', import.meta.url));
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const read = (path) => readFileSync(path, 'utf8');
const json = (path) => JSON.parse(read(path));
const toml = (path) => parseToml(read(path));

function installedFiles (prefix = '') {
  const at = `${prefix}node_modules/@dialpad`;
  return {
    ...umbrellaFiles('10.0.0', prefix),
    [`${at}/dialtone-mcp-server/package.json`]: { name: '@dialpad/dialtone-mcp-server', version },
    [`${at}/dialtone-mcp-server/launcher/mcp-server.mjs`]: '//\n',
    [`${at}/dialtone-mcp-server/build/index.js`]: '//\n',
    [`${at}/dialtone-cli/package.json`]: { name: '@dialpad/dialtone-cli', version: '1.21.0', bin: { dialtone: 'build/index.js' } },
    [`${at}/dialtone-cli/build/index.js`]: '//\n',
    [`${prefix}node_modules/.bin/dialtone`]: '#!/bin/sh\n',
  };
}

const declared = () => manifest({
  '@dialpad/dialtone': '10.0.0',
  '@dialpad/dialtone-mcp-server': version,
  '@dialpad/dialtone-cli': '1.21.0',
});

/** A repo with everything installed, so setup has no dependency to add. */
const readyRepo = (t, files = {}) =>
  tempRepo(t, { 'package.json': declared(), 'package-lock.json': '{}', ...installedFiles(), ...files });

function run (cwd, args = [], env = {}) {
  const result = spawnSync(process.execPath, [server, 'setup', ...args], {
    cwd, encoding: 'utf8', env: { ...process.env, ...env },
  });
  return { code: result.status, out: result.stdout + result.stderr };
}

// Swaps the stub .git for a real repository.
const gitInit = (root) => {
  rmSync(join(root, '.git'), { recursive: true });
  spawnSync('git', ['init', '-q'], { cwd: root });
};

// Everything but node_modules and .git: each file's bytes and modification time.
function snapshot (root, dir = '') {
  const found = {};
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const path = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) Object.assign(found, snapshot(root, path));
    else found[path] = `${lstatSync(join(root, path)).mtimeMs} ${read(join(root, path))}`;
  }
  return found;
}

const approvals = LOOKUP_TOOLS.map((tool) => `mcp__dialtone__${tool}`);

test('a fresh app gets every piece, and the check passes', (t) => {
  const root = readyRepo(t);
  const setup = run(root);
  assert.equal(setup.code, 0, setup.out);
  assert.deepEqual(json(join(root, '.mcp.json')).mcpServers.dialtone, { command: 'node', args: ['-e', FIND] });
  const codex = toml(join(root, '.codex/config.toml')).mcp_servers.dialtone;
  assert.deepEqual([codex.command, codex.args, codex.startup_timeout_sec], ['node', ['-e', FIND], 60]);
  assert.deepEqual(codex.tools, Object.fromEntries(LOOKUP_TOOLS.map((tool) => [tool, { approval_mode: 'approve' }])));
  assert.deepEqual(json(join(root, '.claude/settings.json')), {
    enabledMcpjsonServers: ['dialtone'], permissions: { allow: approvals },
  });
  assert.ok(read(join(root, 'AGENTS.md')).includes(RULE));
  assert.equal(read(join(root, 'CLAUDE.md')), '@AGENTS.md\n');
  for (const dir of ['.claude', '.agents']) assert.ok(existsSync(join(root, dir, 'skills/use-dialtone/SKILL.md')), dir);
  assert.match(setup.out, /trusts this folder/);
  const before = snapshot(root);
  const check = run(root, ['--check']);
  assert.equal(check.code, 0, check.out);
  assert.deepEqual(snapshot(root), before);
});

test('a second run writes nothing', (t) => {
  const root = readyRepo(t);
  run(root);
  const before = snapshot(root);
  const again = run(root);
  assert.equal(again.code, 0, again.out);
  assert.deepEqual(snapshot(root), before);
});

test('the lookup tools approved are exactly the tools the server serves', async (t) => {
  const client = new Client({ name: 't', version: '1' });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [server], stderr: 'ignore' }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [...LOOKUP_TOOLS].sort());
});

test('existing content is kept: servers, comments, CRLF, settings and rule text', (t) => {
  const root = readyRepo(t, {
    '.mcp.json': '{\r\n    "mcpServers": {\r\n        "other": { "command": "other" }\r\n    }\r\n}\r\n',
    '.codex/config.toml': '# ours\nmodel = "x"\n\n[mcp_servers.other]\ncommand = "other" # keep\n',
    '.claude/settings.json': { env: { A: '1' }, permissions: { allow: ['Bash(ls)'], deny: ['Read(.env)'] } },
    'CLAUDE.md': '# Mine\r\nText.\r\n',
    'AGENTS.md': '# Agents\n',
  });
  const setup = run(root);
  assert.equal(setup.code, 0, setup.out);
  const mcp = read(join(root, '.mcp.json'));
  assert.ok(mcp.includes('"other": { "command": "other" }'));
  assert.ok(!/(?<!\r)\n/.test(mcp), 'CRLF endings');
  assert.ok(read(join(root, '.codex/config.toml')).startsWith('# ours\nmodel = "x"\n\n[mcp_servers.other]\ncommand = "other" # keep\n'));
  const settings = json(join(root, '.claude/settings.json'));
  assert.deepEqual(settings.env, { A: '1' });
  assert.deepEqual(settings.permissions, { allow: ['Bash(ls)', ...approvals], deny: ['Read(.env)'] });
  assert.ok(read(join(root, 'CLAUDE.md')).startsWith('# Mine\r\nText.\r\n'));
  assert.ok(read(join(root, 'CLAUDE.md')).includes(RULE));
  assert.ok(read(join(root, 'AGENTS.md')).includes(RULE));
});

test('approvals are never added back, and the check only notes them', (t) => {
  const root = readyRepo(t);
  run(root);
  write(join(root, '.claude/settings.json'), {});
  const config = read(join(root, '.codex/config.toml'));
  write(join(root, '.codex/config.toml'), config.slice(0, config.indexOf('\n[mcp_servers.dialtone.tools')) + '\n');
  const before = snapshot(root);
  assert.equal(run(root).code, 0);
  assert.deepEqual(snapshot(root), before);
  const check = run(root, ['--check']);
  assert.equal(check.code, 0, check.out);
  assert.match(check.out, /not approved.*search_components/);
});

test('deleting an entry to replace it brings back no approvals', (t) => {
  const root = readyRepo(t);
  run(root);
  write(join(root, '.claude/settings.json'), {});
  rmSync(join(root, '.mcp.json'));
  rmSync(join(root, '.codex/config.toml'));
  const result = run(root);
  assert.equal(result.code, 0, result.out);
  assert.deepEqual(json(join(root, '.claude/settings.json')), {});
  assert.equal(toml(join(root, '.codex/config.toml')).mcp_servers.dialtone.tools, undefined);
  assert.match(result.out, /launcher was already there.*no approvals[\s\S]*agent-setup\/#approvals/);
  assert.doesNotMatch(result.out, /approves the Dialtone lookups/);
});

test('a registration that was already there gets no approvals, and setup says so', (t) => {
  const root = readyRepo(t, { '.mcp.json': { mcpServers: { dialtone: { command: 'node', args: ['-e', FIND] } } } });
  const setup = run(root);
  assert.equal(setup.code, 0, setup.out);
  assert.ok(!existsSync(join(root, '.claude/settings.json')));
  assert.match(setup.out, /already .*\.mcp\.json.*no approvals/i);
});

test('a team deny or disabled server is reported, never overridden', (t) => {
  const disabled = readyRepo(t, { '.claude/settings.json': { disabledMcpjsonServers: ['dialtone'] } });
  const first = run(disabled);
  assert.deepEqual(json(join(disabled, '.claude/settings.json')), { disabledMcpjsonServers: ['dialtone'] });
  assert.match(first.out, /disabledMcpjsonServers/);
  assert.equal(run(disabled, ['--check']).code, 0);

  const denied = readyRepo(t, { '.claude/settings.json': { permissions: { deny: ['mcp__dialtone__search_icons'] } } });
  const second = run(denied);
  const { permissions } = json(join(denied, '.claude/settings.json'));
  assert.deepEqual(permissions.allow, approvals.filter((rule) => !rule.endsWith('search_icons')));
  assert.match(second.out, /deny.*search_icons/);

  const all = readyRepo(t, { '.claude/settings.json': { permissions: { deny: ['mcp__dialtone'] } } });
  run(all);
  assert.equal(json(join(all, '.claude/settings.json')).permissions.allow, undefined);
});

test('a different dialtone entry is left alone, with how to replace it', (t) => {
  const json0 = '{"mcpServers":{"dialtone":{"command":"mine"}}}';
  const toml0 = '[mcp_servers.dialtone]\ncommand = "mine" # keep\n';
  const root = readyRepo(t, { '.mcp.json': json0, '.codex/config.toml': toml0 });
  const skipped = run(root);
  assert.equal(skipped.code, 1);
  same(root, '.mcp.json', json0);
  same(root, '.codex/config.toml', toml0);
  assert.match(skipped.out, /Skipped \.mcp\.json.*delete/);
  assert.match(skipped.out, /Skipped \.codex\/config\.toml.*delete/);
  assert.equal(run(root, ['--check']).code, 1);
});

test('another name already running the server is reported, not doubled', (t) => {
  const root = readyRepo(t, { '.mcp.json': { mcpServers: { dt: { command: 'npx', args: ['@dialpad/dialtone-mcp-server'] } } } });
  const result = run(root);
  assert.equal(result.code, 1);
  assert.deepEqual(Object.keys(json(join(root, '.mcp.json')).mcpServers), ['dt']);
  assert.match(result.out, /"dt"/);
});

test('an edited launcher is kept and nothing is registered to run it', (t) => {
  const root = readyRepo(t, { '.dialtone/mcp-server.mjs': 'console.log(1);\n' });
  const result = run(root);
  assert.equal(result.code, 1);
  assert.equal(read(join(root, '.dialtone/mcp-server.mjs')), 'console.log(1);\n');
  assert.ok(!existsSync(join(root, '.mcp.json')));
  assert.ok(!existsSync(join(root, '.codex/config.toml')));
  assert.match(result.out, /delete it and run setup again/);
  rmSync(join(root, '.dialtone/mcp-server.mjs'));
  assert.equal(run(root).code, 0);
  assert.ok(existsSync(join(root, '.mcp.json')));
});

test('links that leave the checkout are not written through', (t) => {
  const outside = tempRepo(t, { 'settings.json': '{}' });
  const root = readyRepo(t);
  mkdirSync(join(root, '.claude'));
  symlinkSync(join(outside, 'settings.json'), join(root, '.claude/settings.json'));
  const result = run(root);
  assert.equal(result.code, 1);
  assert.equal(read(join(outside, 'settings.json')), '{}');
});

test('rule files: each arrangement gets the rule where both assistants read it', (t) => {
  const ruleCount = (root, file) => read(join(root, file)).split(RULE).length - 1;
  const claudeOnly = readyRepo(t, { 'CLAUDE.md': '# C\n' });
  run(claudeOnly);
  assert.deepEqual([ruleCount(claudeOnly, 'CLAUDE.md'), ruleCount(claudeOnly, 'AGENTS.md')], [1, 1]);

  const imported = readyRepo(t, { 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': '# A\n' });
  run(imported);
  assert.deepEqual([ruleCount(imported, 'CLAUDE.md'), ruleCount(imported, 'AGENTS.md')], [0, 1]);

  const linked = readyRepo(t, { 'AGENTS.md': '# A\n' });
  symlinkSync('AGENTS.md', join(linked, 'CLAUDE.md'));
  assert.equal(run(linked).code, 0);
  assert.equal(ruleCount(linked, 'AGENTS.md'), 1);

  const fenced = readyRepo(t, { 'AGENTS.md': '```\n@x use-dialtone\n```\n<!-- use-dialtone -->\n' });
  run(fenced);
  assert.equal(ruleCount(fenced, 'AGENTS.md'), 1);

  const worded = readyRepo(t, { 'AGENTS.md': 'Always use-dialtone first.\n' });
  const result = run(worded);
  assert.equal(ruleCount(worded, 'AGENTS.md'), 0);
  assert.match(result.out, /AGENTS\.md already mentions use-dialtone/);
});

test('the check fails on a rule Codex would not read', (t) => {
  const override = readyRepo(t, { 'AGENTS.override.md': 'x\n' });
  assert.equal(run(override).code, 1);
  assert.equal(run(override, ['--check']).code, 1);
  // The override is the file Codex reads: a rule there passes, and an empty one is skipped by Codex.
  for (const text of [`${RULE}\n`, '\n']) {
    write(join(override, 'AGENTS.override.md'), text);
    assert.equal(run(override, ['--check']).code, 0, JSON.stringify(text));
  }
  const long = readyRepo(t, { 'AGENTS.md': `${'x'.repeat(33000)}\n` });
  assert.equal(run(long).code, 1);
  assert.equal(run(long, ['--check']).code, 1);
});

test('the check fails for each missing or stale piece', (t) => {
  const root = readyRepo(t);
  run(root);
  const good = snapshot(root);
  const text = (path) => good[path].slice(good[path].indexOf(' ') + 1);
  const breaks = {
    '.dialtone/mcp-server.mjs': `${text('.dialtone/mcp-server.mjs')}// edited\n`,
    '.mcp.json': '{}',
    '.codex/config.toml': '',
    'AGENTS.md': '',
    '.claude/skills/use-dialtone/SKILL.md': 'stale',
    '.agents/skills/use-dialtone/SKILL.md': 'stale',
    'package.json': JSON.stringify(manifest({ '@dialpad/dialtone': '10.0.0' })),
  };
  for (const [path, content] of Object.entries(breaks)) {
    write(join(root, path), content);
    const result = run(root, ['--check']);
    assert.equal(result.code, 1, `${path}: ${result.out}`);
    write(join(root, path), text(path));
    assert.equal(run(root, ['--check']).code, 0, path);
  }
  rmSync(join(root, 'node_modules/@dialpad/dialtone/dist/css/tokens-docs.json'));
  assert.match(run(root, ['--check']).out, /tokens/);
});

test('the check fails on an older server than Dialtone depends on', (t) => {
  const root = readyRepo(t);
  run(root);
  assert.equal(run(root, ['--check']).code, 0);
  const umbrella = json(join(root, 'node_modules/@dialpad/dialtone/package.json'));
  umbrella.dependencies['@dialpad/dialtone-mcp-server'] = '99.0.0';
  write(join(root, 'node_modules/@dialpad/dialtone/package.json'), umbrella);
  assert.match(run(root, ['--check']).out, /older than .*99\.0\.0[\s\S]*run node \.dialtone\/mcp-server\.mjs --setup/);
  umbrella.dependencies['@dialpad/dialtone-mcp-server'] = '99.0.0-next.1';
  write(join(root, 'node_modules/@dialpad/dialtone/package.json'), umbrella);
  assert.match(run(root, ['--check']).out, /older than .*99\.0\.0-next\.1/);
});

test('the command to run keeps an app folder with a space as one argument', (t) => {
  const root = readyRepo(t, { 'apps/my app/package.json': declared() });
  assert.match(run(root, ['--check', '--app', 'apps/my app']).out, /setup --app "apps\/my app"/);
});

test('a prerelease newer than Dialtone needs is not called older', (t) => {
  const root = readyRepo(t);
  run(root);
  const next = '99.0.0-next.1';
  write(join(root, 'package.json'), manifest({ ...declared().devDependencies, '@dialpad/dialtone-mcp-server': next }));
  write(join(root, 'node_modules/@dialpad/dialtone-mcp-server/package.json'), { name: '@dialpad/dialtone-mcp-server', version: next });
  const umbrella = json(join(root, 'node_modules/@dialpad/dialtone/package.json'));
  umbrella.dependencies['@dialpad/dialtone-mcp-server'] = '1.0.0';
  write(join(root, 'node_modules/@dialpad/dialtone/package.json'), umbrella);
  const result = run(root, ['--check'], { DIALTONE_SETUP_HANDOFF: '1' });
  assert.equal(result.code, 0, result.out);
});

test('the check fails a tool declared as a tag, or with no dialtone command', (t) => {
  const tagged = readyRepo(t);
  run(tagged);
  write(join(tagged, 'package.json'), manifest({ ...declared().devDependencies, '@dialpad/dialtone-cli': 'latest' }));
  failsCheck(tagged, /dialtone-cli is declared as "latest"/);

  const unlinked = readyRepo(t);
  run(unlinked);
  rmSync(join(unlinked, 'node_modules/.bin/dialtone'));
  failsCheck(unlinked, /node_modules\/\.bin/);
});

test('a file that is not UTF-8 is left byte for byte', (t) => {
  // What Windows PowerShell 5.1 writes by default.
  const bytes = Buffer.from('\uFEFF# Mine\r\n', 'utf16le');
  for (const path of ['AGENTS.md', 'CLAUDE.md', '.mcp.json', '.codex/config.toml', '.claude/settings.json', '.dialtone/mcp-server.mjs']) {
    const root = readyRepo(t);
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), bytes);
    const result = run(root);
    assert.equal(result.code, 1, `${path}: ${result.out}`);
    assert.deepEqual(readFileSync(join(root, path)), bytes, path);
    assert.ok(result.out.includes(`${path}: `), `${path}: ${result.out}`);
  }
});

test('a disabled Codex entry is noted, never failed or rewritten', (t) => {
  const root = readyRepo(t);
  run(root);
  const path = join(root, '.codex/config.toml');
  write(path, read(path).replace('[mcp_servers.dialtone]\n', '[mcp_servers.dialtone]\nenabled = false\n'));
  const before = snapshot(root);
  assert.equal(run(root).code, 0);
  assert.deepEqual(snapshot(root), before);
  const check = run(root, ['--check']);
  assert.equal(check.code, 0, check.out);
  assert.match(check.out, /enabled = false/);
});

test('the check reads Codex’s own limit on project instructions', (t) => {
  const long = { 'AGENTS.md': `${'x'.repeat(40000)}\n` };
  const raised = readyRepo(t, { ...long, '.codex/config.toml': 'project_doc_max_bytes = 65536\n' });
  assert.equal(run(raised).code, 0);
  assert.equal(run(raised, ['--check']).code, 0);
  const lowered = readyRepo(t, { '.codex/config.toml': 'project_doc_max_bytes = 10\n' });
  run(lowered);
  failsCheck(lowered, /past the/);
});

test('a run stopped by bad data leaves no launcher, so the next one still approves', (t) => {
  const root = readyRepo(t);
  const tokens = join(root, 'node_modules/@dialpad/dialtone/dist/css/tokens-docs.json');
  rmSync(tokens);
  assert.equal(run(root).code, 1);
  assert.ok(!existsSync(join(root, '.dialtone/mcp-server.mjs')));
  write(tokens, {});
  const result = run(root);
  assert.equal(result.code, 0, result.out);
  assert.deepEqual(json(join(root, '.claude/settings.json')).permissions.allow, approvals);
});

test('the closing note names only the files that got approvals', (t) => {
  const root = readyRepo(t, { '.claude/settings.json': { disabledMcpjsonServers: ['dialtone'] } });
  assert.match(run(root).out, /Committing \.codex\/config\.toml approves/);
});

// A package manager that records its arguments and "installs" what a fixture says it should.
function stubManager (t, name, { fail = false, then = '' } = {}) {
  const bin = tempRepo(t);
  const log = join(bin, 'args.json');
  write(join(bin, name), `#!${process.execPath}
const fs = require('node:fs'), path = require('node:path');
fs.writeFileSync(${JSON.stringify(log)}, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() }));
if (${fail}) process.exit(3);
const put = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); };
for (const [file, data] of Object.entries(${JSON.stringify(installedFiles())})) put(file, typeof data === 'string' ? data : JSON.stringify(data));
const manifest = JSON.parse(fs.readFileSync('package.json'));
Object.assign(manifest.devDependencies, ${JSON.stringify(declared().devDependencies)});
fs.writeFileSync('package.json', JSON.stringify(manifest));
${then}
`);
  chmodSync(join(bin, name), 0o755);
  return { env: { PATH: `${bin}${delimiter}${process.env.PATH}` }, call: () => json(log) };
}

test('missing dependencies are added with the app’s package manager', (t) => {
  const cases = [
    ['npm', { 'package-lock.json': '{}' }, ['install', '--save-dev', '--save-exact']],
    ['pnpm', { 'pnpm-lock.yaml': '', 'pnpm-workspace.yaml': '' }, ['add', '-D', '-E', '-w']],
    ['yarn', { 'yarn.lock': '' }, ['add', '--dev', '--exact']],
    ['yarn', { 'yarn.lock': '', '.yarnrc.yml': 'nodeLinker: node-modules\n' }, ['add', '-D', '-E']],
  ];
  for (const [name, files, args] of cases) {
    const manager = stubManager(t, name);
    const root = tempRepo(t, { 'package.json': manifest({ '@dialpad/dialtone': '10.0.0' }), ...files });
    const result = run(root, [], manager.env);
    assert.equal(result.code, 0, result.out);
    // A bare name: Yarn 3 saves `@latest` as the word "latest", not as a version.
    assert.deepEqual(manager.call().args, [...args, `@dialpad/dialtone-mcp-server@${version}`, '@dialpad/dialtone-cli']);
  }
});

test('--app installs in the app, writes at the root and names the app in the rule', (t) => {
  const manager = stubManager(t, 'npm');
  const root = tempRepo(t, { 'package.json': { name: 'ws' }, 'package-lock.json': '{}', 'apps/web/package.json': manifest({ '@dialpad/dialtone': '10.0.0' }) });
  const result = run(root, ['--app', 'apps/web'], manager.env);
  assert.equal(result.code, 0, result.out);
  assert.equal(manager.call().cwd, join(root, 'apps/web'));
  assert.ok(read(join(root, 'AGENTS.md')).includes('The app is in `apps/web`'));
  assert.ok(existsSync(join(root, '.mcp.json')));
  assert.match(read(join(root, '.dialtone/mcp-server.mjs')), /const APP = "apps\/web";/);
  assert.equal(run(root, ['--check', '--app', 'apps/web']).code, 0);
});

test('a failed install writes none of setup’s files', (t) => {
  const manager = stubManager(t, 'npm', { fail: true });
  const root = tempRepo(t, { 'package.json': manifest({ '@dialpad/dialtone': '10.0.0' }), 'package-lock.json': '{}' });
  const before = snapshot(root);
  const result = run(root, [], manager.env);
  assert.equal(result.code, 1);
  assert.match(result.out, /npm install --save-dev --save-exact/);
  assert.deepEqual(snapshot(root), before);
});

test('--no-install prints the command and writes the files', (t) => {
  const root = tempRepo(t, { 'package.json': manifest({ '@dialpad/dialtone': '10.0.0' }), 'package-lock.json': '{}' });
  const result = run(root, ['--no-install']);
  assert.equal(result.code, 0, result.out);
  assert.match(result.out, /npm install --save-dev --save-exact/);
  assert.ok(existsSync(join(root, '.mcp.json')));
  assert.equal(json(join(root, 'package.json')).devDependencies['@dialpad/dialtone-cli'], undefined);
});

test('each preflight stop writes nothing', (t) => {
  const app = manifest({ '@dialpad/dialtone': '10.0.0' });
  const cases = {
    'not the repository root': [{ 'package.json': app, 'sub/package.json': app }, [], 'sub'],
    'is outside this repository': [{ 'package.json': app }, ['--app', '..']],
    'it isn\'t the launcher': [{ 'package.json': app, 'package-lock.json': '{}', '.dialtone/mcp-server.mjs': 'x' }, []],
    'declares none of': [{ 'package.json': manifest({}), 'package-lock.json': '{}' }, []],
    'Plug\'n\'Play': [{ 'package.json': app, 'yarn.lock': '', '.pnp.cjs': '' }, []],
    'Bun': [{ 'package.json': app, 'bun.lock': '' }, []],
    'more than one lockfile': [{ 'package.json': app, 'yarn.lock': '', 'package-lock.json': '{}' }, []],
    'package manager': [{ 'package.json': app }, []],
    'isn\'t installed': [{ 'package.json': declared(), 'package-lock.json': '{}' }, []],
    'too old': [{
      'package.json': manifest({ '@dialpad/dialtone': '10.0.0', '@dialpad/dialtone-mcp-server': '1.0.0' }), 'package-lock.json': '{}',
      'node_modules/@dialpad/dialtone-mcp-server/package.json': { name: '@dialpad/dialtone-mcp-server', version: '1.0.0' },
      'node_modules/@dialpad/dialtone-mcp-server/build/index.js': '//\n',
    }, []],
    'Unknown option': [{ 'package.json': app }, ['--nope']],
  };
  for (const [message, [files, args, sub]] of Object.entries(cases)) {
    const root = tempRepo(t, files);
    const before = snapshot(root);
    const result = run(sub ? join(root, sub) : root, args);
    assert.equal(result.code, 1, `${message}: ${result.out}`);
    assert.ok(result.out.includes(message), `${message}: ${result.out}`);
    assert.deepEqual(snapshot(root), before, message);
  }
});

test('setup hands off to the app’s pinned setup-capable server', (t) => {
  const root = readyRepo(t, {
    'package.json': manifest({ '@dialpad/dialtone': '10.0.0', '@dialpad/dialtone-mcp-server': '99.0.0' }),
    'node_modules/@dialpad/dialtone-mcp-server/package.json': { name: '@dialpad/dialtone-mcp-server', version: '99.0.0', type: 'module' },
    'node_modules/@dialpad/dialtone-mcp-server/build/index.js': 'console.log("pinned", process.argv.slice(2).join(" "));\n',
  });
  const result = run(root, ['--check']);
  assert.match(result.out, /pinned setup --check/);
  assert.equal(result.code, 0);
});

test('the shipped launcher runs the local server’s check, and a setup that installs nothing', (t) => {
  const root = readyRepo(t);
  run(root);
  write(join(root, 'node_modules/@dialpad/dialtone-mcp-server/build/index.js'), 'console.log(process.argv.slice(2).join(" "));\n');
  const result = spawnSync(process.execPath, ['.dialtone/mcp-server.mjs', '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.stdout, 'setup --check\n', result.stderr);
  const refresh = spawnSync(process.execPath, ['.dialtone/mcp-server.mjs', '--setup'], { cwd: root, encoding: 'utf8' });
  assert.equal(refresh.stdout, 'setup --no-install\n', refresh.stderr);
});

const same = (root, path, text) => assert.equal(read(join(root, path)), text, path);
const failsCheck = (root, pattern) => {
  const result = run(root, ['--check']);
  assert.equal(result.code, 1, result.out);
  assert.match(result.out, pattern);
};

test('a JSON config that cannot be edited safely is left alone and fails the check', (t) => {
  // Claude Code reads .mcp.json as plain JSON: a comment or trailing comma makes it load nothing.
  for (const text of ['{ "mcpServers": {', '{"mcpServers": null}', '{"mcpServers": {"dialtone": {}}, "mcpServers": {}}',
    '{\n  // ours\n  "mcpServers": {}\n}', '{"mcpServers": {},}', '{"a": 1, "a": 2, "mcpServers": {}}']) {
    const root = readyRepo(t, { '.mcp.json': text });
    const result = run(root);
    assert.equal(result.code, 1, result.out);
    same(root, '.mcp.json', text);
    assert.ok(!existsSync(join(root, '.claude/settings.json')));
    failsCheck(root, /\.mcp\.json/);
  }
});

test('a Codex config the entry cannot be appended to is left as it was', (t) => {
  const inline = 'mcp_servers = { other = { command = "o" } }\n';
  const root = readyRepo(t, { '.codex/config.toml': inline });
  assert.equal(run(root).code, 1);
  same(root, '.codex/config.toml', inline);
});

test('a link made while dependencies install is not written through', (t) => {
  const outside = tempRepo(t);
  const root = tempRepo(t, { 'package.json': manifest({ '@dialpad/dialtone': '10.0.0' }), 'package-lock.json': '{}' });
  const manager = stubManager(t, 'npm', { then: `fs.symlinkSync(${JSON.stringify(outside)}, '.dialtone');` });
  const result = run(root, [], manager.env);
  assert.equal(result.code, 1, result.out);
  assert.deepEqual(readdirSync(outside), ['.git']);
  assert.ok(!existsSync(join(root, '.mcp.json')));
});

test('the check fails for a tool that is installed but cannot run', (t) => {
  for (const path of ['dialtone-cli/build/index.js', 'dialtone-mcp-server/build/index.js']) {
    const root = readyRepo(t);
    run(root);
    write(join(root, 'node_modules/@dialpad', path), '');
    failsCheck(root, /incomplete/);
  }
});

test('the check fails for a Codex entry that gives the server too little time to start', (t) => {
  const root = readyRepo(t);
  run(root);
  const config = read(join(root, '.codex/config.toml'));
  write(join(root, '.codex/config.toml'), config.replace('startup_timeout_sec = 60', 'startup_timeout_sec = 5'));
  failsCheck(root, /config\.toml/);
  write(join(root, '.codex/config.toml'), config.replace('startup_timeout_sec = 60', 'startup_timeout_sec = 90'));
  assert.equal(run(root, ['--check']).code, 0);
});

test('the check fails for each committed file that git ignores', (t) => {
  for (const [files, path] of [
    [{}, 'CLAUDE.md'],
    [{}, '.mcp.json'],
    [{ '.claude/CLAUDE.md': '@../AGENTS.md\n' }, '.claude/CLAUDE.md'],
    [{}, '.agents/skills/use-dialtone/SKILL.md'],
  ]) {
    const root = readyRepo(t, files);
    gitInit(root);
    write(join(root, '.gitignore'), `${path}\n`);
    assert.match(run(root).out, new RegExp(`${path.replaceAll('.', '\\.')} is git-ignored`), path);
    failsCheck(root, /is git-ignored/);
  }
});

test('a committed file that links outside the checkout fails setup and the check, however right its content', (t) => {
  const outside = tempRepo(t);
  const root = readyRepo(t);
  run(root);
  for (const path of ['.mcp.json', '.dialtone/mcp-server.mjs']) {
    write(join(outside, path), read(join(root, path)));
    rmSync(join(root, path));
    symlinkSync(join(outside, path), join(root, path));
    failsCheck(root, /links outside/);
    const setup = run(root);
    assert.equal(setup.code, 1, setup.out);
    assert.match(setup.out, /links outside/);
    rmSync(join(root, path));
    write(join(root, path), read(join(outside, path)));
  }
});

test('the check does not count a rule mentioned early but stated past what Codex reads', (t) => {
  const root = readyRepo(t, { 'AGENTS.md': `<!-- use-dialtone -->\n${'é'.repeat(17000)}\n` });
  assert.equal(run(root).code, 1);
  failsCheck(root, /The rule in AGENTS\.md is past the 32 KiB Codex reads/);
});

test('a current skill copy is not rewritten while the other one is left alone', (t) => {
  const root = readyRepo(t);
  run(root);
  write(join(root, '.agents/skills/use-dialtone/SKILL.md'), 'mine');
  const before = snapshot(root);
  const result = run(root);
  assert.equal(result.code, 1);
  assert.match(result.out, /delete the folder and run setup again/);
  assert.deepEqual(snapshot(root), before);
});

test('a write that fails partway is reported truthfully and does not strand Claude approvals', (t) => {
  const root = readyRepo(t, { '.codex': 'a file, not a folder' });
  const result = run(root);
  assert.equal(result.code, 1, result.out);
  assert.doesNotMatch(result.out, /Nothing was changed/);
  assert.match(result.out, /Skipped \.codex\/config\.toml/);
  assert.ok(existsSync(join(root, '.claude/settings.json')));
});

test('--no-install still refuses to register over a partial install, with or without the CLI declared', (t) => {
  for (const files of [{}, { 'package.json': manifest({ '@dialpad/dialtone': '10.0.0', '@dialpad/dialtone-mcp-server': version }) }]) {
    const root = readyRepo(t, files);
    rmSync(join(root, 'node_modules/@dialpad/dialtone/dist/css/tokens-docs.json'));
    const result = run(root, ['--no-install']);
    assert.equal(result.code, 1, result.out);
    assert.match(result.out, /Not registered/);
    assert.ok(!existsSync(join(root, '.mcp.json')));
  }
});

test('an unrelated hoisted umbrella does not fail a standalone app', (t) => {
  const root = tempRepo(t, {
    'package.json': { name: 'ws' }, 'package-lock.json': '{}', ...installedFiles(),
    'apps/web/package.json': manifest({ '@dialpad/dialtone-vue': '3.0.0', '@dialpad/dialtone-mcp-server': version, '@dialpad/dialtone-cli': '1.21.0' }),
    ...vueFiles('3.0.0'),
  });
  const umbrella = json(join(root, 'node_modules/@dialpad/dialtone/package.json'));
  umbrella.dependencies['@dialpad/dialtone-mcp-server'] = '99.0.0';
  write(join(root, 'node_modules/@dialpad/dialtone/package.json'), umbrella);
  run(root, ['--app', 'apps/web']);
  const result = run(root, ['--check', '--app', 'apps/web']);
  assert.equal(result.code, 0, result.out);
});

test('setup will not hand off to a server the app does not pin', (t) => {
  const root = readyRepo(t, {
    'node_modules/@dialpad/dialtone-mcp-server/package.json': { name: '@dialpad/dialtone-mcp-server', version: '99.0.0' },
  });
  const before = snapshot(root);
  const result = run(root);
  assert.equal(result.code, 1, result.out);
  assert.match(result.out, /99\.0\.0 is installed/);
  assert.deepEqual(snapshot(root), before);
});

test('a pinned server of another version with an empty entry is not handed the check', (t) => {
  const root = readyRepo(t, {
    'package.json': manifest({ '@dialpad/dialtone': '10.0.0', '@dialpad/dialtone-mcp-server': '99.0.0' }),
    'node_modules/@dialpad/dialtone-mcp-server/package.json': { name: '@dialpad/dialtone-mcp-server', version: '99.0.0' },
    'node_modules/@dialpad/dialtone-mcp-server/build/index.js': '',
  });
  failsCheck(root, /incomplete/);
});

test('a config is replaced whole, keeping its permissions', (t) => {
  const root = readyRepo(t, { '.mcp.json': '{"mcpServers":{}}' });
  chmodSync(join(root, '.mcp.json'), 0o600);
  const before = lstatSync(join(root, '.mcp.json')).ino;
  assert.equal(run(root).code, 0);
  const after = lstatSync(join(root, '.mcp.json'));
  assert.notEqual(after.ino, before);
  assert.equal(after.mode & 0o777, 0o600);
  assert.deepEqual(readdirSync(root).filter((name) => name.endsWith('.tmp')), []);
});

test('the check fails when git ignores a link the committed files sit behind', (t) => {
  const root = readyRepo(t);
  gitInit(root);
  run(root);
  rmSync(join(root, '.agents'), { recursive: true });
  symlinkSync('.claude', join(root, '.agents'));
  assert.equal(run(root, ['--check']).code, 0);
  write(join(root, '.gitignore'), '.agents\n');
  failsCheck(root, /is git-ignored/);

  // Only the folder the link leads to is ignored.
  rmSync(join(root, '.agents'));
  cpSync(join(root, '.claude'), join(root, 'shared'), { recursive: true });
  symlinkSync('shared', join(root, '.agents'));
  write(join(root, '.gitignore'), 'shared\n');
  failsCheck(root, /is git-ignored/);
});

test('a second app does not take over the launcher', (t) => {
  const root = readyRepo(t, { 'apps/web/package.json': declared() });
  run(root);
  const before = snapshot(root);
  const result = run(root, ['--app', 'apps/web']);
  assert.equal(result.code, 1);
  assert.match(result.out, /starts the app in \.; .*delete it[\s\S]*Nothing was changed/);
  assert.deepEqual(snapshot(root), before);
});

test('a rule setup wrote for another app fails setup and the check', (t) => {
  const root = readyRepo(t, { 'AGENTS.md': `${RULE} The app is in \`apps/old\`; run the Dialtone CLI from there.\n` });
  const result = run(root);
  assert.equal(result.code, 1);
  assert.match(result.out, /AGENTS\.md: its rule names another app/);
  failsCheck(root, /AGENTS\.md: its rule names another app/);
});

test('an example inside a longer fence does not count as the rule', (t) => {
  const root = readyRepo(t, { 'AGENTS.md': '````md\n```\nuse-dialtone\n```\n````\n' });
  run(root);
  assert.ok(read(join(root, 'AGENTS.md')).includes(RULE));
});

test('skill folders linked to each other, either way, get one copy and no failure', (t) => {
  for (const [link, target] of [['.agents', '.claude'], ['.claude', '.agents']]) {
    const root = readyRepo(t, { [`${target}/skills/.keep`]: '' });
    mkdirSync(join(root, link));
    symlinkSync(`../${target}/skills`, join(root, link, 'skills'));
    const result = run(root);
    assert.equal(result.code, 0, `${link}: ${result.out}`);
    assert.equal(run(root, ['--check']).code, 0, link);
  }
});

test('the check repeats that a team’s own rule wording was kept', (t) => {
  const root = readyRepo(t, { 'AGENTS.md': 'Always use-dialtone first.\n' });
  run(root);
  assert.match(run(root, ['--check']).out, /AGENTS\.md already mentions use-dialtone/);
});

test('an incomplete install’s empty launcher template replaces nothing', (t) => {
  const own = fileURLToPath(new URL('..', import.meta.url));
  const copy = tempRepo(t, { 'package.json': read(join(own, 'package.json')), 'launcher/mcp-server.mjs': '' });
  cpSync(join(own, 'build'), join(copy, 'build'), { recursive: true });
  cpSync(join(own, 'skills'), join(copy, 'skills'), { recursive: true });
  symlinkSync(join(own, 'node_modules'), join(copy, 'node_modules'));
  const root = readyRepo(t);
  run(root);
  const before = snapshot(root);
  const result = spawnSync(process.execPath, [join(copy, 'build/index.js'), 'setup'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr, /launcher template is incomplete[\s\S]*Nothing was changed/);
  assert.deepEqual(snapshot(root), before);
});

// Modes don't close a folder to Windows or to root.
const noModes = { skip: process.platform === 'win32' || process.getuid?.() === 0 };

/** Runs `run` with `path` closed to writing. */
function closed (path, run) {
  chmodSync(path, 0o555);
  try {
    return run();
  } finally {
    chmodSync(path, 0o755);
  }
}

/** `setup` started by a script that runs `before` in the same process first. */
const runAfter = (cwd, before) => spawnSync(process.execPath, ['--input-type=module', '-e',
  `${before}\nprocess.argv = [process.execPath, ${JSON.stringify(server)}, 'setup'];\nawait import(${JSON.stringify(pathToFileURL(server).href)});`,
], { cwd, encoding: 'utf8' });

test('a later run is not probed, since running it again repairs it', noModes, (t) => {
  const root = readyRepo(t);
  run(root);
  rmSync(join(root, '.claude/skills/use-dialtone'), { recursive: true });
  const result = closed(join(root, '.claude/skills'), () => run(root));
  assert.match(result.out, /Skipped \.claude\/skills\/use-dialtone/);
  assert.doesNotMatch(result.out, /Can't write/);
});

test('the probe leaves alone what setup does not write itself', noModes, (t) => {
  // The app's folder belongs to the package manager.
  const app = tempRepo(t, { 'package-lock.json': '{}', 'apps/web/package.json': manifest({ '@dialpad/dialtone': '10.0.0' }) });
  const printed = closed(join(app, 'apps/web'), () => run(app, ['--app', 'apps/web', '--no-install']));
  assert.equal(printed.code, 0, printed.out);
  // An existing registration gets no approvals, so nothing goes in .claude.
  const wired = readyRepo(t, { '.mcp.json': { mcpServers: { dialtone: { command: 'node', args: ['-e', FIND] } } } });
  mkdirSync(join(wired, '.claude/skills'), { recursive: true });
  const kept = closed(join(wired, '.claude'), () => run(wired));
  assert.equal(kept.code, 0, kept.out);
  // Someone's own skill copy is left as it is.
  const own = readyRepo(t, { '.agents/skills/use-dialtone/SKILL.md': 'mine' });
  const skipped = closed(join(own, '.agents/skills/use-dialtone'), () => run(own));
  assert.match(skipped.out, /delete the folder and run setup again/);
  assert.doesNotMatch(skipped.out, /Can't write/);
});

test('the probe removes only what it made', noModes, (t) => {
  // A folder made under this mask refuses everything inside it, so making the next one fails partway.
  const masked = readyRepo(t);
  const refused = runAfter(masked, 'process.umask(0o222);');
  assert.match(refused.stderr, /Can't write[\s\S]*Nothing was changed/);
  for (const folder of ['.agents', '.claude', '.codex', '.dialtone']) assert.ok(!existsSync(join(masked, folder)), folder);
  // A file already under the probe's own name survives.
  const taken = readyRepo(t, { '.codex/keep': '' });
  runAfter(taken, '(await import(\'node:fs\')).writeFileSync(`.codex/.dialtone-probe-${process.pid}`, \'ours\');');
  assert.ok(readdirSync(join(taken, '.codex')).some((name) => name.startsWith('.dialtone-probe-')));
});

test('setup changes nothing when a folder it would write is closed to it, so the next run is still the first', noModes, (t) => {
  const root = readyRepo(t, { '.codex/keep': '' });
  chmodSync(join(root, '.codex'), 0o555);
  const before = snapshot(root);
  try {
    const blocked = run(root);
    assert.equal(blocked.code, 1, blocked.out);
    assert.match(blocked.out, /Can't write \.codex\. .*outside the sandbox or with approval\.\nNothing was changed\./);
    assert.deepEqual(snapshot(root), before);
    // The snapshot holds files only; the probe must not leave the folders it made either.
    assert.equal(existsSync(join(root, '.dialtone')), false);
  } finally {
    chmodSync(join(root, '.codex'), 0o755);
  }
  assert.match(run(root).out, /approves the Dialtone lookups/);
});
