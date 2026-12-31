import { join } from 'node:path';
import semver from 'semver';
import { resolveProjectData, type ProjectData } from '@dialpad/dialtone-query-core/node';
import { CLI, findInstalledServer, findPackage, gitRoot, hasContent, readJson, SERVER } from './paths.js';

const UMBRELLA = '@dialpad/dialtone';
const ICONS = '@dialpad/dialtone-icons';
type Domain = 'components' | 'utilityClasses' | 'tokens' | 'icons';
// What each declared package has to provide; the umbrella covers all four.
const REQUIRED: Record<string, Domain[]> = {
  [UMBRELLA]: ['components', 'utilityClasses', 'tokens', 'icons'],
  '@dialpad/dialtone-vue': ['components'],
  '@dialpad/dialtone-css': ['utilityClasses', 'tokens'],
  '@dialpad/dialtone-icons': ['icons'],
};
export const DEFAULT_WAIT_MS = 25000;

/** The packages that make an app a Dialtone app. */
export const APP_PACKAGES = [UMBRELLA, '@dialpad/dialtone-vue', '@dialpad/dialtone-css'];

/** The version spec of the first dependency field declaring `name`, as the data resolver reads it. */
export function declaredSpec(manifest: Record<string, unknown> | null, name: string): string | null {
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
    const spec = (manifest?.[field] as Record<string, unknown> | undefined)?.[name];
    if (typeof spec === 'string') return spec;
  }
  return null;
}

export const declaresDialtone = (manifest: Record<string, unknown> | null) =>
  APP_PACKAGES.some((name) => declaredSpec(manifest, name) !== null);

// Why an installed version doesn't fit what was asked for, or null. `catalog:`, `workspace:` and tags
// aren't ranges, so they can't be judged.
export function versionProblem(name: string, version: string | undefined, spec: unknown, by = 'package.json declares'): string | null {
  if (!version || typeof spec !== 'string' || !semver.validRange(spec) || semver.satisfies(version, spec)) return null;
  return `${name} ${version} is installed, but ${by} ${spec}.`;
}

/** Why a package's installed data isn't one whole copy of the declared version, or null. */
export function packageProblem(name: string, spec: string, domains: Record<string, { selection?: string, version?: string | null }>): string | null {
  // The umbrella's icons come from its own icons dependency, which has its own version.
  const own = REQUIRED[name].filter((domain) => (name !== UMBRELLA || domain !== 'icons') && domains[domain]?.selection === 'installed');
  const versions = [...new Set(own.map((domain) => domains[domain].version ?? ''))].sort();
  // An install that is still replacing files can leave two versions side by side.
  if (versions.length > 1) return `${name} data comes from more than one version (${versions.join(', ')}); finish the install.`;
  return versionProblem(name, versions[0], spec);
}

/** The installed umbrella's manifest, when the app declares the umbrella. */
export function installedUmbrella(app: string, root: string): { dependencies?: Record<string, string> } | null {
  if (declaredSpec(readJson(join(app, 'package.json')), UMBRELLA) === null) return null;
  const dir = findPackage(app, root, UMBRELLA);
  return dir ? readJson(join(dir, 'package.json')) : null;
}

/** The server version the installed umbrella depends on, when `version` is older than it. */
export function newerServerNeeded(app: string, root: string, version: string): string | null {
  const needed = installedUmbrella(app, root)?.dependencies?.[SERVER];
  return needed && semver.valid(needed) && semver.lt(version, needed) ? needed : null;
}

export interface Installation {
  /** The data that was judged. Serve this object: resolving again could pick something else. */
  context: ProjectData | null;
  problems: string[];
  notes: string[];
}

/**
 * The one place that decides whether the app's installed Dialtone is the one it declares.
 * No problems means `context` can be served. Setup, `--check` and the server all ask here.
 */
export function installedProblems(app: string): Installation {
  const root = gitRoot(app) ?? app;
  const manifest = readJson(join(app, 'package.json'));
  let declared = Object.keys(REQUIRED).filter((name) => declaredSpec(manifest, name) !== null);
  if (declared.includes(UMBRELLA)) declared = [UMBRELLA];
  if (!declared.length) {
    return { context: null, problems: [`${join(app, 'package.json')} declares no Dialtone package.`], notes: [] };
  }
  const context = resolveProjectData(app, root);
  const { domains } = context.provenance;
  const problems: string[] = [];
  const notes: string[] = [];
  const judge = (problem: string | null) => { if (problem) problems.push(problem); };
  judge(versionProblem(SERVER, findInstalledServer(app, root)?.version, declaredSpec(manifest, SERVER)));
  for (const name of declared) {
    const spec = declaredSpec(manifest, name)!;
    const missing = REQUIRED[name].filter((domain) => domains[domain].selection !== 'installed');
    if (missing.length) {
      problems.push(`${name} is declared, but its installed ${missing.join(', ')} data is missing or unreadable.`);
    }
    if (!semver.validRange(spec)) notes.push(`${name} is declared as "${spec}", so its installed version isn't checked.`);
    judge(packageProblem(name, spec, domains));
    if (name === UMBRELLA && !missing.includes('icons')) {
      judge(versionProblem(ICONS, domains.icons.version ?? undefined,
        installedUmbrella(app, root)?.dependencies?.[ICONS], `${UMBRELLA} depends on`));
    }
  }
  return { context, problems, notes };
}

/** Why the server or CLI the app needs isn't declared, installed and runnable. */
export function toolProblems(app: string, root: string, declaredOnly = false): string[] {
  const manifest = readJson(join(app, 'package.json'));
  return [SERVER, CLI].flatMap((name) => {
    const spec = declaredSpec(manifest, name);
    // `setup` adds an undeclared one itself.
    if (spec === null) return declaredOnly ? [] : [`${name} isn't declared in the app's package.json.`];
    // `latest` and other tags pin nothing; `catalog:` and `workspace:` have a colon and aren't judged.
    if (/^[a-z][\w.-]*$/i.test(spec) && !semver.validRange(spec)) {
      return [`${name} is declared as "${spec}", a tag rather than a version; declare the version.`];
    }
    const dir = findPackage(app, root, name);
    if (!dir) return [`${name} isn't installed.`];
    const installed = readJson(join(dir, 'package.json'));
    const bin = installed?.bin;
    const files = name === SERVER ? ['build/index.js', 'launcher/mcp-server.mjs']
      : Object.values(typeof bin === 'string' ? { bin } : (bin ?? {}) as Record<string, string>);
    const broken = files.filter((file) => !hasContent(join(dir, file)));
    if (!files.length || broken.length) {
      return [`${name} is installed but incomplete: ${broken.join(', ') || 'no executable'} is missing or empty.`];
    }
    // The server's version is judged with the data, in installedProblems.
    const version = name === CLI ? versionProblem(name, installed?.version as string, spec) : null;
    return version ? [version] : [];
  });
}

/** Waits for an install to finish; resolves with what was judged at the end. */
export async function waitForInstalled(app: string, until: number): Promise<Installation> {
  for (;;) {
    let installation: Installation;
    try {
      installation = installedProblems(app);
    } catch (error) {
      // A reinstall can remove a folder between finding it and reading it.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      installation = { context: null, problems: ['Dialtone is being reinstalled.'], notes: [] };
    }
    if (!installation.problems.length || Date.now() >= until) return installation;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
