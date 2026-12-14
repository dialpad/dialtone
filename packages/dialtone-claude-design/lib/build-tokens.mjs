// Builds Dialtone's token outputs for the Claude Design themes (light and dark) from a git ref,
// using the repo's own Style Dictionary config and postcss plugin (no checkout).
//
// Steps: git archive packages/dialtone-tokens + common/utils at the ref into .work/<sha>/,
// keep only the four token themes we need in $themes.json, run build-sd-transforms.js `run()`,
// then the same postcss passes build.js runs (dialtone-tokens composer, then the layer remover).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import postcss from 'postcss';

// The four Style Dictionary themes that make up the two Claude Design themes (light = base + dp light, dark = base + dp
// dark). The contrast themes are left out: this system ships no high contrast themes.
export const SD_THEMES = [
  { group: 'base', name: 'light' },
  { group: 'base', name: 'dark' },
  { group: 'dp', name: 'light' },
  { group: 'dp', name: 'dark' },
];

const git = (repo, args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

export function resolveSource (repo, ref) {
  const sha = git(repo, ['rev-parse', '--verify', `${ref}^{commit}`]);
  const commitDate = git(repo, ['show', '-s', '--format=%cI', sha]);
  const subject = git(repo, ['show', '-s', '--format=%s', sha]);
  const rootPkg = JSON.parse(git(repo, ['show', `${sha}:package.json`]));
  const tokensPkg = JSON.parse(git(repo, ['show', `${sha}:packages/dialtone-tokens/package.json`]));
  return {
    sha,
    shortSha: sha.slice(0, 9),
    commitDate,
    subject,
    dialtoneVersion: rootPkg.version,
    tokensVersion: tokensPkg.version,
  };
}

function extract (repo, sha, workRoot) {
  const dir = path.join(workRoot, sha);
  const marker = path.join(dir, '.extracted');
  if (fs.existsSync(marker)) return dir;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const tar = path.join(workRoot, `${sha}.tar`);
  git(repo, ['archive', '--format=tar', '-o', tar, sha, 'packages/dialtone-tokens', 'common/utils']);
  execFileSync('tar', ['-xf', tar, '-C', dir]);
  fs.rmSync(tar);
  fs.writeFileSync(marker, sha);
  return dir;
}

// Workaround until dialtone #1783 (DLT-3958) merges. avatar.anchor.hue must be a number: avatar.less computes
// oklch(… calc(var(--dt-avatar-anchor-hue) + var(--avatar-hue-offset))). Its dt/avatar/anchorHue transform makes one,
// but the non-layered build's outputReferences policy emits var(--dt-shell-base-color-accent) instead, a color, so the
// calc() is invalid and initials avatars draw no background. The layered build's policy already returns false for this
// token, and #1783 moves that policy into a shared defaultOutputReferences used by both builds. Until the source has
// it, the same rule is added to the extracted copy's policy (never to the repo). Returns what it did.
const ANCHOR_HUE_RULE = 'if (token.path?.join(\'.\') === \'avatar.anchor.hue\') return false; // added by the Claude Design generator until dialtone #1783';
function patchAnchorHue (pkgDir) {
  const file = path.join(pkgDir, 'build-sd-transforms.js');
  const src = fs.readFileSync(file, 'utf8');
  if (/defaultOutputReferences/.test(src)) return 'not needed: the source shares defaultOutputReferences (dialtone #1783)';
  if (src.includes(ANCHOR_HUE_RULE)) return 'applied';
  const anchor = 'outputReferences: (token) => {';
  if (src.split(anchor).length !== 2) throw new Error('build-sd-transforms.js: expected one outputReferences (token) => { policy to add the avatar.anchor.hue rule to; recheck dialtone #1783');
  fs.writeFileSync(file, src.replace(anchor, `${anchor}\n              ${ANCHOR_HUE_RULE}`));
  return 'applied';
}

export async function buildTokens ({ repo, ref, workRoot }) {
  const source = resolveSource(repo, ref);
  const root = extract(repo, source.sha, workRoot);
  const pkgDir = path.join(root, 'packages/dialtone-tokens');
  const anchorHue = patchAnchorHue(pkgDir);

  // Keep only the themes we need: building all 120 is slow and writes Android/iOS output.
  const themesPath = path.join(pkgDir, 'tokens/$themes.json');
  const fullThemesPath = path.join(pkgDir, 'tokens/$themes.full.json');
  if (!fs.existsSync(fullThemesPath)) fs.copyFileSync(themesPath, fullThemesPath);
  const allThemes = JSON.parse(fs.readFileSync(fullThemesPath, 'utf8'));
  const wanted = allThemes.filter(t => SD_THEMES.some(w => w.group === t.group && w.name === t.name));
  if (wanted.length !== SD_THEMES.length) {
    throw new Error(`Expected ${SD_THEMES.length} themes in $themes.json, found ${wanted.length}: ${wanted.map(t => `${t.group}-${t.name}`).join(', ')}`);
  }
  fs.writeFileSync(themesPath, JSON.stringify(wanted, null, 2));

  const cwd = process.cwd();
  const log = console.log;
  process.chdir(pkgDir);
  try {
    console.log = () => {}; // Style Dictionary is verbose; errors still throw.
    const { run } = await import(pathToFileURL(path.join(pkgDir, 'build-sd-transforms.js')).href);
    await run();
  } finally {
    console.log = log;
    process.chdir(cwd);
  }

  const require = createRequire(path.join(pkgDir, 'build.js'));
  const composer = require('./postcss/dialtone-tokens.cjs');
  const layerRemover = require('./postcss/layer-remover.cjs');

  const css = {};
  const flat = {};
  for (const t of SD_THEMES) {
    const name = `${t.group}-${t.name}`;
    const cssFile = path.join(pkgDir, 'dist/css', `tokens-${name}.css`);
    const composed = await postcss([composer]).process(fs.readFileSync(cssFile, 'utf8'), { from: cssFile, to: cssFile });
    const unlayered = await postcss([layerRemover]).process(composed.css, { from: cssFile, to: cssFile });
    css[name] = unlayered.css;
    flat[name] = JSON.parse(fs.readFileSync(path.join(pkgDir, 'dist', `tokens-${name}.json`), 'utf8'));
  }

  return { source, pkgDir, css, flat, anchorHue };
}
