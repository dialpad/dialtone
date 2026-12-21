import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot, sourceState, outputFingerprint, indexFingerprint, stampName } from './provenance.mjs';

export function buildStorybook({
  root = repoRoot,
  output = path.join(root, 'packages/dialtone-vue/storybook-static'),
  run = spawnSync,
} = {}) {
  const stamp = path.join(output, stampName);
  rmSync(stamp, { force: true });
  const before = sourceState(root);
  const result = run('pnpm', ['nx', 'run', 'dialtone-vue:build-storybook', '--skip-nx-cache'], {
    cwd: root,
    env: { ...process.env, NX_DAEMON: 'false' },
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`Storybook build failed (${result.status}); no provenance accepted`);
  const after = sourceState(root);
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    throw new Error('Sources changed during the Storybook build; rebuild in an isolated, stable checkout');
  }
  const provenance = {
    version: 2,
    ...before,
    indexHash: indexFingerprint(output),
    outputHash: outputFingerprint(output),
  };
  writeFileSync(stamp, JSON.stringify(provenance, null, 2) + '\n');
  return provenance;
}
