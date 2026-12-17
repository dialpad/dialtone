import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
export const storybookRoot = path.join(repoRoot, 'packages/dialtone-vue/storybook-static');
export function sourceFingerprint() {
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
    { cwd: repoRoot, encoding: 'utf8' },
  )
    .split('\0')
    .filter(Boolean)
    .sort();
  const hash = createHash('sha256');
  for (const file of files) {
    const source = path.join(repoRoot, file);
    if (existsSync(source)) hash.update(file + '\0').update(readFileSync(source));
  }
  return hash.digest('hex');
}
export function buildProvenance() {
  return {
    sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).trim(),
    sourceFingerprint: sourceFingerprint(),
    indexHash: createHash('sha256')
      .update(readFileSync(path.join(storybookRoot, 'index.json')))
      .digest('hex'),
  };
}
