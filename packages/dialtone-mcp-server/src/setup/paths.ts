import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ordinary } from '../install-skill.js';

export { ordinary };

export const SERVER = '@dialpad/dialtone-mcp-server';
export const CLI = '@dialpad/dialtone-cli';

/** This package's folder, from build/index.js or from src/setup/. */
export const ownRoot = () => realpathSync(fileURLToPath(new URL(import.meta.url.endsWith('.ts') ? '../..' : '..', import.meta.url)));

export function readJson(path: string): Record<string, unknown> | null {
  ordinary(path);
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

/** A package's folder in the nearest node_modules, from the app up to the checkout root and never above. */
export function findPackage(app: string, root: string, name: string): string | null {
  for (let dir = app; within(root, dir); dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) return candidate;
    if (dir === root) break;
  }
  return null;
}

/** True when the `dialtone` command is linked into a node_modules/.bin the app can see. */
export function hasCommand(app: string, root: string): boolean {
  for (let dir = app; within(root, dir); dir = dirname(dir)) {
    if (['dialtone', 'dialtone.cmd'].some((name) => existsSync(join(dir, 'node_modules/.bin', name)))) return true;
    if (dir === root) break;
  }
  return false;
}

/** True when `path` is a file with something in it: a half-written install leaves neither. */
export const hasContent = (path: string): boolean => {
  const stat = statSync(path, { throwIfNoEntry: false });
  return !!stat?.isFile() && stat.size > 0;
};

/** `value` as one argument of a command printed for someone to paste into a shell. */
export function shellArg(value: string): string {
  if (/^[\w./@-]+$/.test(value)) return value;
  // Windows shells read double quotes, so a space alone gets those; nothing expands inside single ones.
  return /^[\w ./@-]+$/.test(value) ? `"${value}"` : `'${value.replaceAll("'", "'\\''")}'`;
}

/** The app's installed server. The same walk launcher/mcp-server.mjs makes, which has to stand alone. */
export function findInstalledServer(app: string, root: string): InstalledServer | null {
  const candidate = findPackage(app, root, SERVER);
  if (!candidate) return null;
  const real = realpathSync(candidate);
  const version = readJson(join(real, 'package.json'))?.version;
  const entry = join(real, 'build/index.js');
  if (!within(root, real) || typeof version !== 'string' || !hasContent(entry)) return null;
  return { dir: real, version, entry, capable: existsSync(join(real, 'launcher/mcp-server.mjs')) };
}
