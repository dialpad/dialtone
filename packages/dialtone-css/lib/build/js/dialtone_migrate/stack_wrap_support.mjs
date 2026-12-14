import fs from 'node:fs';
import path from 'node:path';

// DtStack's `wrap` prop first shipped in these releases.
const WRAP_SINCE = {
  '@dialpad/dialtone': [10, 6, 0],
  '@dialpad/dialtone-vue': [4, 4, 0],
};
const PACKAGES = Object.keys(WRAP_SINCE);

function readManifest (file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function hasWrap (version, since) {
  const match = /^(\d+)\.(\d+)\.(\d+)(-)?/.exec(version ?? '');
  if (!match) return false;
  for (let index = 0; index < 3; index++) {
    const difference = Number(match[index + 1]) - since[index];
    if (difference) return difference > 0;
  }
  // A prerelease of the first release with the prop predates it.
  return !match[4];
}

// Finds the installed version of each package that ships DtStack, nearest first, the
// way Node resolves a bare import from `dir`. A declared range in a project's own
// package.json is not an install, so it never counts. A DtStack package's own
// manifest counts, for runs inside its source.
function installedVersions (dir) {
  const found = {};
  for (let current = dir; ; current = path.dirname(current)) {
    const own = readManifest(path.join(current, 'package.json'));
    for (const name of PACKAGES) {
      if (found[name]) continue;
      const manifest = own?.name === name ? own : readManifest(path.join(current, 'node_modules', name, 'package.json'));
      if (manifest?.version) found[name] = manifest.version;
    }
    if (path.dirname(current) === current) return found;
  }
}

const cache = new Map();

/**
 * Whether DtStack, as installed for files in `dir`, has the `wrap` prop. Every
 * installed DtStack package must have it, since a file may import from either.
 * @returns {{ supported: boolean, reason?: string }}
 */
export function stackWrapSupport (dir) {
  const resolved = path.resolve(dir);
  if (cache.has(resolved)) return cache.get(resolved);
  const versions = Object.entries(installedVersions(resolved));
  const old = versions.find(([name, version]) => !hasWrap(version, WRAP_SINCE[name]));
  let result = { supported: true };
  if (!versions.length) {
    result = { supported: false, reason: `no installed ${PACKAGES.join(' or ')} found from ${resolved}` };
  } else if (old) {
    const [name, version] = old;
    result = { supported: false, reason: `${name} ${version} has no DtStack wrap prop (added in ${WRAP_SINCE[name].join('.')})` };
  }
  cache.set(resolved, result);
  return result;
}
