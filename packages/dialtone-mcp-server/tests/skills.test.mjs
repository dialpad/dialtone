import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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

// The skill's Color and Text bullets restate client-rules.json (the single source). Expected values come from
// the JSON, so editing one file without the other fails. Spacing and size have no client-rules entry to compare.
const clientRules = () => JSON.parse(read(join(packageRoot, 'client-rules.json')));
const bulletByLabel = (body, label) => {
  const line = body.split('\n').find((l) => l.startsWith(`- **${label}:**`));
  assert.ok(line, `use-dialtone has no "${label}" bullet`);
  return line;
};
const dtNames = (text) => text.match(/(?<![\w-])(?:--dt-[a-z0-9-]+|d-[a-z0-9-]+)/g) ?? [];

test('use-dialtone Color bullet agrees with the colors rules of client-rules.json', () => {
  const { colors } = clientRules();
  const { semantic, base, examples } = colors.details;
  assert.deepEqual(colors.order, ['semantic', 'base']);
  assert.match(base, /deprecated/, 'client-rules base detail no longer says base tokens are deprecated; update the skill Color bullet');
  assert.match(base, /product designer/i, 'client-rules base detail no longer names a product designer; update the skill Color bullet');

  const bullet = bulletByLabel(parseSkill('use-dialtone').body, 'Color');
  const [recommended, baseSentence, ...extra] = bullet.split(/(?=Base color)/);
  assert.ok(baseSentence && extra.length === 0, 'Color bullet should recommend semantic tokens, then say what base tokens are');
  const recommendedByRules = new Set([...dtNames(semantic), ...examples.good]);
  const avoidedByRules = new Set([...dtNames(base), ...examples.avoid]);
  assert.ok(dtNames(recommended).length > 0, 'Color bullet should name a semantic token');
  for (const name of dtNames(recommended)) assert.ok(recommendedByRules.has(name), `${name} is not a color token client-rules recommends`);
  assert.ok(dtNames(baseSentence).length > 0, 'Color bullet should name a base token');
  for (const name of dtNames(baseSentence)) assert.ok(avoidedByRules.has(name), `${name} is not a base color token client-rules says to avoid`);
  assert.match(baseSentence, /deprecated/, 'Color bullet must say base tokens are deprecated');
  assert.match(bullet, /product designer/i, 'Color bullet must send the reader to a product designer');
});

test('use-dialtone Text bullet agrees with the typography rules of client-rules.json', () => {
  const { typography } = clientRules();
  const { examples } = typography.details;
  assert.deepEqual(typography.order.slice(0, 2), ['dt-text', 'typography-class']);
  for (const word of ['variant', 'tone']) assert.ok(typography.details['dt-text'].includes(word), `client-rules dt-text detail no longer mentions ${word}; update the skill Text bullet`);

  const bullet = bulletByLabel(parseSkill('use-dialtone').body, 'Text');
  // DtText with variant and tone first, then typography classes or complete tokens.
  const positions = ['DtText', '`variant`', '`tone`', 'typography classes', 'tokens'].map((cue) => bullet.indexOf(cue));
  assert.ok(positions.every((p) => p >= 0), 'Text bullet should name DtText, variant, tone, typography classes and tokens');
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b), 'Text bullet should list DtText before typography classes and tokens, as client-rules does');

  const tag = bullet.match(/<dt-text [^>]*>/)?.[0];
  assert.ok(tag, 'Text bullet should show a dt-text example');
  assert.ok(examples.good.some((example) => example.startsWith(tag)), `${tag} is not a dt-text example client-rules recommends`);
  // The class and token the typography-class rule itself names count too (--dt-text-body-md is only there).
  const good = new Set([...examples.good, typography.details['typography-class']].flatMap(dtNames));
  const named = dtNames(bullet);
  assert.ok(named.length > 0, 'Text bullet should name a typography class or token');
  for (const name of named) assert.ok(good.has(name), `${name} is not a typography class or token client-rules recommends`);

  // client-rules' avoid example is a separate font-size class plus a line-height class.
  assert.ok(examples.avoid.some((example) => /\bd-fs-/.test(example) && /\bd-lh-/.test(example)), 'client-rules no longer avoids separate font-size and line-height classes; update the skill Text bullet');
  assert.match(bullet, /\bAvoid\b.*font-size.*line-height/i, 'Text bullet must say to avoid separate font-size and line-height');
});

// The stop table is typed by hand, so check every pixel value against the token source: a token change fails here.
const tokens = ['root.json', 'base/default.json'].map((file) => JSON.parse(read(join(packageRoot, '../dialtone-tokens/tokens', file))));
const tokenPx = (path) => {
  const token = tokens.map((source) => path.split('.').reduce((node, key) => node?.[key], source)).find(Boolean);
  if (!token) return undefined;
  const literal = token.value.match(/^(\d+(?:\.\d+)?)px$/);
  if (literal) return Number(literal[1]);
  const [, ref, factor = '1'] = token.value.match(/^\{([^}]+)\}(?: \* ([\d.]+))?$/);
  return tokenPx(ref) * Number(factor);
};
const stopKeys = (family) => Object.keys(tokens[1][family]).filter((key) => /^\d+$/.test(key)).map(Number);

test('use-dialtone stop table and stop pixels match the spacing and layout tokens', () => {
  const { body } = parseSkill('use-dialtone');
  const lines = body.split('\n');
  const px = (family, stop) => (tokenPx(`${family}.${stop}`) === undefined ? 'none' : `${tokenPx(`${family}.${stop}`)}px`);
  const header = lines.indexOf('| Stop | Spacing | Layout |');
  assert.ok(header >= 0, 'expected a "| Stop | Spacing | Layout |" table');
  assert.equal(lines[header + 1], '| --- | --- | --- |');
  const end = lines.indexOf('', header);
  // Cells are trimmed, so a row with odd spacing is read and checked, not skipped.
  const rows = lines.slice(header + 2, end).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
  for (const [stop, spacing, layout, ...extra] of rows) {
    assert.equal(extra.length, 0, `row ${stop} should have three cells`);
    assert.equal(spacing, px('spacing', stop), `spacing ${stop}`);
    assert.equal(layout, px('layout', stop), `layout ${stop}`);
  }
  // Every spacing stop from 25 and every layout stop up to 800 has a row; the line after the table covers the rest.
  const expected = [...new Set([...stopKeys('spacing').filter((s) => s >= 25), ...stopKeys('layout').filter((s) => s >= 25 && s <= 800)])];
  assert.deepEqual(rows.map(([stop]) => stop), expected.sort((a, b) => a - b).map(String));
  const top = Math.max(...stopKeys('layout'));
  const stepsAbove800 = Array.from({ length: (top - 800) / 50 }, (_, i) => 850 + i * 50);
  assert.deepEqual(stopKeys('layout').filter((s) => s > 800), stepsAbove800, 'layout stops above 800 should step by 50');
  assert.ok(tokens[1].spacing['0'] && tokens[1].layout['0'], 'the line names spacing 0 and layout 0');
  const fixed = Object.keys(tokens[1].layout).filter((key) => /^\d+px$/.test(key)).map((key) => `\`${key}\``);
  assert.ok(tokens[1].layout['50-percent'], 'the line names --dt-layout-50-percent');
  assert.equal(lines[end + 1], `Spacing also has \`0\` and \`1\` (${px('spacing', 1)}). Layout also has \`0\`, continues in steps of 50 (${px('layout', 50)}) up to \`${top}\` (${px('layout', top)}), has fixed stops ${fixed.slice(0, -1).join(', ')} and ${fixed.at(-1)}, and has percent stops such as \`--dt-layout-50-percent\` (DtBox \`50p\`).`);
  // The bullet's worked example uses the same stop number in both families.
  assert.ok(bulletByLabel(body, 'Layout stops are not spacing stops').includes(`\`--dt-spacing-550\` and DtBox \`padding="550"\` are ${px('spacing', 550)}; \`--dt-layout-550\` and DtBox \`inline-size="550"\` are ${px('layout', 550)}.`), 'the bullet should give the 550 stop in pixels for both families');
});

test('the package ships every skill file, the launcher and its command', () => {
  const [{ files }] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: packageRoot, encoding: 'utf8' }));
  const shipped = new Set(files.map((f) => f.path));
  const { bin } = JSON.parse(read(join(packageRoot, 'package.json')));
  for (const file of ['launcher/mcp-server.mjs', ...Object.values(bin)]) assert.ok(shipped.has(file), `${file} is not in the package`);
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

test('install-skill refuses a folder under .claude that has its own .git but is not a worktree', (t) => {
  const app = tempApp(t);
  mkdirSync(join(app, '.git'));
  const nested = join(app, '.claude/skills');
  mkdirSync(join(nested, '.git'), { recursive: true });
  const result = runInstall(nested);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not from inside \.claude or \.agents/);
  assert.ok(!existsSync(join(nested, '.claude')));
});

test('install-skill does not follow a linked folder inside a copy', (t) => {
  const root = tempApp(t);
  const app = join(root, 'app');
  mkdirSync(app);
  assert.equal(runInstall(app).status, 0);
  // An unreadable folder behind the link: following it would fail with EACCES instead of reporting an edit.
  mkdirSync(join(root, 'big'));
  writeFileSync(join(root, 'big/a.txt'), 'outside');
  symlinkSync(join(root, 'big'), join(app, '.claude/skills/use-dialtone/docs'), 'dir');
  symlinkSync('.', join(app, '.agents/skills/use-dialtone/loop'), 'dir');
  chmodSync(join(root, 'big'), 0o000);
  let result;
  try {
    result = runInstall(app);
  } finally {
    chmodSync(join(root, 'big'), 0o755);
  }
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Skipped \.claude\/skills\/use-dialtone: edited/);
  assert.match(result.stdout, /Skipped \.agents\/skills\/use-dialtone: edited/);
});

test('install-skill reports a .claude that is a file and still writes .agents', (t) => {
  const app = tempApp(t);
  writeFileSync(join(app, '.claude'), 'not a folder');
  const result = runInstall(app);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Skipped \.claude\/skills\/use-dialtone: /);
  assert.ok(existsSync(join(app, '.agents/skills/use-dialtone/SKILL.md')));
});

test('install-skill skips any link on the path unless --force, and leaves what it points to alone', (t) => {
  const root = tempApp(t);
  const app = join(root, 'app');
  const outside = join(root, 'outside');
  mkdirSync(join(app, '.claude'), { recursive: true });
  mkdirSync(outside);
  writeFileSync(join(outside, 'keep.txt'), 'outside');
  symlinkSync(outside, join(app, '.claude/skills'), 'dir');
  const result = runInstall(app);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Skipped \.claude\/skills\/use-dialtone: \.claude\/skills is a link\. .*--force/);
  assert.match(result.stdout, /Wrote \.agents\/skills\/use-dialtone/);
  assert.deepEqual(readdirSync(outside), ['keep.txt']);
  const forced = runInstall(app, ['--force']);
  assert.equal(forced.status, 0, forced.stdout);
  assert.ok(existsSync(join(outside, 'use-dialtone/SKILL.md')));
});

test('install-skill says --force replaces a linked copy with a local one', (t) => {
  const root = tempApp(t);
  const app = join(root, 'app');
  mkdirSync(join(app, '.claude/skills'), { recursive: true });
  mkdirSync(join(root, 'shared'));
  writeFileSync(join(root, 'shared/SKILL.md'), 'shared');
  symlinkSync(join(root, 'shared'), join(app, '.claude/skills/use-dialtone'), 'dir');
  assert.match(runInstall(app).stdout, /use-dialtone is a link\. --force replaces the link with a local copy/);
  assert.equal(runInstall(app, ['--force']).status, 0);
  assert.equal(read(join(root, 'shared/SKILL.md')), 'shared');
  assert.ok(!lstatSync(join(app, '.claude/skills/use-dialtone')).isSymbolicLink());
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
  // Only files with those names are ignored; a folder named like one holds real content.
  mkdirSync(join(app, '.claude/skills/use-dialtone/Thumbs.db'));
  writeFileSync(join(app, '.claude/skills/use-dialtone/Thumbs.db/notes.md'), 'notes');
  assert.equal(runInstall(app).status, 1);
  assert.ok(existsSync(join(app, '.claude/skills/use-dialtone/Thumbs.db/notes.md')));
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

test('install-skill --check passes for current copies and changes nothing when one is not', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'dt-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, [join(packageRoot, 'build/index.js'), 'install-skill', ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(cli('--check').status, 1);
  assert.ok(!existsSync(join(root, '.claude')));
  cli();
  assert.equal(cli('--check').status, 0);
  writeFileSync(join(root, '.agents/skills/use-dialtone/SKILL.md'), 'mine');
  const stale = cli('--check');
  assert.equal(stale.status, 1);
  assert.match(stale.stdout, /\.agents\/skills\/use-dialtone/);
  assert.equal(read(join(root, '.agents/skills/use-dialtone/SKILL.md')), 'mine');
});
