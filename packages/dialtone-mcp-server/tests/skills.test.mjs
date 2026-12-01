import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
// SKILLS_DIR lets a broken copy be checked without editing the shipped skill.
const skillsRoot = process.env.SKILLS_DIR ? resolve(process.env.SKILLS_DIR) : join(packageRoot, 'skills');
const skillNames = readdirSync(skillsRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const read = (path) => readFileSync(path, 'utf8');

function parseSkill (name) {
  const text = read(join(skillsRoot, name, 'SKILL.md'));
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  const frontmatter = match
    ? Object.fromEntries(match[1].split('\n').map((line) => line.match(/^([\w-]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]))
    : null;
  return { text, frontmatter, body: match ? text.slice(match[0].length) : text };
}

// The tools and resources the server registers, read from source so the test needs no build.
const querySource = read(join(packageRoot, 'src/query-tools.ts'));
const indexSource = read(join(packageRoot, 'src/index.ts'));
const serverTools = new Set([
  ...[...querySource.matchAll(/^ {2}(search_[a-z_]+): \{/gm)].map((m) => m[1]),
  ...[...querySource.matchAll(/name: '(get_[a-z_]+)'/g)].map((m) => m[1]),
]);
const serverResources = new Set([...indexSource.matchAll(/"(dialtone:\/\/[a-z-]+)"/g)].map((m) => m[1]));

test('the server source still exposes the tools this test reads', () => {
  for (const tool of ['search_components', 'search_tokens', 'search_utility_classes', 'search_icons', 'search_documentation', 'get_component', 'get_documentation']) {
    assert.ok(serverTools.has(tool), `${tool} not found in src/query-tools.ts`);
  }
});

for (const name of skillNames) {
  test(`${name}: frontmatter names the skill and says when to use it`, () => {
    const { frontmatter } = parseSkill(name);
    assert.ok(frontmatter, 'SKILL.md must start with YAML frontmatter');
    assert.equal(frontmatter.name, name, 'frontmatter name must match the folder name');
    assert.match(frontmatter.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(frontmatter.description, 'description is required');
    assert.ok(frontmatter.description.length <= 1024, 'description must be at most 1024 characters');
    assert.match(frontmatter.description, /\bUse (before|when)\b/, 'description must say when to use the skill');
    // The frontmatter regex above would not notice a bare colon, but YAML parsers reject it.
    assert.doesNotMatch(frontmatter.description, /: | #/, 'description must not contain ": " or " #" (YAML reads them as syntax; reword)');
  });

  test(`${name}: every MCP tool and resource it names exists in the server`, () => {
    const { text } = parseSkill(name);
    const tools = [...new Set(text.match(/\b(?:search|get)_[a-z_]+\b/g) ?? [])];
    assert.ok(tools.length > 0, 'expected the skill to name lookup tools');
    for (const tool of tools) assert.ok(serverTools.has(tool), `unknown MCP tool ${tool}`);
    for (const uri of text.match(/dialtone:\/\/[a-z-]+/g) ?? []) assert.ok(serverResources.has(uri), `unknown MCP resource ${uri}`);
  });

  test(`${name}: get_component examples use only the tool's parameters`, () => {
    const { text } = parseSkill(name);
    const schema = querySource.slice(querySource.indexOf('name: \'get_component\''), querySource.indexOf('name: \'get_documentation\''));
    const params = new Set([...schema.slice(schema.indexOf('properties: {')).matchAll(/^ {10}([a-z]+):/gm)].map((m) => m[1]));
    assert.ok(params.has('component') && params.has('field'), 'get_component schema not found in src/query-tools.ts');
    const examples = [...text.matchAll(/\{\s*"component"[^}]*\}/g)].map((m) => m[0]);
    assert.ok(examples.length > 0, 'expected a get_component example');
    for (const example of examples) {
      for (const key of Object.keys(JSON.parse(example))) assert.ok(params.has(key), `get_component has no parameter ${key}`);
    }
  });

  test(`${name}: no Dialtone-repo paths or build steps`, () => {
    const { text } = parseSkill(name);
    const internal = /(^|[\s`(])(packages|apps|scripts|\.agents|\.github)\/|pnpm nx|nx run|run-skill-contract-evals/m;
    assert.doesNotMatch(text, internal);
  });

  test(`${name}: relative links resolve inside the skill`, () => {
    const { body } = parseSkill(name);
    for (const [, target] of body.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      const path = resolve(skillsRoot, name, target.split('#')[0]);
      assert.ok(path.startsWith(join(skillsRoot, name)), `${target} leaves the skill folder`);
      assert.ok(existsSync(path), `${target} does not exist`);
    }
  });
}

test('use-dialtone lists the reuse order of client-rules.json', () => {
  const { body } = parseSkill('use-dialtone');
  const order = JSON.parse(read(join(packageRoot, 'client-rules.json'))).priority.order;
  assert.deepEqual(order, ['component', 'primitive', 'utility-class', 'token']);
  const section = body.slice(body.indexOf('## Prefer what Dialtone already has'));
  const items = [...section.matchAll(/^\d+\. (.*)$/gm)].map((m) => m[1]);
  const primitives = /^(?=.*\bDtBox\b)(?=.*\bDtStack\b)(?=.*\bDtText\b)/;
  const cues = [/^A component\b/, primitives, /^Utility classes\b/, /^Custom CSS\b.*\btokens?\b/];
  assert.equal(items.length, cues.length, 'one numbered item per client-rules priority');
  items.forEach((item, i) => assert.match(item, cues[i], `item ${i + 1} should be about ${order[i]}`));
});

test('the package ships every skill file', () => {
  const [{ files }] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: packageRoot, encoding: 'utf8' }));
  const shipped = new Set(files.map((f) => f.path));
  for (const name of readdirSync(join(packageRoot, 'skills'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    assert.ok(shipped.has(`skills/${name}/SKILL.md`), `skills/${name}/SKILL.md is not in the package`);
  }
});

// install-skill copies into the folder it runs in. The copy logic runs from source (Node strips the types);
// the last test checks the built server hands the subcommand to it.
const installSource = pathToFileURL(join(packageRoot, 'src/install-skill.ts')).href;
const shipped = read(join(packageRoot, 'skills/use-dialtone/SKILL.md'));
const runInstall = (cwd, args = [], version = '1.2.3') => spawnSync(process.execPath, ['--input-type=module', '-e',
  `import { installSkill } from ${JSON.stringify(installSource)}; process.exitCode = installSkill(process.argv.slice(1), ${JSON.stringify(version)});`,
  '--', ...args], { cwd, encoding: 'utf8' });
const tempApp = (t) => {
  const app = mkdtempSync(join(tmpdir(), 'dialtone-install-skill-'));
  t.after(() => rmSync(app, { recursive: true, force: true }));
  return app;
};

test('install-skill writes both copies with a version stamp and replaces its own copies', (t) => {
  const app = tempApp(t);
  for (let run = 0; run < 2; run += 1) {
    const result = runInstall(app);
    assert.equal(result.status, 0, result.stderr);
  }
  for (const dir of ['.claude/skills', '.agents/skills']) {
    const copied = read(join(app, dir, 'use-dialtone/SKILL.md'));
    assert.match(copied, /^<!-- Copied from @dialpad\/dialtone-mcp-server 1\.2\.3 by install-skill \([0-9a-f]{16}\);/m);
    assert.equal(copied.replace(/\n<!-- Copied from [^\n]*\n/, ''), shipped, `${dir} copy differs from the package beyond the stamp`);
    assert.ok(!existsSync(join(app, dir, 'use-dialtone/use-dialtone')), `${dir} copy is nested`);
  }
});

test('install-skill leaves a copy it did not make alone unless --force is given', (t) => {
  const app = tempApp(t);
  const edited = join(app, '.claude/skills/use-dialtone/SKILL.md');
  mkdirSync(join(app, '.claude/skills/use-dialtone'), { recursive: true });
  writeFileSync(edited, `${shipped}\nApp note.\n`);
  const result = runInstall(app);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Skipped \.claude\/skills\/use-dialtone: .*--force/);
  assert.match(result.stdout, /Wrote \.agents\/skills\/use-dialtone/);
  assert.equal(read(edited), `${shipped}\nApp note.\n`);
  const forced = runInstall(app, ['--force']);
  assert.equal(forced.status, 0, forced.stderr);
  assert.match(forced.stdout, /Wrote \.claude\/skills\/use-dialtone .*--force/);
  assert.ok(!read(edited).includes('App note.'));
});

test('install-skill keeps a copy it made once that copy has been edited', (t) => {
  const app = tempApp(t);
  assert.equal(runInstall(app).status, 0);
  const copy = join(app, '.agents/skills/use-dialtone/SKILL.md');
  writeFileSync(copy, `${read(copy)}\nApp note.\n`);
  const result = runInstall(app);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Skipped \.agents\/skills\/use-dialtone: .*--force/);
  assert.match(result.stdout, /Wrote \.claude\/skills\/use-dialtone .*unedited/);
  assert.ok(read(copy).includes('App note.'));
});

test('install-skill restores a copy left at its backup path by an interrupted run', (t) => {
  const app = tempApp(t);
  assert.equal(runInstall(app).status, 0);
  const skills = join(app, '.claude/skills');
  writeFileSync(join(skills, 'use-dialtone/SKILL.md'), `${read(join(skills, 'use-dialtone/SKILL.md'))}\nApp note.\n`);
  // The state a run leaves when it stops between moving the old copy aside and renaming the new one in.
  renameSync(join(skills, 'use-dialtone'), join(skills, '.use-dialtone.install-skill-old'));
  mkdirSync(join(skills, '.use-dialtone.install-skill-new'));
  writeFileSync(join(skills, '.use-dialtone.install-skill-new/SKILL.md'), 'half written');
  const result = runInstall(app);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Skipped \.claude\/skills\/use-dialtone: .*--force/);
  assert.ok(read(join(skills, 'use-dialtone/SKILL.md')).includes('App note.'));
  assert.deepEqual(readdirSync(skills), ['use-dialtone']);
});

test('install-skill replaces an unstamped copy that matches the shipped files', (t) => {
  const app = tempApp(t);
  mkdirSync(join(app, '.agents/skills'), { recursive: true });
  cpSync(join(packageRoot, 'skills/use-dialtone'), join(app, '.agents/skills/use-dialtone'), { recursive: true });
  const result = runInstall(app);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Wrote \.agents\/skills\/use-dialtone .*matches the shipped files/);
});

test('install-skill works in a Claude Code worktree under .claude/worktrees', (t) => {
  const worktree = join(tempApp(t), '.claude/worktrees/app');
  mkdirSync(worktree, { recursive: true });
  writeFileSync(join(worktree, '.git'), 'gitdir: ../../../.git/worktrees/app\n');
  const result = runInstall(worktree);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.ok(existsSync(join(worktree, '.claude/skills/use-dialtone/SKILL.md')));
});

test('install-skill writes through a skills folder linked inside the project, once', (t) => {
  const app = tempApp(t);
  mkdirSync(join(app, '.agents/skills'), { recursive: true });
  mkdirSync(join(app, '.claude'));
  symlinkSync('../.agents/skills', join(app, '.claude/skills'), 'dir');
  const result = runInstall(app);
  assert.equal(result.status, 0, result.stdout);
  assert.ok(existsSync(join(app, '.agents/skills/use-dialtone/SKILL.md')));
  assert.deepEqual(readdirSync(join(app, '.agents/skills')), ['use-dialtone']);
});

test('install-skill follows a skills link whose target does not exist yet', (t) => {
  const app = tempApp(t);
  mkdirSync(join(app, '.claude'));
  // Git does not keep empty folders, so a committed link can point at a skills folder not created yet.
  symlinkSync('../.agents/skills', join(app, '.claude/skills'), 'dir');
  const result = runInstall(app);
  assert.equal(result.status, 0, result.stdout);
  assert.deepEqual(readdirSync(join(app, '.agents/skills')), ['use-dialtone']);
});

test('install-skill reports a .claude that is a file and still writes .agents', (t) => {
  const app = tempApp(t);
  writeFileSync(join(app, '.claude'), 'not a folder');
  const result = runInstall(app);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Skipped \.claude\/skills\/use-dialtone: /);
  assert.ok(existsSync(join(app, '.agents/skills/use-dialtone/SKILL.md')));
});

test('install-skill leaves a skills folder outside the project untouched without --force', (t) => {
  const root = tempApp(t);
  const app = join(root, 'app');
  const outside = join(root, 'outside');
  mkdirSync(join(app, '.claude'), { recursive: true });
  mkdirSync(join(outside, '.use-dialtone.install-skill-old'), { recursive: true });
  symlinkSync(outside, join(app, '.claude/skills'), 'dir');
  symlinkSync(join(root, 'elsewhere'), join(outside, 'use-dialtone'), 'dir');
  const result = runInstall(app);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Skipped \.claude\/skills\/use-dialtone: .*outside this folder/);
  assert.ok(existsSync(join(outside, '.use-dialtone.install-skill-old')));
});

test('install-skill keeps a link from one copy to the other', (t) => {
  const app = tempApp(t);
  assert.equal(runInstall(app).status, 0);
  rmSync(join(app, '.agents/skills/use-dialtone'), { recursive: true });
  symlinkSync('../../.claude/skills/use-dialtone', join(app, '.agents/skills/use-dialtone'), 'dir');
  const result = runInstall(app);
  assert.equal(result.status, 0, result.stdout);
  assert.ok(lstatSync(join(app, '.agents/skills/use-dialtone')).isSymbolicLink());
});

test('install-skill does not let an older version replace a newer copy', (t) => {
  const app = tempApp(t);
  assert.equal(runInstall(app, [], '2.0.0').status, 0);
  const result = runInstall(app, [], '1.9.0');
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Skipped \.claude\/skills\/use-dialtone: .*2\.0\.0.*1\.9\.0/);
  assert.match(read(join(app, '.claude/skills/use-dialtone/SKILL.md')), /dialtone-mcp-server 2\.0\.0 by install-skill/);
});

test('install-skill orders prereleases: a later beta is newer, a release beats its prerelease', (t) => {
  const app = tempApp(t);
  assert.equal(runInstall(app, [], '1.16.0-beta.2').status, 0);
  assert.equal(runInstall(app, [], '1.16.0-beta.1').status, 1);
  assert.equal(runInstall(app, [], '1.16.0').status, 0);
  assert.equal(runInstall(app, [], '1.16.0-beta.3').status, 1);
});

test('install-skill treats SKILL.md replaced by a link as an edit', (t) => {
  const app = tempApp(t);
  assert.equal(runInstall(app).status, 0);
  const skill = join(app, '.claude/skills/use-dialtone/SKILL.md');
  renameSync(skill, join(app, 'moved-SKILL.md'));
  symlinkSync(join(app, 'moved-SKILL.md'), skill);
  const result = runInstall(app);
  assert.equal(result.status, 1);
  assert.ok(lstatSync(skill).isSymbolicLink());
});

test('install-skill does not count Finder or Explorer files as edits', (t) => {
  const app = tempApp(t);
  assert.equal(runInstall(app).status, 0);
  writeFileSync(join(app, '.claude/skills/use-dialtone/.DS_Store'), 'finder');
  const result = runInstall(app);
  assert.equal(result.status, 0, result.stdout);
});

test('the built server runs install-skill instead of starting', (t) => {
  const built = join(packageRoot, 'build/index.js');
  assert.ok(existsSync(built), 'build the package first: pnpm nx run dialtone-mcp-server:build');
  const app = tempApp(t);
  const result = spawnSync(process.execPath, [built, 'install-skill'], { cwd: app, encoding: 'utf8', timeout: 10000 });
  assert.equal(result.status, 0, result.stderr);
  const version = JSON.parse(read(join(packageRoot, 'package.json'))).version;
  assert.match(read(join(app, '.claude/skills/use-dialtone/SKILL.md')), new RegExp(`dialtone-mcp-server ${version.replace(/\./g, '\\.')} by install-skill`));
});
