// Starts the Dialtone MCP server installed for this app. Written by `dialtone-mcp-server setup`.
// It never installs or downloads anything.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = '.';

const root = dirname(dirname(realpathSync(fileURLToPath(import.meta.url))));
const app = join(root, APP);
const within = (path) => {
  const rest = relative(root, path);
  return rest === '' || (!isAbsolute(rest) && rest !== '..' && !rest.startsWith(`..${sep}`));
};

// The server from the app up to the checkout root, never above; null until a usable one is there.
function installed () {
  for (let dir = app; within(dir); dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules/@dialpad/dialtone-mcp-server');
    if (existsSync(join(candidate, 'package.json'))) {
      const real = realpathSync(candidate);
      const entry = join(real, 'build/index.js');
      return within(real) && existsSync(join(real, 'launcher/mcp-server.mjs')) && existsSync(entry) &&
        readFileSync(join(real, 'package.json'), 'utf8').trim().endsWith('}')
        ? entry
        : null;
    }
    if (dir === root) break;
  }
  return null;
}

const command = process.argv[2] === '--check' ? ['--check'] : process.argv[2] === '--setup' ? [] : null;
const until = Number(process.env.DIALTONE_WAIT_UNTIL) || Date.now() + 25000;
let entry = installed();
while (!entry && !command && Date.now() < until) {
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
