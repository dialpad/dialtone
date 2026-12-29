import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

export const SERVER = '@dialpad/dialtone-mcp-server';

export function readJson(path: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

/** True when `path` is `root` or under it; both must already be real paths. */
export function within(root: string, path: string): boolean {
  const rest = relative(root, path);
  return rest === '' || (!isAbsolute(rest) && rest !== '..' && !rest.startsWith(`..${sep}`));
}

/** The nearest folder from `from` upward holding `.git`, or null. */
export function gitRoot(from: string): string | null {
  for (let dir = from; ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) return dir;
    if (dir === dirname(dir)) return null;
  }
}

/** The real app folder for `--app`, which must stay in the checkout and cross no other one. */
export function resolveApp(root: string, app: string | undefined): string {
  if (app === undefined) return root;
  const fail = (why: string) => new Error(`--app ${app} ${why}`);
  let folder: string;
  try {
    folder = realpathSync(resolve(root, app));
  } catch {
    throw fail('does not exist.');
  }
  if (!statSync(folder).isDirectory()) throw fail('is not a folder.');
  if (!within(root, folder)) throw fail('is outside this repository.');
  for (let dir = folder; dir !== root; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) throw fail('is in another repository (it crosses a .git).');
  }
  return folder;
}

export interface InstalledServer {
  dir: string;
  version: string;
  entry: string;
  /** Ships the launcher, so it has `setup` and `--require-installed`. */
  capable: boolean;
}

/**
 * The app's installed server, from the app up to the checkout root and never above. The same walk
 * launcher/mcp-server.mjs makes, which has to stand alone.
 */
export function findInstalledServer(app: string, root: string): InstalledServer | null {
  for (let dir = app; within(root, dir); dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', SERVER);
    if (existsSync(join(candidate, 'package.json'))) {
      const real = realpathSync(candidate);
      const version = readJson(join(real, 'package.json'))?.version;
      if (!within(root, real) || typeof version !== 'string') return null;
      const entry = join(real, 'build/index.js');
      return { dir: real, version, entry, capable: existsSync(join(real, 'launcher/mcp-server.mjs')) };
    }
    if (dir === root) break;
  }
  return null;
}
