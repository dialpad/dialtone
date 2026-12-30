// The setup notice the built server puts at the start of its instructions. Every silent case changes one
// thing in a repo that otherwise hears a notice.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ROUTING_INSTRUCTIONS } from '../src/query-tools.ts';
import { manifest, tempRepo, umbrellaFiles, write } from './setup-fixtures.mjs';

const own = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(path, 'utf8');
const { version } = JSON.parse(read(join(own, 'package.json')));
const SERVER = '@dialpad/dialtone-mcp-server';

/** The built server as an app would have it installed. */
function installServer (app) {
  const at = join(app, 'node_modules', SERVER);
  for (const part of ['build', 'skills', 'launcher', 'package.json']) {
    cpSync(join(own, part), join(at, part), { recursive: true });
  }
  symlinkSync(join(own, 'node_modules'), join(at, 'node_modules'));
  return at;
}

const appFiles = (prefix = '') => ({
  [`${prefix}package.json`]: manifest({ '@dialpad/dialtone': '10.0.0' }),
  ...umbrellaFiles('10.0.0', prefix),
});

/** An app at the repository root with everything installed and no setup. */
function bareApp (t, files = {}) {
  const root = tempRepo(t, { ...appFiles(), 'package-lock.json': '{}', ...files });
  installServer(root);
  return root;
}

/** A workspace root that declares no Dialtone, with the app in apps/web. */
function monorepo (t, files = {}) {
  const root = tempRepo(t, {
    'package.json': { name: 'mono', private: true },
    'package-lock.json': '{}',
    ...appFiles('apps/web/'),
    ...files,
  });
  installServer(join(root, 'apps/web'));
  return root;
}

const installed = (app) => join(app, 'node_modules', SERVER, 'build/index.js');

async function instructions (cwd, { server = installed(cwd), args = [server], env = {} } = {}) {
  const inherited = { ...process.env };
  for (const name of ['DIALTONE_PROJECT_ROOT', 'DIALTONE_LOOKUP_ROOT', 'DIALTONE_DATA']) delete inherited[name];
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args, cwd, env: { ...inherited, ...env }, stderr: 'ignore',
  }), { timeout: 10000 });
  try {
    return client.getInstructions();
  } finally {
    await client.close();
  }
}

const COMMANDS = {
  missing: `\`npx -y ${SERVER}@latest setup\``,
  missingApp: `\`npx -y ${SERVER}@latest setup --app <app folder>\``,
  stale: '`node .dialtone/mcp-server.mjs --setup`',
  behind: '`node .dialtone/mcp-server.mjs --setup`',
};
// What tells one message from another.
const OPENINGS = {
  missing: /^Required in your final reply: say Dialtone setup is missing here and ask/,
  missingApp: /^Required in your final reply: say Dialtone setup is missing; ask to run/,
  stale: /^Required in your final reply: say Dialtone setup is out of date/,
  behind: /^Required in your final reply: ask to update @dialpad\/dialtone-mcp-server and @dialpad\/dialtone-cli/,
};

async function speaks (kind, cwd, options) {
  const text = await instructions(cwd, options);
  const notice = text.slice(0, -ROUTING_INSTRUCTIONS.length - 1);
  assert.equal(text, `${notice} ${ROUTING_INSTRUCTIONS}`);
  assert.match(notice, OPENINGS[kind]);
  assert.ok(notice.includes(COMMANDS[kind]), notice);
  // A refresh never adds approvals, so its offers don't mention them.
  if (kind === 'stale' || kind === 'behind') assert.doesNotMatch(notice, /approv/i);
  assert.match(notice, /Never run it unasked or ask again after a no\.$/);
  // Codex shows the model the first 250 characters.
  assert.ok(notice.length <= 250, `${notice.length} characters`);
}

const silent = async (cwd, options) => assert.equal(await instructions(cwd, options), ROUTING_INSTRUCTIONS);

const dialtoneEntry = { command: 'npx', args: ['-y', SERVER] };

/** A dialtone CLI installed where an app at the root finds it. */
const cliFiles = (prefix = '') => {
  const at = `${prefix}node_modules/@dialpad/dialtone-cli`;
  return {
    [`${at}/package.json`]: { name: '@dialpad/dialtone-cli', version: '1.21.0', bin: { dialtone: 'build/index.js' } },
    [`${at}/build/index.js`]: '//\n',
  };
};

const declaring = (more) => manifest({ '@dialpad/dialtone': '10.0.0', ...more });
const bothTools = declaring({ [SERVER]: version, '@dialpad/dialtone-cli': '1.21.0' });

/** An umbrella that depends on a server newer than this one. */
const needsNewerServer = {
  'node_modules/@dialpad/dialtone/package.json': {
    ...umbrellaFiles('10.0.0')['node_modules/@dialpad/dialtone/package.json'],
    dependencies: { [SERVER]: '999.0.0', '@dialpad/dialtone-icons': '9.0.0' },
  },
};

test('missing: an app at the root with no setup', async (t) => {
  await speaks('missing', bareApp(t));
  await speaks('missing', bareApp(t, { '.mcp.json': { mcpServers: { other: { command: 'other' } } } }));
  await speaks('missing', bareApp(t, { 'package.json': bothTools, ...cliFiles() }));
});

test('missingApp: the app is in a subfolder and the session is there', async (t) => {
  const root = monorepo(t);
  const server = installed(join(root, 'apps/web'));
  await speaks('missingApp', join(root, 'apps/web'), { server });
  // The root declares no Dialtone.
  await silent(root, { server });
  // A team's no counts in the app's own Claude settings too.
  write(join(root, 'apps/web/.claude/settings.json'), { disabledMcpjsonServers: ['dialtone'] });
  await silent(join(root, 'apps/web'), { server });
});

test('a rule file over 1 MiB still hears the offer and is still set up', async (t) => {
  const big = (t) => bareApp(t, { 'CLAUDE.md': 'x'.repeat(2 * 1024 * 1024) });
  await speaks('missing', big(t));
  setUp(t, big);
});

test('missing: AGENTS.md linked to a CLAUDE.md that Codex reads in full', async (t) => {
  const root = bareApp(t, { 'CLAUDE.md': 'Ours.\n' });
  symlinkSync('CLAUDE.md', join(root, 'AGENTS.md'));
  await speaks('missing', root);
});

/** Puts a named pipe at `path`: reading it would never return. */
function pipeAt (path) {
  rmSync(path, { force: true });
  assert.equal(spawnSync('mkfifo', [path]).status, 0);
}

test('silent: a named pipe anywhere the check reads', { skip: process.platform === 'win32' }, async (t) => {
  const root = monorepo(t);
  const app = join(root, 'apps/web');
  const server = installed(app);
  await speaks('missingApp', app, { server });
  // Only the package manager walk reads the folder between the app and the root.
  pipeAt(join(root, 'apps/package.json'));
  await silent(app, { server });
  rmSync(join(root, 'apps/package.json'));
  pipeAt(join(root, 'package.json'));
  await silent(app, { server });
  // The app's installed server, read by a server from outside it.
  const bare = bareApp(t);
  const outside = { server: join(own, 'build/index.js') };
  await speaks('missing', bare, outside);
  pipeAt(join(bare, 'node_modules', SERVER, 'package.json'));
  await silent(bare, outside);
});

const SILENT = {
  'a pinned project root': { options: (root) => ({ env: { DIALTONE_PROJECT_ROOT: root } }) },
  'not a checkout': { change: (root) => rmSync(join(root, '.git'), { recursive: true }) },
  'Dialtone itself': {
    files: { 'package.json': { name: '@dialpad/dialtone', devDependencies: { '@dialpad/dialtone': '10.0.0' } } },
  },
  'a dialtone entry in .mcp.json': { files: { '.mcp.json': { mcpServers: { dialtone: dialtoneEntry } } } },
  'a dialtone entry in Codex config': {
    files: { '.codex/config.toml': `[mcp_servers.dialtone]\ncommand = "npx"\nargs = ["-y", "${SERVER}"]\n` },
  },
  'the server under another name': { files: { '.mcp.json': { mcpServers: { dt: dialtoneEntry } } } },
  'a skill someone added': { files: { '.claude/skills/use-dialtone/SKILL.md': 'Ours.\n' } },
  'Plug\'n\'Play': { files: { '.pnp.cjs': '' } },
  Bun: { files: { 'bun.lock': '' }, change: (root) => rmSync(join(root, 'package-lock.json')) },
  'no package manager': { change: (root) => rmSync(join(root, 'package-lock.json')) },
  'a linked skills folder': {
    change: (root) => {
      mkdirSync(join(root, 'skills'));
      mkdirSync(join(root, '.claude'));
      symlinkSync('../skills', join(root, '.claude/skills'));
    },
  },
  'Dialtone not installed': { change: (root) => rmSync(join(root, 'node_modules/@dialpad/dialtone'), { recursive: true }) },
  'an unparsable .mcp.json': { files: { '.mcp.json': '{' } },
  'a named pipe where a file is read': {
    skip: process.platform === 'win32',
    change: (root) => assert.equal(spawnSync('mkfifo', [join(root, 'CLAUDE.md')]).status, 0),
  },
  'a pinned lookup root': { options: (root) => ({ env: { DIALTONE_LOOKUP_ROOT: root } }) },
  // Each of these is a state `setup` would stop on.
  'Dialtone data half installed': {
    change: (root) => rmSync(join(root, 'node_modules/@dialpad/dialtone/dist/css/tokens-docs.json')),
  },
  'Dialtone older than declared': { files: { 'package.json': manifest({ '@dialpad/dialtone': '11.0.0' }) } },
  'a declared server that is not the installed one': {
    files: { 'package.json': declaring({ [SERVER]: '999.0.0' }) },
  },
  // Nothing but the declared-server check sees this one.
  'a declared server that names no version': {
    files: { 'package.json': declaring({ [SERVER]: version }) },
    change: (root) => write(join(root, 'node_modules', SERVER, 'package.json'), { name: SERVER, type: 'module' }),
    options: () => ({ server: join(own, 'build/index.js') }),
  },
  'a declared CLI that is incomplete': {
    files: { 'package.json': bothTools, ...cliFiles() },
    change: (root) => rmSync(join(root, 'node_modules/@dialpad/dialtone-cli/build/index.js')),
  },
  'a declared server older than Dialtone needs': {
    files: { 'package.json': declaring({ [SERVER]: version }), ...needsNewerServer },
  },
  'a Codex override that hides the rule': { files: { 'AGENTS.override.md': 'Ours.\n' } },
  'a Codex budget the new rule falls outside': { files: { '.codex/config.toml': 'project_doc_max_bytes = 10\n' } },
  'AGENTS.md linked to a CLAUDE.md longer than Codex reads': {
    files: { 'CLAUDE.md': 'x'.repeat(40 * 1024) },
    change: (root) => symlinkSync('CLAUDE.md', join(root, 'AGENTS.md')),
  },
  // A team's no.
  'a disabled dialtone server': { files: { '.claude/settings.json': { disabledMcpjsonServers: ['dialtone'] } } },
  'a deny rule for the lookups': { files: { '.claude/settings.json': { permissions: { deny: ['mcp__dialtone'] } } } },
  'an approvals file setup would skip': { files: { '.claude/settings.json': '{' } },
  'a rule file setup would skip': { change: (root) => writeFileSync(join(root, 'CLAUDE.md'), Buffer.from([0xff])) },
};

for (const [name, { files, change, options, skip }] of Object.entries(SILENT)) {
  test(`silent without setup: ${name}`, { skip }, async (t) => {
    const root = bareApp(t, files);
    change?.(root);
    await silent(root, options?.(root));
  });
}

/** A repository after `setup`, in `root` itself or in apps/web. */
function setUp (t, make, appPath = '.') {
  const at = `${appPath === '.' ? '' : `${appPath}/`}node_modules/@dialpad/dialtone-cli`;
  const root = make(t);
  const app = join(root, appPath);
  write(join(root, at, 'package.json'), { name: '@dialpad/dialtone-cli', version: '1.21.0', bin: { dialtone: 'build/index.js' } });
  write(join(root, at, 'build/index.js'), '//\n');
  write(join(app, 'package.json'), manifest({
    '@dialpad/dialtone': '10.0.0', [SERVER]: version, '@dialpad/dialtone-cli': '1.21.0',
  }));
  const args = appPath === '.' ? ['setup'] : ['setup', '--app', appPath];
  const result = spawnSync(process.execPath, [installed(app), ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return root;
}

const COPIES = ['.claude/skills/use-dialtone/SKILL.md', '.agents/skills/use-dialtone/SKILL.md'];

// An older or newer stamp leaves the copy unedited: the hash leaves the stamp out.
function restamp (root, to, copies = COPIES) {
  for (const copy of copies) {
    const path = join(root, copy);
    writeFileSync(path, read(path).replace(`dialtone-mcp-server ${version} by`, `dialtone-mcp-server ${to} by`));
  }
}

test('stale: skill copies older than the server, after setup', async (t) => {
  const root = setUp(t, bareApp);
  await silent(root);
  restamp(root, '0.0.1');
  await speaks('stale', root);
  // A newer outside server would call a correct repository old.
  await silent(root, { server: join(own, 'build/index.js') });
});

const KEPT = {
  'newer copies': (root) => restamp(root, '999.0.0'),
  'one newer copy and one older': (root) => {
    restamp(root, '999.0.0', [COPIES[0]]);
    restamp(root, '0.0.1', [COPIES[1]]);
  },
  'edited copies': (root) => {
    restamp(root, '0.0.1');
    for (const copy of COPIES) writeFileSync(join(root, copy), `${read(join(root, copy))}Ours.\n`);
  },
  'an edited launcher': (root) => {
    restamp(root, '0.0.1');
    const launcher = join(root, '.dialtone/mcp-server.mjs');
    writeFileSync(launcher, `${read(launcher)}// ours\n`);
  },
  'the app no longer declares Dialtone': (root) => {
    restamp(root, '0.0.1');
    write(join(root, 'package.json'), manifest({ [SERVER]: version, '@dialpad/dialtone-cli': '1.21.0' }));
  },
};

for (const [name, change] of Object.entries(KEPT)) {
  test(`silent after setup: ${name}`, async (t) => {
    const root = setUp(t, bareApp);
    change(root);
    await silent(root);
  });
}

test('stale: a monorepo app started by its launcher, silent in a second app', async (t) => {
  const root = setUp(t, monorepo, 'apps/web');
  restamp(root, '0.0.1');
  await speaks('stale', root, { args: [join(root, '.dialtone/mcp-server.mjs')] });
  const server = installed(join(root, 'apps/web'));
  await speaks('stale', join(root, 'apps/web'), { server });
  write(join(root, 'apps/admin/package.json'), manifest({ '@dialpad/dialtone': '10.0.0' }));
  // Only a server started directly: the launcher moves into its own app before the server looks.
  await silent(join(root, 'apps/admin'), { server });
  // From the root the app is off the session's path.
  await speaks('stale', root, { server });
});

test('skill folders linked to each other still hear both offers, as setup supports them', async (t) => {
  const linked = (t) => {
    const root = bareApp(t, { '.claude/skills/.keep': '' });
    mkdirSync(join(root, '.agents'));
    symlinkSync('../.claude/skills', join(root, '.agents/skills'));
    return root;
  };
  await speaks('missing', linked(t));
  const root = setUp(t, linked);
  restamp(root, '0.0.1', [COPIES[0]]);
  await speaks('stale', root);
  // One copy linked straight to the other, under its own skills folder.
  const direct = setUp(t, bareApp);
  rmSync(join(direct, '.agents/skills/use-dialtone'), { recursive: true });
  symlinkSync('../../.claude/skills/use-dialtone', join(direct, '.agents/skills/use-dialtone'));
  restamp(direct, '0.0.1', [COPIES[0]]);
  await speaks('stale', direct);
});

test('stale: an odd copy does not hide an older one', async (t) => {
  const odd = {
    'an edited copy': (root) => writeFileSync(join(root, COPIES[0]), `${read(join(root, COPIES[0]))}Ours.\n`),
    'a link in a copy': (root) => symlinkSync('..', join(root, '.claude/skills/use-dialtone/up')),
    'a stamp that is no version': (root) => restamp(root, 'soon', [COPIES[0]]),
  };
  for (const [name, change] of Object.entries(odd)) {
    await t.test(name, async (t) => {
      const root = setUp(t, bareApp);
      change(root);
      restamp(root, '0.0.1', [COPIES[1]]);
      await speaks('stale', root);
    });
  }
});

test('behind: the installed Dialtone needs a newer server, which comes before old copies', async (t) => {
  const root = setUp(t, bareApp);
  restamp(root, '0.0.1');
  const umbrella = join(root, 'node_modules/@dialpad/dialtone/package.json');
  const needs = { ...JSON.parse(read(umbrella)), dependencies: { [SERVER]: '999.0.0', '@dialpad/dialtone-icons': '9.0.0' } };
  write(umbrella, needs);
  await speaks('behind', root);
  // Said by any server, not only the app's own.
  await speaks('behind', root, { server: join(own, 'build/index.js') });
});
