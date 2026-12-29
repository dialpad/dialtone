import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import semver from 'semver';
import { installSkill, skillCopies } from '../install-skill.js';
import { declaredSpec, installedProblems, installedUmbrella, toolProblems, versionProblem } from './installed.js';
import { findInstalledServer, gitRoot, readJson, resolveApp, SERVER, within } from './paths.js';
import {
  blockedLink, claudeApprovals, claudeRegistration, codexRegistration, codexRuleProblems, LAUNCHER, launcherTarget,
  LOOKUP_TOOLS, repoPath, ruleTargets, type Result,
} from './targets.js';

const CLI = '@dialpad/dialtone-cli';
const LOCKFILES: Record<string, string> = {
  'package-lock.json': 'npm', 'npm-shrinkwrap.json': 'npm', 'pnpm-lock.yaml': 'pnpm', 'yarn.lock': 'yarn',
  'bun.lock': 'bun', 'bun.lockb': 'bun',
};

const HELP = `Usage: npx -y ${SERVER}@latest setup [--app <folder>] [--force] [--no-install] [--check]

Run at the repository root. Adds the Dialtone MCP server and CLI to the app, registers the server for
Claude Code (.mcp.json) and Codex (.codex/config.toml), adds the use-dialtone skill and Dialtone's rule,
and approves the lookup tools. Commit what it writes.

  --app <folder>  the app in a monorepo, such as apps/web
  --check         change nothing; exit 1 if any piece is missing or stale
  --force         replace a launcher, "dialtone" server or skill copy you have edited
  --no-install    print the install command instead of running it`;

interface Options { app?: string, check: boolean, force: boolean, install: boolean }

function parse(args: string[]): Options {
  const options: Options = { check: false, force: false, install: true };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--check') options.check = true;
    else if (args[i] === '--force') options.force = true;
    else if (args[i] === '--no-install') options.install = false;
    else if (args[i] === '--app' && args[i + 1]) options.app = args[i += 1];
    else throw new Error(`Unknown option: ${args[i]}\n\n${HELP}`);
  }
  return options;
}

interface Manager { command: string, args: string[] }

// packageManager, else the lockfile nearest the app. Throws for layouts setup doesn't support.
function packageManager(root: string, app: string): Manager {
  let name: string | undefined;
  let major: string | undefined;
  for (let dir = app; within(root, dir); dir = dirname(dir)) {
    if (existsSync(join(dir, '.pnp.cjs'))) throw new Error("Yarn or pnpm Plug'n'Play isn't supported.");
    const declared = readJson(join(dir, 'package.json'))?.packageManager;
    const locks = [...new Set(Object.keys(LOCKFILES).filter((file) => existsSync(join(dir, file))).map((file) => LOCKFILES[file]))];
    if (typeof declared === 'string') [name, major] = declared.split(/[@.]/);
    else if (locks.length > 1) throw new Error(`Found more than one lockfile in ${dir}; keep one, or set packageManager.`);
    else name = locks[0];
    if (name || dir === root) break;
  }
  if (name === 'bun') throw new Error("Bun isn't supported.");
  const atRoot = app === root;
  if (name === 'npm') return { command: 'npm', args: ['install', '--save-dev', '--save-exact'] };
  if (name === 'pnpm') {
    const workspace = atRoot && existsSync(join(root, 'pnpm-workspace.yaml'));
    return { command: 'pnpm', args: ['add', '-D', '-E', ...(workspace ? ['-w'] : [])] };
  }
  if (name === 'yarn') {
    const rc = join(root, '.yarnrc.yml');
    const berry = major ? major !== '1' : existsSync(rc);
    if (!berry) {
      const workspace = atRoot && readJson(join(root, 'package.json'))?.workspaces !== undefined;
      return { command: 'yarn', args: ['add', '--dev', '--exact', ...(workspace ? ['-W'] : [])] };
    }
    if (!existsSync(rc) || !/^nodeLinker:\s*["']?node-modules/m.test(readFileSync(rc, 'utf8'))) {
      throw new Error("Yarn Plug'n'Play isn't supported; set nodeLinker: node-modules.");
    }
    return { command: 'yarn', args: ['add', '-D', '-E'] };
  }
  throw new Error("Couldn't tell which package manager this app uses: add packageManager to package.json or commit a lockfile.");
}

const ownRoot = () => realpathSync(fileURLToPath(new URL(import.meta.url.endsWith('.ts') ? '../..' : '..', import.meta.url)));

function apply(context: { root: string, force: boolean }, result: Result, lines: string[]): boolean {
  if (result.write !== undefined) {
    // Checked again at the write: a dependency install can add links after the result was computed.
    const link = blockedLink(context, result.path);
    if (link) {
      lines.push(`Skipped ${result.path}: ${link}`);
      return false;
    }
    try {
      const path = join(context.root, result.path);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, result.write);
    } catch (error) {
      lines.push(`Skipped ${result.path}: couldn't write it (${(error as Error).message}).`);
      return false;
    }
    lines.push(`Wrote ${result.path}`);
  }
  if (result.skip) lines.push(`Skipped ${result.path}: ${result.skip}`);
  for (const note of result.notes ?? []) lines.push(`Note: ${note}`);
  return !result.skip;
}

// Every file the team has to receive. `setup` warns about these and `--check` fails on them.
const committedPaths = (context: { root: string, force: boolean }, appPath: string, version: string) => [
  LAUNCHER, '.mcp.json', '.codex/config.toml',
  ...ruleTargets(context, appPath).map((rule) => rule.path),
  ...skillCopies(version, context.root).flatMap((copy) => copy.files),
];

// git refuses to look through a linked folder, so the file a path leads to is checked too.
const ignored = (root: string, paths: string[]) => paths.filter((path) => {
  const real = existsSync(join(root, path)) ? repoPath(root, realpathSync(join(root, path))) : path;
  return [path, real].some((name) => spawnSync('git', ['check-ignore', '-q', name], { cwd: root }).status === 0);
});

function check(root: string, app: string, appPath: string, version: string): number {
  const failures = toolProblems(app, root);
  const notes: string[] = [];
  const server = findInstalledServer(app, root);
  const needed = installedUmbrella(app, root)?.dependencies?.[SERVER];
  if (server && needed && /^\d+\.\d+\.\d+$/.test(needed) && !semver.satisfies(server.version, `>=${needed}`)) {
    failures.push(`${SERVER} ${server.version} is older than the ${needed} your @dialpad/dialtone depends on.`);
  }
  const context = { root, force: false };
  const claude = claudeRegistration(context);
  const codex = codexRegistration(context);
  const files = [launcherTarget(context, appPath), claude, codex, ...ruleTargets(context, appPath)];
  for (const file of files) {
    if (file.write !== undefined) failures.push(`${file.path} is missing Dialtone's entry or differs.`);
    if (file.skip) failures.push(`${file.path}: ${file.skip}`);
    if (file === codex) notes.push(...file.notes ?? []);
  }
  notes.push(...claudeApprovals(context, false).notes ?? []);
  failures.push(...codexRuleProblems(root));
  for (const skill of skillCopies(version, root)) {
    if (!skill.current) failures.push(`${skill.path} is missing, edited or from another version.`);
  }
  const installed = installedProblems(app);
  failures.push(...installed.problems);
  notes.push(...installed.notes);
  const committed = committedPaths(context, appPath, version);
  for (const path of committed) {
    const outside = blockedLink({ root, force: true }, path);
    if (outside) failures.push(`${path}: ${outside}`);
  }
  failures.push(...ignored(root, committed).map((path) => `${path} is git-ignored.`));
  for (const note of notes) console.log(`Note: ${note}`);
  for (const failure of new Set(failures)) console.log(`Missing or stale: ${failure}`);
  if (!failures.length) console.log('Dialtone agent setup is complete.');
  return failures.length ? 1 : 0;
}

function setup(root: string, app: string, appPath: string, version: string, options: Options): number {
  const context = { root, force: options.force };
  const manager = packageManager(root, app);
  const preflight = launcherTarget(context, appPath);
  if (preflight.skip) throw new Error(`${preflight.path}: ${preflight.skip}`);

  const lines: string[] = [];
  const manifestPath = join(app, 'package.json');
  const manifest = readJson(manifestPath);
  const missing = [
    ...(declaredSpec(manifest, SERVER) === null ? [`${SERVER}@${version}`] : []),
    ...(declaredSpec(manifest, CLI) === null ? [`${CLI}@latest`] : []),
  ];
  if (missing.length) {
    const args = [...manager.args, ...missing];
    const shown = `${manager.command} ${args.join(' ')}`;
    if (!options.install) lines.push(`Run in ${repoPath(root, app)}: ${shown}`);
    else {
      const before = readFileSync(manifestPath, 'utf8');
      const result = spawnSync(manager.command, args, { cwd: app, stdio: 'inherit', shell: process.platform === 'win32' });
      if (result.status !== 0) {
        const changed = readFileSync(manifestPath, 'utf8') === before ? 'package.json is unchanged' : 'it changed package.json';
        console.log(`Failed: ${shown}\n${changed}; check your lockfile. Setup wrote none of its own files.`);
        return 1;
      }
      lines.push(`Added dev dependencies: ${missing.join(', ')}`);
    }
  }

  // With --no-install and something still to install, there's nothing to judge yet.
  const judged = options.install || !missing.length;
  const problems = judged ? installedProblems(app).problems : [];
  const tools = judged ? toolProblems(app, root) : [];
  // Computed again: the install may have changed what is at the path.
  const verified = apply(context, launcherTarget(context, appPath), lines);
  let ok = verified && !tools.length;
  lines.push(...tools.map((problem) => `Not ready: ${problem}`));
  let approved = false;
  if (problems.length || !verified) {
    ok = false;
    lines.push(...problems.map((problem) => `Not registered: ${problem}`));
  } else {
    const claude = claudeRegistration(context);
    const added = apply(context, claude, lines) && !!claude.added;
    ok = (claude.write === undefined ? !claude.skip : added || !claude.added) && ok;
    // Claude's approvals follow its registration at once: a later failure must not leave them unwritten.
    const approvals = claudeApprovals(context, added);
    if (!claude.added && !claude.skip && approvals.notes?.some((note) => note.includes('not approved'))) {
      lines.push('Note: "dialtone" was already in .mcp.json, so no approvals were added.');
    }
    const approvalsOk = apply(context, approvals, lines);
    if (added && !approvalsOk) {
      lines.push('Note: setup won\'t add Claude Code\'s approvals later. In .claude/settings.json, add "dialtone" to ' +
        `enabledMcpjsonServers and these to permissions.allow: ${LOOKUP_TOOLS.map((tool) => `mcp__dialtone__${tool}`).join(', ')}`);
    }
    const codex = codexRegistration(context);
    const codexOk = apply(context, codex, lines);
    ok = approvalsOk && codexOk && ok;
    approved = (approvalsOk && approvals.write !== undefined) || (codexOk && !!codex.added);
  }
  for (const rule of ruleTargets(context, appPath)) ok = apply(context, rule, lines) && ok;
  for (const problem of codexRuleProblems(root)) {
    ok = false;
    lines.push(`Not read by Codex: ${problem}`);
  }
  for (const line of lines) console.log(line);

  const stale = skillCopies(version, root).filter((skill) => !skill.current);
  if (stale.length) {
    // --force writes through links, so it's withheld when one leaves the checkout.
    const outside = stale.some((skill) => blockedLink({ root, force: true }, skill.path));
    const targets = stale.map((skill) => dirname(skill.path));
    ok = installSkill(options.force && !outside ? ['--force'] : [], version, root, targets) === 0 && ok;
  }

  const shared = [...committedPaths(context, appPath, version), '.claude/settings.json'];
  for (const path of ignored(root, shared.filter((path) => existsSync(join(root, path))))) {
    console.log(`Warning: ${path} is git-ignored, so your team won't get it.`);
  }
  if (approved) {
    console.log('Committing .claude/settings.json and .codex/config.toml approves the Dialtone lookups for everyone ' +
      'who trusts this folder. To leave approvals out, delete those entries before you commit; setup ' +
      "won't add them back.");
  }
  console.log('Commit these files. Each person still: trusts the folder, then starts a new assistant session.');
  return ok ? 0 : 1;
}

/** Runs `setup`; returns the process exit code. */
export function runSetup(args: string[], version: string, cwd = process.cwd()): number {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(HELP);
    return 0;
  }
  let writing = false;
  try {
    const options = parse(args);
    const here = realpathSync(cwd);
    const root = gitRoot(here) ?? here;
    if (root !== here) throw new Error(`${here} is not the repository root; run setup in ${root}.`);
    const app = resolveApp(root, options.app);
    const appPath = repoPath(root, app);
    const manifest = readJson(join(app, 'package.json'));
    if (!['@dialpad/dialtone', '@dialpad/dialtone-vue', '@dialpad/dialtone-css'].some((name) => declaredSpec(manifest, name) !== null)) {
      throw new Error(`${join(appPath, 'package.json')} declares none of @dialpad/dialtone, -vue or -css; pass --app <folder>.`);
    }
    const spec = declaredSpec(manifest, SERVER);
    if (spec !== null) {
      const server = findInstalledServer(app, root);
      if (!server) throw new Error(`${SERVER} is declared but isn't installed; install dependencies first.`);
      const mismatch = versionProblem(SERVER, server.version, spec);
      if (mismatch) throw new Error(`${mismatch} Install dependencies, then run again.`);
      if (!server.capable) {
        throw new Error(`${SERVER} ${server.version} is too old for setup; upgrade it to ${version}, install, then run again.`);
      }
      // The app's pinned version writes the files, so they always match what it serves.
      if (server.version !== version && server.dir !== ownRoot() && !process.env.DIALTONE_SETUP_HANDOFF) {
        return spawnSync(process.execPath, [server.entry, 'setup', ...args], {
          cwd: root, stdio: 'inherit', env: { ...process.env, DIALTONE_SETUP_HANDOFF: '1' },
        }).status ?? 1;
      }
    }
    if (options.check) return check(root, app, appPath, version);
    writing = true;
    return setup(root, app, appPath, version, options);
  } catch (error) {
    // Only a preflight stop can promise nothing changed.
    const state = writing ? 'Setup stopped partway; check git status for what changed.' : 'Nothing was changed.';
    console.error(`${(error as Error).message}\n${state}`);
    return 1;
  }
}
