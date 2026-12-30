// What the server says at the start of its instructions when a repository's setup is missing or old.
// It would rather say nothing than be wrong: the first doubt, or any error, is silence.
import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import semver from 'semver';
import { filesUnder, SKILL_FOLDERS, stampedCopy } from '../install-skill.js';
import {
  APP_PACKAGES, declaredSpec, declaresDialtone, installedProblems, newerServerNeeded, toolProblems, versionProblem,
} from './installed.js';
import { findInstalledServer, findPackage, gitRoot, ownRoot, readJson, resolveApp, SERVER, type InstalledServer } from './paths.js';
import { packageManager } from './run.js';
import {
  blockedLink, claudeApprovals, claudeRegistration, codexRegistration, codexRuleProblems, LAUNCHER, LAUNCHER_APP,
  launcherTarget, repoPath, ruleTargets,
} from './targets.js';

// Codex shows the model the first 250 characters of server instructions, so none may be longer.
const NOTICES = {
  missing: 'Required in your final reply: say Dialtone setup is missing here and ask whether to run `npx -y @dialpad/dialtone-mcp-server@latest setup` at the repo root (adds packages, files, team lookup approvals). Never run it unasked or ask again after a no.',
  missingApp: 'Required in your final reply: say Dialtone setup is missing; ask to run `npx -y @dialpad/dialtone-mcp-server@latest setup --app <app folder>` at the repo root (adds packages, files, team approvals). Never run it unasked or ask again after a no.',
  stale: 'Required in your final reply: say Dialtone setup is out of date and ask whether to run `node .dialtone/mcp-server.mjs --setup` at the repo root (updates files, restores removed ones; team approvals). Never run it unasked or ask again after a no.',
  behind: 'Required in your final reply: ask to update @dialpad/dialtone-mcp-server and @dialpad/dialtone-cli (old server), then run `node .dialtone/mcp-server.mjs --setup` at repo root (approvals cover the team). Never run it unasked or ask again after a no.',
};

// What the check reads in the folders from the session up to the root, and in the app.
const READ = ['package.json', '.mcp.json', '.codex/config.toml', '.claude/settings.json', 'CLAUDE.md',
  '.claude/CLAUDE.md', 'AGENTS.md', 'AGENTS.override.md', '.yarnrc.yml', LAUNCHER];
const LIMIT = 1024 * 1024;

// Throws on a named pipe, which would hold up the start, and on a file too big to read at one.
function ordinary(paths: string[]) {
  for (const path of paths) {
    const stat = statSync(path, { throwIfNoEntry: false });
    if (stat && !(stat.isFile() && stat.size <= LIMIT)) throw new Error(`not an ordinary file: ${path}`);
  }
}

const readIn = (folders: string[]) => folders.flatMap((folder) => READ.map((file) => join(folder, file)));

const isDialtoneApp = (dir: string) => declaresDialtone(readJson(join(dir, 'package.json')));

// The packages `setup` would stop on: declared, but not installed or not usable.
function ready(app: string, root: string, server: InstalledServer | null): boolean {
  const manifest = readJson(join(app, 'package.json'));
  if (APP_PACKAGES.some((name) => declaredSpec(manifest, name) !== null && !findPackage(app, root, name))) return false;
  const spec = declaredSpec(manifest, SERVER);
  return spec === null || (!!server?.capable && !versionProblem(SERVER, server.version, spec));
}

// Someone set part of it up by hand, the team said no, or `setup` would leave part of it out.
function wiredByHand(folders: string[], root: string, appPath: string): boolean {
  const theirs = folders.some((dir) => SKILL_FOLDERS.some((path) => lstatSync(join(dir, path), { throwIfNoEntry: false })) ||
    // `added` means no dialtone entry is there and `setup` would write one.
    !claudeRegistration(dir).added || !codexRegistration(dir).added);
  // When asked to write, approvals carry notes only for a disabled server or a deny rule.
  const approvals = claudeApprovals(root, true);
  return theirs || !!approvals.skip || !!approvals.notes?.length || ruleTargets(root, appPath).some((rule) => rule.skip);
}

// Whether `setup` would end without stopping on anything. It reads the data files, so only its offer asks.
function wouldFinish(app: string, root: string, appPath: string, server: InstalledServer | null): boolean {
  const declared = declaredSpec(readJson(join(app, 'package.json')), SERVER) !== null;
  const rule = ruleTargets(root, appPath).find((target) => target.path === 'AGENTS.md')?.write;
  return !installedProblems(app).problems.length && !toolProblems(app, root, true).length &&
    !(declared && server && newerServerNeeded(app, root, server.version)) && !codexRuleProblems(root, rule).length;
}

// The app the launcher starts, when it isn't a different one from the session's.
function launchedApp(root: string, near: string | undefined): string | null {
  const served = readFileSync(join(root, LAUNCHER), 'utf8').replace(/\r\n/g, '\n').match(LAUNCHER_APP);
  const app = served && resolveApp(root, JSON.parse(served[1]));
  return !app || (near && near !== app) ? null : app;
}

// For a repository `setup` has run in: is what it wrote older than what is installed?
function refresh(app: string, root: string, server: InstalledServer): string | null {
  // First, because refreshing the files wouldn't fix it. Any server can say it.
  if (newerServerNeeded(app, root, server.version)) return NOTICES.behind;
  // A newer server from outside the app would call a correct repository old.
  if (server.dir !== ownRoot()) return null;
  const copies = SKILL_FOLDERS.map((path) => join(root, path))
    .filter((folder) => lstatSync(folder, { throwIfNoEntry: false })?.isDirectory())
    .flatMap((folder) => {
      ordinary([join(folder, 'SKILL.md'), ...filesUnder(folder).map((file) => join(folder, file))]);
      return stampedCopy(folder) ?? [];
    });
  // Never offer to replace what a newer server wrote.
  if (copies.some((copy) => semver.gt(copy.version, server.version))) return null;
  return copies.some((copy) => !copy.edited && semver.lt(copy.version, server.version)) ? NOTICES.stale : null;
}

export function setupNotice(): string | null {
  const { DIALTONE_PROJECT_ROOT, DIALTONE_LOOKUP_ROOT } = process.env;
  // A pinned server can't know the session is in that repository.
  if (DIALTONE_PROJECT_ROOT !== undefined || DIALTONE_LOOKUP_ROOT !== undefined) return null;
  const here = realpathSync(process.cwd());
  const root = gitRoot(here);
  if (!root) return null;
  const chain = [here];
  while (chain.at(-1) !== root) chain.push(dirname(chain.at(-1)!));
  ordinary(readIn(chain));
  if (readJson(join(root, 'package.json'))?.name === '@dialpad/dialtone') return null;
  const near = chain.find(isDialtoneApp);
  const launched = existsSync(join(root, LAUNCHER));
  const app = launched ? launchedApp(root, near) : near;
  if (!app) return null;
  ordinary(readIn([app]));
  if (!isDialtoneApp(app)) return null;
  const appPath = repoPath(root, app);
  // Throws where `setup` would refuse the package manager.
  packageManager(root, app);
  const server = findInstalledServer(app, root);
  // An edited or linked launcher is skipped here: a person owns it.
  if (!ready(app, root, server) || SKILL_FOLDERS.some((path) => blockedLink(root, path)) || launcherTarget(root, appPath).skip) {
    return null;
  }
  if (launched) return server && refresh(app, root, server);
  if (wiredByHand([...new Set([...chain, app])], root, appPath) || !wouldFinish(app, root, appPath, server)) return null;
  return appPath === '.' ? NOTICES.missing : NOTICES.missingApp;
}
