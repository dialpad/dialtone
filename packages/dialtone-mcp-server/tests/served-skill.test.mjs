import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const server = join(packageRoot, 'build/index.js');
const shipped = readFileSync(new URL('../skills/use-dialtone/SKILL.md', import.meta.url));

// Speaks plain JSON-RPC the way a 2025-era client does, so the test needs no client SDK.
async function withServer(run, entry = server) {
  const child = spawn(process.execPath, [entry], { stdio: ['pipe', 'pipe', 'ignore'] });
  const pending = new Map();
  createInterface({ input: child.stdout }).on('line', line => {
    const message = JSON.parse(line);
    pending.get(message.id)?.(message);
  });
  let nextId = 0;
  const request = (method, params = {}) => new Promise(resolve => {
    const id = ++nextId;
    pending.set(id, resolve);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  try {
    const init = await request('initialize', {
      protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'served-skill-test', version: '1.0.0' },
    });
    child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
    await run(request, init.result);
  } finally {
    child.kill('SIGKILL');
  }
}

test('the shipped use-dialtone skill is served byte for byte, with a matching digest', () => withServer(async (request, init) => {
  assert.ok(init.capabilities.extensions['io.modelcontextprotocol/skills'], 'server declares the skills extension');
  const { skills } = (await request('skills/list')).result;
  assert.deepEqual(skills.map(skill => skill.frontmatter.name), ['use-dialtone']);
  assert.equal(skills[0].uri, 'skill://use-dialtone/SKILL.md');
  assert.equal(skills[0].resources[0].digest, `sha256:${createHash('sha256').update(shipped).digest('hex')}`);
  const { contents } = (await request('resources/read', { uri: skills[0].uri })).result;
  assert.equal(contents[0].text, shipped.toString('utf8'));
}));

test('serving the skill leaves the six lookup resources and seven tools as they were', () => withServer(async request => {
  const { resources } = (await request('resources/list')).result;
  assert.deepEqual(resources.slice(0, 6).map(resource => resource.uri), [
    'dialtone://utility-classes', 'dialtone://tokens', 'dialtone://components',
    'dialtone://icons', 'dialtone://documentation', 'dialtone://client-rules',
  ]);
  assert.deepEqual(resources.slice(6).map(resource => resource.uri), ['skill://use-dialtone/SKILL.md']);
  const { tools } = (await request('tools/list')).result;
  assert.deepEqual(tools.map(tool => tool.name).sort(), [
    'get_component', 'get_documentation', 'search_components', 'search_documentation',
    'search_icons', 'search_tokens', 'search_utility_classes',
  ]);
}));

test('lookups still work when the skills folder cannot be read', () => {
  // A copy of the build with no skills folder beside it, using the package's installed SDK.
  const copy = mkdtempSync(join(tmpdir(), 'dialtone-no-skills-'));
  cpSync(join(packageRoot, 'build'), join(copy, 'build'), { recursive: true });
  symlinkSync(join(packageRoot, 'node_modules'), join(copy, 'node_modules'), 'dir');
  return withServer(async (request, init) => {
    assert.equal(init.capabilities.extensions?.['io.modelcontextprotocol/skills'], undefined);
    const { tools } = (await request('tools/list')).result;
    assert.equal(tools.length, 7);
    const reply = (await request('tools/call', { name: 'search_tokens', arguments: { query: 'spacing 16px' } })).result;
    assert.match(reply.content[0].text, /--dt-spacing-200/);
  }, join(copy, 'build/index.js')).finally(() => rmSync(copy, { recursive: true, force: true }));
});
