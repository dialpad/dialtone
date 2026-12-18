import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
export const storybookRoot = path.join(repoRoot, 'packages/dialtone-vue/storybook-static');
export const stampName = 'visual-build.json';

export function sourceFingerprint(root = repoRoot) {
  const files = execFileSync(
    'git',
    [
      'ls-files',
      '--cached',
      '--others',
      '--exclude-standard',
      '-z',
      '--',
      'packages/dialtone-vue',
      'packages/dialtone-css',
      'packages/dialtone-icons',
      'packages/dialtone-tokens',
      'packages/dialtone-emojis',
      'package.json',
      'pnpm-lock.yaml',
      'pnpm-workspace.yaml',
      '.nvmrc',
    ],
    { cwd: root, encoding: 'utf8' },
  )
    .split('\0')
    .filter(Boolean)
    .sort();
  const hash = createHash('sha256');
  for (const file of files) {
    const source = path.join(root, file);
    if (existsSync(source)) hash.update(file + '\0').update(readFileSync(source));
  }
  return hash.digest('hex');
}

export function sourceState(root = repoRoot) {
  return {
    sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
    }).trim(),
    sourceFingerprint: sourceFingerprint(root),
  };
}

export function outputFingerprint(directory = storybookRoot) {
  const hash = createHash('sha256');
  function visit(relative) {
    const entries = readdirSync(path.join(directory, relative), {
      withFileTypes: true,
    }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const name = path.join(relative, entry.name);
      if (name === stampName) continue;
      if (entry.isDirectory()) visit(name);
      else if (entry.isFile()) hash.update(name + '\0').update(readFileSync(path.join(directory, name)));
      else throw new Error(`Unsupported Storybook output entry: ${name}`);
    }
  }
  visit('');
  return hash.digest('hex');
}

export function indexFingerprint(directory = storybookRoot) {
  return createHash('sha256')
    .update(readFileSync(path.join(directory, 'index.json')))
    .digest('hex');
}

export function buildProvenance({
  root = repoRoot,
  output = path.join(root, 'packages/dialtone-vue/storybook-static'),
} = {}) {
  const stamp = path.join(output, stampName);
  const rebuild = 'Rebuild with pnpm nx run dialtone-vue:build-visual-pilot';
  if (!existsSync(stamp)) throw new Error(`Missing visual build provenance. ${rebuild}`);
  const recorded = JSON.parse(readFileSync(stamp, 'utf8'));
  const actual = sourceState(root);
  const expected = {
    version: 2,
    sourceFingerprint: actual.sourceFingerprint,
    indexHash: indexFingerprint(output),
    outputHash: outputFingerprint(output),
  };
  if (Object.entries(expected).some(([key, value]) => recorded[key] !== value)) {
    throw new Error(`Storybook sources or built output changed. ${rebuild}`);
  }
  return { ...recorded, captureCommit: actual.sourceCommit };
}
