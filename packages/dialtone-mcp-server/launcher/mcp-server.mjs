// Starts the Dialtone MCP server installed for this app. Written by `dialtone-mcp-server setup`.
// It never installs or downloads anything.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const APP = '.';

// The checkout this file was found in, not the one a link to it points into.
const root = realpathSync(dirname(dirname(globalThis.dialtoneLauncher ?? resolve(process.argv[1]))));
const within = (path) => {
  const rest = relative(root, path);
  return rest === '' || (!isAbsolute(rest) && rest !== '..' && !rest.startsWith(`..${sep}`));
};

// The app's real folder; null when it is missing, leads out of this checkout or is in another one.
function appFolder () {
  let folder;
  try { folder = realpathSync(join(root, APP)); } catch { return null; }
  for (let dir = folder; dir !== root; dir = dirname(dir)) {
    if (!within(dir) || existsSync(join(dir, '.git'))) return null;
  }
  return folder;
}
const app = appFolder();
if (!app) {
  console.error(`Dialtone's app folder "${APP}" is missing or isn't part of this checkout.`);
  process.exit(1);
}

const hasContent = (path) => statSync(path, { throwIfNoEntry: false })?.size > 0;

// The server's entry file, or null while the package is incomplete or being replaced.
function entryOf (candidate) {
  try {
    const real = realpathSync(candidate);
    const entry = join(real, 'build/index.js');
    return within(real) && existsSync(join(real, 'launcher/mcp-server.mjs')) &&
      hasContent(entry) &&
      readFileSync(join(real, 'package.json'), 'utf8').trim().endsWith('}')
      ? entry
      : null;
  } catch {
    return null; // A reinstall replaced it mid-read; the next look finds it.
  }
}

// The server from the app up to the checkout root, never above; null until a usable one is there.
function installed () {
  for (let dir = app; within(dir); dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules/@dialpad/dialtone-mcp-server');
    if (existsSync(join(candidate, 'package.json'))) return entryOf(candidate);
    if (dir === root) break;
  }
  return null;
}

// False while the server at `entry` isn't the version the app declares, as during an upgrade. Only an
// exact, ^ or ~ version is judged; `catalog:`, a tag or an unreadable app manifest counts as fitting.
function fits (entry) {
  const read = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  let spec, version;
  try {
    const manifest = read(join(app, 'package.json'));
    spec = ['dependencies', 'devDependencies', 'peerDependencies']
      .map((field) => manifest[field]?.['@dialpad/dialtone-mcp-server']).find((value) => typeof value === 'string');
  } catch { /* judged below as declaring nothing */ }
  const [, range, wanted] = /^=?([~^]?)(\d+\.\d+\.\d+(?:-[\w.-]+)?)$/.exec(spec) ?? [];
  if (!wanted) return true;
  // A failed read is a server being replaced: look again.
  try { version = read(join(entry, '../../package.json')).version.split('+')[0]; } catch { return false; }
  if (!range) return version === wanted;
  // A range with a prerelease on either side isn't judged.
  if (`${wanted}${version}`.includes('-')) return true;
  const line = (value) => (range === '~' ? /^\d+\.\d+/ : /^(?:0\.){0,2}\d+/).exec(value)?.[0];
  return line(version) === line(wanted) && version.localeCompare(wanted, 'en', { numeric: true }) >= 0;
}

const flag = process.argv[2];
if (flag !== undefined && flag !== '--check' && flag !== '--setup') {
  console.error(`Unknown option: ${flag}\nUsage: node .dialtone/mcp-server.mjs [--check | --setup]`);
  process.exit(1);
}
const command = flag === '--check' ? ['--check'] : flag === '--setup' ? ['--no-install'] : null;
const until = Number(process.env.DIALTONE_WAIT_UNTIL) || Date.now() + 25000;
let entry = installed();
// At the deadline whatever is installed starts, and the server says what doesn't match.
while (!command && !(entry && fits(entry)) && Date.now() < until) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  entry = installed();
}

if (!entry) {
  console.error(`Dialtone MCP server isn't installed for ${app}: install dependencies, then reconnect.`);
  process.exitCode = 1;
} else if (command) {
  const args = [entry, 'setup', ...command, ...(APP === '.' ? [] : ['--app', APP]), ...process.argv.slice(3)];
  process.exitCode = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' }).status ?? 1;
} else {
  delete process.env.DIALTONE_PROJECT_ROOT;
  delete process.env.DIALTONE_LOOKUP_ROOT;
  process.env.DIALTONE_WAIT_UNTIL = String(until);
  process.chdir(app);
  process.argv = [process.execPath, entry, '--installed', '--require-installed'];
  await import(pathToFileURL(entry).href);
}
