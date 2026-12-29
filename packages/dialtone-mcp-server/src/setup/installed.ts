import { join } from 'node:path';
import semver from 'semver';
import { resolveProjectData } from '@dialpad/dialtone-query-core/node';
import { gitRoot, readJson } from './paths.js';

const UMBRELLA = '@dialpad/dialtone';
type Domain = 'components' | 'utilityClasses' | 'tokens' | 'icons';
// What each declared package has to provide; the umbrella covers all four.
const REQUIRED: Record<string, Domain[]> = {
  [UMBRELLA]: ['components', 'utilityClasses', 'tokens', 'icons'],
  '@dialpad/dialtone-vue': ['components'],
  '@dialpad/dialtone-css': ['utilityClasses', 'tokens'],
  '@dialpad/dialtone-icons': ['icons'],
};
export const DEFAULT_WAIT_MS = 25000;

/** The version spec of the first dependency field declaring `name`, as the data resolver reads it. */
export function declaredSpec(manifest: Record<string, unknown> | null, name: string): string | null {
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
    const spec = (manifest?.[field] as Record<string, unknown> | undefined)?.[name];
    if (typeof spec === 'string') return spec;
  }
  return null;
}

/** Why the app's installed Dialtone can't be served yet. No problems means it can. */
export function installedProblems(app: string): { problems: string[], notes: string[] } {
  const manifest = readJson(join(app, 'package.json'));
  let declared = Object.keys(REQUIRED).filter((name) => declaredSpec(manifest, name) !== null);
  if (declared.includes(UMBRELLA)) declared = [UMBRELLA];
  const problems: string[] = [];
  const notes: string[] = [];
  if (!declared.length) problems.push(`${join(app, 'package.json')} declares no Dialtone package.`);
  else {
    const { domains } = resolveProjectData(app, gitRoot(app) ?? app).provenance;
    for (const name of declared) {
      const spec = declaredSpec(manifest, name)!;
      const missing = REQUIRED[name].filter((domain) => domains[domain].selection !== 'installed');
      if (missing.length) {
        problems.push(`${name} is declared, but its installed ${missing.join(', ')} data is missing or unreadable.`);
      }
      // The umbrella's icons come from its own icons dependency, which has its own version.
      const first = REQUIRED[name].find((domain) => !missing.includes(domain));
      const version = first && domains[first].version;
      if (!semver.validRange(spec)) notes.push(`${name} is declared as "${spec}", so its installed version isn't checked.`);
      else if (version && !semver.satisfies(version, spec, { includePrerelease: true })) {
        problems.push(`${name} ${version} is installed, but package.json declares ${spec}.`);
      }
    }
  }
  return { problems, notes };
}

/** Waits for an install to finish; resolves with what's still wrong at `until`. */
export async function waitForInstalled(app: string, until: number): Promise<string[]> {
  for (;;) {
    const { problems } = installedProblems(app);
    if (!problems.length || Date.now() >= until) return problems;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
