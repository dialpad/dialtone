// Dialtone's token CSS for the Claude Design themes (light = base + dp light, dark = base + dp dark): the published
// @dialpad/dialtone's dist/tokens/css files, with their cascade layers removed by dialtone-tokens' own postcss plugin.
// The token source (packages/dialtone-tokens: metadata, deprecations, and the token check's sample) is read from git at
// the source commit into <workRoot>/<sha>/. Nothing is rebuilt.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import postcss from 'postcss';

// The four published token files that make up the two Claude Design themes. The contrast themes are left out: this
// system ships no high contrast themes.
export const TOKEN_FILES = ['base-light', 'base-dark', 'dp-light', 'dp-dark'];

const git = (repo, args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

export function resolveSource (repo, ref) {
  const sha = git(repo, ['rev-parse', '--verify', `${ref}^{commit}`]);
  const commitDate = git(repo, ['show', '-s', '--format=%cI', sha]);
  const subject = git(repo, ['show', '-s', '--format=%s', sha]);
  const rootPkg = JSON.parse(git(repo, ['show', `${sha}:package.json`]));
  const tokensPkg = JSON.parse(git(repo, ['show', `${sha}:packages/dialtone-tokens/package.json`]));
  const iconsPkg = JSON.parse(git(repo, ['show', `${sha}:packages/dialtone-icons/package.json`]));
  return {
    sha, shortSha: sha.slice(0, 9), commitDate, subject,
    dialtoneVersion: rootPkg.version, tokensVersion: tokensPkg.version, iconsVersion: iconsPkg.version,
  };
}

function extract (repo, sha, workRoot) {
  const dir = path.join(workRoot, sha);
  const marker = path.join(dir, '.extracted');
  if (fs.existsSync(marker)) return dir;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const tar = path.join(workRoot, `${sha}.tar`);
  git(repo, ['archive', '--format=tar', '-o', tar, sha, 'packages/dialtone-tokens']);
  execFileSync('tar', ['-xf', tar, '-C', dir]);
  fs.rmSync(tar);
  fs.writeFileSync(marker, sha);
  return dir;
}

// tokensCss(file) is the published CSS for one of TOKEN_FILES.
export async function buildTokens ({ repo, source, workRoot, tokensCss }) {
  const pkgDir = path.join(extract(repo, source.sha, workRoot), 'packages/dialtone-tokens');
  const layerRemover = createRequire(path.join(pkgDir, 'build.js'))('./postcss/layer-remover.cjs');
  const css = {};
  for (const name of TOKEN_FILES) {
    const file = tokensCss(name);
    css[name] = (await postcss([layerRemover]).process(fs.readFileSync(file, 'utf8'), { from: file })).css;
  }
  return { pkgDir, css };
}
