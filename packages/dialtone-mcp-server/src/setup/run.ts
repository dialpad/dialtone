import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import semver from 'semver';
import { installSkill, leftAlone, skillCopies } from '../install-skill.js';
import { declaredSpec, declaresDialtone, installedProblems, newerServerNeeded, toolProblems, versionProblem } from './installed.js';
import { CLI, findInstalledServer, gitRoot, hasCommand, ordinary, ownRoot, readJson, resolveApp, SERVER, shellArg, within } from './paths.js';
import {
  blockedLink, claudeApprovals, claudeRegistration, codexRegistration, codexRuleProblems, LAUNCHER, launcherTarget,
  LOOKUP_TOOLS, outsideLink, repoPath, ruleTargets, type Result,
} from './targets.js';

const LOCKFILES: Record<string, string> = {
  'package-lock.json': 'npm', 'npm-shrinkwrap.json': 'npm', 'pnpm-lock.yaml': 'pnpm', 'yarn.lock': 'yarn',
  'bun.lock': 'bun', 'bun.lockb': 'bun',
};

const HELP = `Usage: npx -y ${SERVER}@latest setup [--app <folder>] [--no-install] [--check]

Run at the repository root. Adds the Dialtone MCP server and CLI to the app, registers the server for
Claude Code (.mcp.json) and Codex (.codex/config.toml), adds the use-dialtone skill and Dialtone's rule,
and, on the first run, approves the lookup tools. Commit what it writes. An edited launcher or skill copy, or a different
"dialtone" server, is left alone: delete it and run setup again to replace it.

  --app <folder>  the app in a monorepo, such as apps/web
  --check         change nothing; exit 1 if any piece is missing or stale
  --no-install    print the install command instead of running it`;

interface Options { app?: string, check: boolean, install: boolean }

function parse(args: string[]): Options {
  const options: Options = { check: false, install: true };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--check') options.check = true;
    else if (args[i] === '--no-install') options.install = false;
    else if (args[i] === '--app' && args[i + 1]) options.app = args[i += 1];
    else throw new Error(`Unknown option: ${args[i]}\n\n${HELP}`);
  }
  return options;
}

interface Manager { command: string, args: string[] }

// packageManager, else the lockfile nearest the app. Throws for layouts setup doesn't support.
export function packageManager(root: string, app: string): Manager {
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
    if (!existsSync(rc) || !/^nodeLinker:\s*["']?node-modules/m.test(readFileSync(ordinary(rc), 'utf8'))) {
      throw new Error("Yarn Plug'n'Play isn't supported; set nodeLinker: node-modules.");
    }
    return { command: 'yarn', args: ['add', '-D', '-E'] };
  }
  throw new Error("Couldn't tell which package manager this app uses: add packageManager to package.json or commit a lockfile.");
}

// The folders among `dirs` this process isn't allowed to write in, as under Codex's sandbox. Only a real write
// answers that, so each gets a new file that is removed again, along with the folders made to hold it.
function closedFolders(root: string, dirs: string[]): string[] {
  return dirs.filter((dir) => {
    const made: string[] = [];
    let probe: string | undefined;
    try {
      let folder = root;
      // One level at a time, so a refusal partway still leaves a list of what to remove.
      for (const part of dir.split('/')) {
        folder = join(folder, part);
        if (existsSync(folder)) continue;
        mkdirSync(folder);
        made.unshift(folder);
      }
      // A random name, so a file left by an earlier run can't answer for the folder.
      const file = join(folder, `.dialtone-probe-${randomUUID()}`);
      writeFileSync(file, '', { flag: 'wx' });
      probe = file;
      return false;
    } catch (error) {
      // Anything else, such as a file where the folder goes, is reported by the step that meets it.
      return ['EACCES', 'EPERM', 'EROFS'].includes((error as NodeJS.ErrnoException).code!);
    } finally {
      if (probe) rmSync(probe);
      for (const folder of made) {
        try { rmdirSync(folder); } catch { break; } // Someone else has put something in it.
      }
    }
  });
}

// The folders a first run writes files in. The app's folder is the package manager's.
function pendingFolders(root: string, appPath: string, version: string): string[] {
  const claude = claudeRegistration(root);
  const files = [launcherTarget(root, appPath), claude, codexRegistration(root),
    claudeApprovals(root, !!claude.added), ...ruleTargets(root, appPath)];
  const copies = skillCopies(version, root)
    .filter((copy) => !copy.current && !blockedLink(root, copy.path) && !leftAlone(join(root, copy.path), version));
  return [...new Set([
    ...files.filter((file) => file.write !== undefined).map((file) => dirname(file.path)),
    // Replacing a copy removes it first, which writes in the folder above.
    ...copies.flatMap(({ path }) => (existsSync(join(root, path)) ? [dirname(path), path] : [path])),
  ])];
}

// Writes a temporary file beside the target and renames it over, so a failed write leaves the old one whole.
function replaceFile(path: string, content: string) {
  mkdirSync(dirname(path), { recursive: true });
  const mode = statSync(path, { throwIfNoEntry: false })?.mode;
  const temp = `${path}.${process.pid}.tmp`;
  try {
    writeFileSync(temp, content);
    if (mode !== undefined) chmodSync(temp, mode);
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

function apply(root: string, result: Result, lines: string[]): boolean {
  if (result.write !== undefined) {
    try {
      replaceFile(join(root, result.path), result.write);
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
const committedPaths = (root: string, appPath: string, version: string) => [
  LAUNCHER, '.mcp.json', '.codex/config.toml',
  ...ruleTargets(root, appPath).map((rule) => rule.path),
  ...skillCopies(version, root).flatMap((copy) => copy.files),
];

// The committed files the team would not get, because a link leads out of the checkout.
const unshared = (root: string, paths: string[]) => paths.flatMap((path) => {
  const why = outsideLink(root, path);
  return why ? [`${path}: ${why}`] : [];
});

// git refuses to look through a linked folder, so each folder on the way and the file a path leads to are
// checked too.
const ignored = (root: string, paths: string[]) => paths.filter((path) => {
  const prefixes = path.split('/').map((_, i, parts) => parts.slice(0, i + 1).join('/'));
  const real = existsSync(join(root, path)) ? [repoPath(root, realpathSync(join(root, path)))] : [];
  return [...prefixes, ...real].some((name) => spawnSync('git', ['check-ignore', '-q', name], { cwd: root }).status === 0);
});

function check(root: string, app: string, appPath: string, version: string): number {
  const failures = toolProblems(app, root);
  const notes: string[] = [];
  const server = findInstalledServer(app, root);
  const needed = server && newerServerNeeded(app, root, server.version);
  if (needed) {
    failures.push(`${SERVER} ${server.version} is older than the ${needed} your @dialpad/dialtone depends on.`);
  }
  const claude = claudeRegistration(root);
  const codex = codexRegistration(root);
  const files = [launcherTarget(root, appPath), claude, codex, ...ruleTargets(root, appPath)];
  for (const file of files) {
    if (file.write !== undefined) failures.push(`${file.path} is missing Dialtone's entry or differs.`);
    if (file.skip) failures.push(`${file.path}: ${file.skip}`);
    notes.push(...file.notes ?? []);
  }
  notes.push(...claudeApprovals(root, false).notes ?? []);
  failures.push(...codexRuleProblems(root));
  for (const skill of skillCopies(version, root)) {
    if (!skill.current) failures.push(`${skill.path} is missing, edited or from another version.`);
  }
  if (!hasCommand(app, root)) failures.push("The dialtone command isn't in node_modules/.bin; reinstall dependencies.");
  const installed = installedProblems(app);
  failures.push(...installed.problems);
  notes.push(...installed.notes);
  const committed = committedPaths(root, appPath, version);
  failures.push(...unshared(root, committed));
  failures.push(...ignored(root, committed).map((path) => `${path} is git-ignored.`));
  for (const note of notes) console.log(`Note: ${note}`);
  for (const failure of new Set(failures)) console.log(`Missing or stale: ${failure}`);
  if (!failures.length) console.log('Dialtone agent setup is complete.');
  else {
    const command = existsSync(join(root, LAUNCHER)) ? `node ${LAUNCHER} --setup`
      : `npx -y ${SERVER}@latest setup${appPath === '.' ? '' : ` --app ${shellArg(appPath)}`}`;
    console.log(`To fix: install dependencies, then run ${command}`);
  }
  return failures.length ? 1 : 0;
}

function setup(root: string, app: string, appPath: string, version: string, options: Options, manager: Manager): number {
  const lines: string[] = [];
  const manifestPath = join(app, 'package.json');
  const manifest = readJson(manifestPath);
  const missing = [
    ...(declaredSpec(manifest, SERVER) === null ? [`${SERVER}@${version}`] : []),
    // No `@latest`: Yarn 3 would save that word instead of the version it installed.
    ...(declaredSpec(manifest, CLI) === null ? [CLI] : []),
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

  // --no-install may run before anything is installed: a missing server means there is nothing to judge yet,
  // and a missing CLI leaves only the tools unjudged.
  const problems = options.install || declaredSpec(manifest, SERVER) !== null ? installedProblems(app).problems : [];
  const tools = options.install || !missing.length ? toolProblems(app, root) : [];
  // A launcher from an earlier run means approvals may have been removed on purpose.
  const repeat = existsSync(join(root, LAUNCHER));
  // Computed again: the install may have changed what is at the path.
  // A first run that can't register writes no launcher, so the next one is still first and approves.
  const verified = !(problems.length && !repeat) && apply(root, launcherTarget(root, appPath), lines);
  let ok = verified && !tools.length;
  lines.push(...tools.map((problem) => `Not ready: ${problem}`));
  // The files this run wrote approvals into.
  const approved: string[] = [];
  if (problems.length || !verified) {
    ok = false;
    lines.push(...problems.map((problem) => `Not registered: ${problem}`));
  } else {
    const claude = claudeRegistration(root);
    const claudeOk = apply(root, claude, lines);
    const added = claudeOk && !!claude.added && !repeat;
    ok = claudeOk && ok;
    // Claude's approvals follow its registration at once: a later failure must not leave them unwritten.
    const approvals = claudeApprovals(root, added);
    if (!claude.added && !claude.skip && approvals.notes?.some((note) => note.includes('not approved'))) {
      lines.push('Note: "dialtone" was already in .mcp.json, so no approvals were added.');
    }
    const approvalsOk = apply(root, approvals, lines);
    if (added && !approvalsOk) {
      lines.push('Note: setup won\'t add Claude Code\'s approvals later. In .claude/settings.json, add "dialtone" to ' +
        `enabledMcpjsonServers and these to permissions.allow: ${LOOKUP_TOOLS.map((tool) => `mcp__dialtone__${tool}`).join(', ')}`);
    }
    const codex = codexRegistration(root, !repeat);
    const codexOk = apply(root, codex, lines);
    ok = approvalsOk && codexOk && ok;
    if (approvalsOk && approvals.write !== undefined) approved.push(approvals.path);
    if (codexOk && codex.added && !repeat) approved.push(codex.path);
    if (repeat && ((claudeOk && claude.added) || (codexOk && codex.added))) {
      lines.push(`Note: ${LAUNCHER} launcher was already there, so setup added no approvals. To add them by hand, see ` +
        'https://dialtone.dialpad.com/guides/agent-setup/#approvals');
    }
  }
  for (const rule of ruleTargets(root, appPath)) ok = apply(root, rule, lines) && ok;
  for (const problem of codexRuleProblems(root)) {
    ok = false;
    lines.push(`Not read by Codex: ${problem}`);
  }
  const committed = committedPaths(root, appPath, version);
  const outside = unshared(root, committed);
  ok = ok && !outside.length;
  lines.push(...outside.map((problem) => `Not shared: ${problem}`));
  for (const line of lines) console.log(line);

  // One at a time: with the two folders linked, writing the first also makes the second current.
  // A linked folder goes last: writing the folder it points to already fills it.
  const copies = skillCopies(version, root)
    .sort((a, b) => Number(!!blockedLink(root, a.path)) - Number(!!blockedLink(root, b.path)));
  for (const { path } of copies) {
    if (skillCopies(version, root).find((copy) => copy.path === path)!.current) continue;
    ok = installSkill([], version, root, [dirname(path)], true) === 0 && ok;
  }

  const shared = [...committed, '.claude/settings.json'];
  for (const path of ignored(root, shared.filter((path) => existsSync(join(root, path))))) {
    console.log(`Warning: ${path} is git-ignored, so your team won't get it.`);
  }
  if (approved.length) {
    console.log(`Committing ${approved.join(' and ')} approves the Dialtone lookups for everyone ` +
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
    if (!declaresDialtone(manifest)) {
      throw new Error(`${join(appPath, 'package.json')} declares none of @dialpad/dialtone, -vue or -css; pass --app <folder>.`);
    }
    const spec = declaredSpec(manifest, SERVER);
    if (spec !== null) {
      const server = findInstalledServer(app, root);
      if (!server) throw new Error(`${SERVER} is declared but isn't installed, or its install is incomplete; install dependencies first.`);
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
    const manager = packageManager(root, app);
    const preflight = launcherTarget(root, appPath);
    if (preflight.skip) throw new Error(`${preflight.path}: ${preflight.skip}`);
    // Only a first run stops halfway for good: its rerun finds the launcher and adds no approvals.
    const closed = existsSync(join(root, LAUNCHER)) ? [] : closedFolders(root, pendingFolders(root, appPath, version));
    if (closed.length) {
      throw new Error(`Can't write ${closed.join(', ')}. Run the same command outside the sandbox or with approval.`);
    }
    writing = true;
    return setup(root, app, appPath, version, options, manager);
  } catch (error) {
    // Only a preflight stop can promise nothing changed.
    const state = writing ? 'Setup stopped partway; check git status for what changed.' : 'Nothing was changed.';
    console.error(`${(error as Error).message}\n${state}`);
    return 1;
  }
}
