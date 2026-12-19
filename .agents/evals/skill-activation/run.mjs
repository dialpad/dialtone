#!/usr/bin/env node
// On-demand skill activation and outcome eval: runs real prompts through Claude Code and Codex and
// reports, per prompt and client, whether the expected skill loaded and whether the outcome was
// right. Not wired into CI. See README.md.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isLoaded, lookedUpGuide, parseClaudeLog, parseDiff, parseCodexLog, scoreOutcome, userSkillReads, gapExcuses, gapCap } from './score.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// Git variables that point at a repository (set when run from a git hook, say) would send lane commands and the
// clients to the caller's repo instead of the scratch lane.
for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_COMMON_DIR', 'GIT_NAMESPACE', 'GIT_PREFIX']) delete process.env[k];
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
const repoRoot = git(here, 'rev-parse', '--show-toplevel').trim();
const mcpRoot = join(repoRoot, 'packages/dialtone-mcp-server');
const TIMEOUT_MS = 600_000;

// The recorded trial's tool list (read, search and edit, plus read-only shell), plus the version and CLI
// commands the skills themselves tell a client to run. No build commands: the lanes have no node_modules.
const CLAUDE_ALLOWED = 'Read,Grep,Glob,Edit,Write,MultiEdit,Skill,TodoWrite,mcp__dialtone__*,Bash(git diff:*),Bash(git status:*),Bash(git log:*),Bash(git grep:*),Bash(ls:*),Bash(rg:*),Bash(grep:*),Bash(find:*),Bash(cat:*),Bash(head:*),Bash(sed -n:*),Bash(node:*),Bash(npm ls:*),Bash(npm exec --no:*),Bash(pnpm why:*),Bash(yarn why:*)';
// Pinned so results do not move with the CLI's default model.
const CODEX_MODEL = 'gpt-6.1-sol';

const die = (message) => { console.error(message); process.exit(2); };

const opts = { client: 'claude,codex', prompt: '', runs: '2', out: '', lanes: '1', mcp: '' };
for (let i = 2; i < process.argv.length; i += 2) {
  const flag = process.argv[i].replace(/^--/, '');
  if (!(flag in opts) || process.argv[i + 1] === undefined) die(`Usage: run.mjs [--client claude|codex] [--prompt P1,P3] [--runs N] [--out <dir>] [--lanes N] [--mcp <index.js>]  (bad flag ${process.argv[i]})`);
  opts[flag] = process.argv[i + 1];
}
const clients = [...new Set(opts.client.split(','))];
if (clients.some((c) => !['claude', 'codex'].includes(c))) die('--client must be claude, codex or claude,codex');
const runs = Number(opts.runs);
const lanes = Number(opts.lanes);
if (!Number.isInteger(runs) || runs < 1) die('--runs must be a positive integer');
if (!Number.isInteger(lanes) || lanes < 1 || lanes > 3) die('--lanes must be 1 to 3');

// Untracked files are copied into every lane, so logs written inside the repo would reach later runs.
function realish(path) {
  const rest = [];
  let dir = resolve(path);
  while (!existsSync(dir)) { rest.unshift(dir.slice(dirname(dir).length + 1)); dir = dirname(dir); }
  return join(realpathSync(dir), ...rest);
}
if (opts.out) {
  const rel = relative(realpathSync(repoRoot), realish(opts.out));
  const outside = rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel);
  if (!outside) die(`--out ${opts.out} is inside the repo; pick a folder outside it`);
}

const allCases = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8')).cases;
const wanted = [...new Set(opts.prompt ? opts.prompt.split(',') : allCases.map((c) => c.id))];
const cases = wanted.map((id) => allCases.find((c) => c.id === id) ?? die(`unknown prompt ${id}`));
for (const c of cases) {
  if (c.where !== 'repo' && !existsSync(join(here, 'fixtures', c.where))) die(`${c.id}: no fixture ${c.where}`);
  if (!c.skill && c.lookup !== 'guide') die(`${c.id} needs a skill or lookup: "guide"`);
}
// An outcome gap names the checks it excuses; a loaded gap caps its misses.
for (const c of cases) {
  for (const g of c.knownGaps) {
    if (g.metric === 'outcome' && !(g.checks?.length && g.checks.every((n) => [...(c.editChecks ?? []), ...(c.askChecks ?? [])].includes(n)))) {
      die(`${c.id} ${g.client} outcome gap needs checks from the prompt's own lists`);
    }
    if (g.metric === 'loaded' && !Number.isInteger(g.maxMisses)) die(`${c.id} ${g.client} loaded gap needs maxMisses`);
  }
}

// Everything temporary lives under one folder; it is removed on exit, error or Ctrl-C.
const scratch = mkdtempSync(join(tmpdir(), 'dt-eval-'));
const out = opts.out || mkdtempSync(join(tmpdir(), 'dt-eval-out-'));
mkdirSync(out, { recursive: true });
const children = new Set();
let cleaned = false;
function cleanup() {
  if (cleaned) return;
  cleaned = true;
  for (const pid of children) { try { process.kill(-pid, 'SIGKILL'); } catch { /* already gone */ } }
  rmSync(scratch, { recursive: true, force: true });
}
process.on('exit', cleanup);
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(signal, () => { cleanup(); process.exit(code); });

// --mcp points at any built server; the default is this checkout's build, if there is one.
const mcpBuild = resolve(opts.mcp || join(mcpRoot, 'build/index.js'));
const haveMcp = existsSync(mcpBuild);
if (!haveMcp) console.log(`note: ${mcpBuild} not found; running without the Dialtone MCP server`);
const mcpVersion = haveMcp ? JSON.parse(readFileSync(join(dirname(mcpBuild), '../package.json'), 'utf8')).version : null;
const mcpUsed = haveMcp ? { path: mcpBuild, version: mcpVersion } : null;
const mcpConfig = join(scratch, 'mcp.json');
writeFileSync(mcpConfig, JSON.stringify({ mcpServers: haveMcp ? { dialtone: { command: 'node', args: [mcpBuild] } } : {} }));

// Repo prompts run in scratch repos built from the current checkout, uncommitted edits included, so a
// skill edit under test is what the clients see.
const dirty = git(repoRoot, 'stash', 'create').trim();
const checkoutSha = dirty || git(repoRoot, 'rev-parse', 'HEAD').trim();
const untracked = git(repoRoot, 'ls-files', '-o', '--exclude-standard', '-z').split('\0').filter(Boolean);
const commitArgs = ['-c', 'user.name=eval', '-c', 'user.email=eval@example.invalid', '-c', 'commit.gpgsign=false'];

// This folder's cases, README and fixture name each prompt's expected skill and outcome. A client that
// searches the repo would read them, so the lanes leave the folder out. Each run gets a new repo with
// one commit: no worktree link, no shared refs, no history that still holds the folder, and nothing an
// earlier run committed, branched or stashed.
const evalDir = relative(repoRoot, here);

function makeLane(key) {
  const dir = join(scratch, `repo-${key}`);
  mkdirSync(dir);
  execFileSync('bash', ['-c', 'set -o pipefail; git -C "$0" archive "$1" | tar -x -C "$2"', repoRoot, checkoutSha, dir]);
  // git lists an untracked nested repo as "dir/"; it is not part of this checkout, so it stays out.
  for (const file of untracked.filter((f) => !f.endsWith('/'))) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    cpSync(join(repoRoot, file), join(dir, file));
  }
  rmSync(join(dir, evalDir), { recursive: true, force: true });
  // The repo's rules forbid edits on staging and want work on a branch from it, as a developer would have.
  git(dir, 'init', '-q', '-b', 'staging');
  git(dir, 'add', '-A', '-f');
  git(dir, ...commitArgs, 'commit', '--no-verify', '--allow-empty', '-q', '-m', 'eval base');
  git(dir, 'switch', '-q', '-c', 'chore/NO-JIRA-local-work');
  return { dir, base: git(dir, 'rev-parse', 'HEAD').trim() };
}

// P7 and C6 to C10: a copy of a consumer fixture with use-dialtone installed the way a consumer would.
function makeConsumerApp(key, fixture) {
  const dir = join(scratch, `app-${key}`);
  cpSync(join(here, 'fixtures', fixture), dir, { recursive: true });
  git(dir, 'init', '-q');
  const version = JSON.parse(readFileSync(join(mcpRoot, 'package.json'), 'utf8')).version;
  const installSource = pathToFileURL(join(mcpRoot, 'src/install-skill.ts')).href;
  const install = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { installSkill } from ${JSON.stringify(installSource)}; process.exitCode = installSkill(process.argv.slice(1), ${JSON.stringify(version)});`,
    '--'], { cwd: dir, encoding: 'utf8', timeout: TIMEOUT_MS });
  if (install.status !== 0) throw new Error(`install-skill failed: ${install.stderr}`);
  git(dir, 'add', '-A');
  git(dir, ...commitArgs, 'commit', '--no-verify', '-q', '-m', 'baseline');
  return { dir, base: git(dir, 'rev-parse', 'HEAD').trim() };
}

function clientCommand(client, prompt, dir) {
  if (client === 'claude') {
    return ['claude', ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--model', 'claude-sonnet-5-5',
      '--setting-sources', 'project', '--strict-mcp-config', '--mcp-config', mcpConfig, '--allowedTools', CLAUDE_ALLOWED]];
  }
  const mcp = haveMcp ? ['-c', 'mcp_servers.dialtone.command="node"', '-c', `mcp_servers.dialtone.args=${JSON.stringify([mcpBuild])}`] : [];
  // --ignore-user-config keeps auth, so no credentials are copied.
  return ['codex', ['exec', '--json', '--ephemeral', '--ignore-user-config', '-s', 'workspace-write',
    '-m', CODEX_MODEL, '-c', 'model_reasoning_effort="medium"', ...mcp, '-C', dir, prompt]];
}

function runClient(client, prompt, dir) {
  return new Promise((resolve) => {
    const [cmd, args] = clientCommand(client, prompt, dir);
    const started = Date.now();
    const child = spawn(cmd, args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    children.add(child.pid);
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (error) => { stderr += String(error); });
    const timer = setTimeout(() => { timedOut = true; try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ } }, TIMEOUT_MS);
    child.on('close', (code) => {
      clearTimeout(timer);
      // The client's own children (MCP server, builds) share its process group.
      try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ }
      children.delete(child.pid);
      resolve({ code, stdout, stderr, timedOut, seconds: Math.round((Date.now() - started) / 1000) });
    });
  });
}

async function runJob(job) {
  const workdir = job.testCase.where === 'repo' ? makeLane(job.key) : makeConsumerApp(job.key, job.testCase.where);
  try {
    return await runIn(job, workdir);
  } finally {
    rmSync(workdir.dir, { recursive: true, force: true });
  }
}

async function runIn(job, workdir) {
  const result = await runClient(job.client, job.testCase.prompt, workdir.dir);
  // Intent-to-add makes new files show their content in the diff.
  git(workdir.dir, 'add', '-A', '-N');
  // Whole files as context, so a check can see a rule or tag opened far above the edited line. The format is
  // pinned so the runner's git config (diff.noprefix, mnemonicPrefix, external diff, color) cannot change it.
  const diff = git(workdir.dir, 'diff', '--no-ext-diff', '--no-color', '--src-prefix=a/', '--dst-prefix=b/',
    '--unified=100000', workdir.base)
    + git(workdir.dir, 'status', '--porcelain', '--untracked-files=all');
  const parsed = job.client === 'claude' ? parseClaudeLog(result.stdout) : parseCodexLog(result.stdout);
  // Content prompts measure the guide lookup; the skill that should lead to it is recorded beside it.
  const guide = job.testCase.lookup === 'guide';
  const loaded = guide
    ? lookedUpGuide(parsed.events, parseDiff(diff).files)
    : isLoaded(parsed.events, job.testCase.skill);
  const skillLoaded = guide && job.testCase.skill ? isLoaded(parsed.events, job.testCase.skill) : undefined;
  let outcome = scoreOutcome(job.testCase, { diff, final: parsed.final, events: parsed.events });
  if (result.timedOut) outcome = { pass: false, mode: 'timeout', reasons: ['timed out after 10 minutes'] };
  else if (parsed.isError || result.code !== 0 || (!parsed.events.length && !parsed.final)) {
    outcome = { pass: false, mode: 'error', reasons: [`client error (exit ${result.code}): ${(result.stderr.trim() || parsed.final).slice(-200)}`] };
  }
  writeFileSync(join(out, `${job.key}.log`), result.stdout);
  writeFileSync(join(out, `${job.key}.err`), result.stderr);
  writeFileSync(join(out, `${job.key}.diff`), diff);
  writeFileSync(join(out, `${job.key}.final.txt`), parsed.final);
  const record = {
    key: job.key, id: job.testCase.id, client: job.client, run: job.run, skill: job.testCase.skill, loaded, skillLoaded,
    outcome,
    seconds: result.seconds, exit: result.code, timedOut: result.timedOut, mcp: mcpUsed,
    sessionSkills: parsed.init?.skills ?? null, sessionMcp: parsed.init?.mcp ?? null,
    ...(job.client === 'codex' ? { userSkillReads: userSkillReads(parsed.events, workdir.dir, homedir()) } : {}),
  };
  writeFileSync(join(out, `${job.key}.json`), JSON.stringify(record, null, 2));
  console.log(`${job.key.padEnd(16)} ${guide ? 'guide ' : 'loaded'} ${loaded ? 'yes' : 'no '}  outcome ${outcome.pass ? 'pass' : outcome.mode === 'error' || outcome.mode === 'timeout' ? outcome.mode.toUpperCase() : 'FAIL'}  ${String(result.seconds).padStart(4)}s${outcome.pass ? '' : `  ${outcome.reasons.join('; ')}`}`);
  return record;
}

// One failing job (a git or install error) is recorded as an error run; it does not abort the others.
async function runJobSafely(job) {
  try {
    return await runJob(job);
  } catch (error) {
    const reasons = [`runner error: ${String(error?.message ?? error).slice(0, 200)}`];
    const record = { key: job.key, id: job.testCase.id, client: job.client, run: job.run, skill: job.testCase.skill, loaded: false, outcome: { pass: false, mode: 'error', reasons }, seconds: 0, exit: null, timedOut: false, mcp: mcpUsed };
    writeFileSync(join(out, `${job.key}.json`), JSON.stringify(record, null, 2));
    console.log(`${job.key.padEnd(16)} loaded no   outcome ERROR     0s  ${reasons[0]}`);
    return record;
  }
}

const jobs = [];
for (let run = 1; run <= runs; run += 1) {
  for (const testCase of cases) for (const client of clients) jobs.push({ testCase, client, run, key: `${testCase.id}-${client}-r${run}` });
}
const workers = Math.min(lanes, jobs.length);
const records = [];
const queue = [...jobs];
await Promise.all(Array.from({ length: workers }, async () => {
  while (queue.length) records.push(await runJobSafely(queue.shift()));
}));

// Cells: per prompt and client. A miss fails the run unless a known gap excuses it (gapExcuses), and an
// error or timeout is a miss in every cell, known gap or not.
let failed = false;
const cells = [];
console.log('\nprompt  client  loaded        outcome');
for (const testCase of cases) {
  for (const client of clients) {
    const mine = records.filter((r) => r.id === testCase.id && r.client === client);
    const errors = mine.filter((r) => r.outcome.mode === 'error' || r.outcome.mode === 'timeout').length;
    const cell = { id: testCase.id, client, n: mine.length, errors };
    const parts = [];
    for (const metric of ['loaded', 'outcome']) {
      const misses = mine.filter((r) => (metric === 'loaded' ? !r.loaded : !r.outcome.pass));
      const passes = mine.length - misses.length;
      const gap = testCase.knownGaps.find((g) => g.client === client && g.metric === metric);
      const miss = misses.length > 0;
      cell[metric] = passes;
      let note = '';
      // A capped gap prints its misses against the cap every time, so a standing gap stays visible.
      const allowed = gap?.maxMisses === undefined ? '' : ` of ${gapCap(gap, mine.length)}`;
      if (errors && metric === 'outcome') { note = ` MISS (${errors} error/timeout)`; failed = true; }
      else if (miss && gapExcuses(gap, metric, misses, mine.length)) note = ` (${misses.length}${allowed} known gap)`;
      else if (miss && gap) { note = ` MISS (${misses.length}${allowed}: beyond the known gap)`; failed = true; }
      else if (miss) { note = ' MISS'; failed = true; } else if (gap) note = ' (known gap now passes: remove it)';
      parts.push(`${passes}/${mine.length}${note}`);
    }
    cells.push(cell);
    console.log(`${testCase.id.padEnd(7)} ${client.padEnd(7)} ${parts[0].padEnd(13)} ${parts[1]}`);
  }
}

records.sort((a, b) => a.key.localeCompare(b.key));
writeFileSync(join(out, 'results.json'), JSON.stringify({
  checkout: { commit: checkoutSha, uncommittedEdits: Boolean(dirty), untrackedFiles: untracked.length },
  mcp: mcpUsed,
  runs: records,
  cells,
  failed,
}, null, 2));
console.log(`\nresults: ${join(out, 'results.json')}`);
process.exit(failed ? 1 : 0);
