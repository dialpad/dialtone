import { readFileSync } from 'node:fs';
import path from 'node:path';
import { assertNativeRenderer, inspectRenderer } from '../lib/renderer.mjs';
import { buildProvenance, storybookRoot } from '../lib/provenance.mjs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const recordAssets = args.includes('--record-assets');
const updateInventory = args.includes('--update-inventory');
const diagnostic = args.includes('--diagnostic-arm64');
if (
  process.env.CI &&
  (recordAssets || updateInventory || args.some((arg) => arg === '--update' || arg.startsWith('--update-snapshots')))
) {
  throw new Error('Update fixtures, inventory and baselines locally, then review their diffs');
}
const cli = resolve(dirname(require.resolve('@dialpad/test-goblin/e2e/config')), '../../bin/visual.mjs');
const recorded = JSON.parse(readFileSync(path.join(storybookRoot, 'visual-build.json'), 'utf8'));
const actual = buildProvenance();
if (recorded.sourceFingerprint !== actual.sourceFingerprint || recorded.indexHash !== actual.indexHash) {
  throw new Error('Storybook sources changed: rebuild with pnpm nx run dialtone-vue:build-visual-pilot');
}
assertNativeRenderer(inspectRenderer(), diagnostic ? 'arm64' : 'amd64');
const result = spawnSync(
  process.execPath,
  [cli, ...args.filter((arg) => !['--record-assets', '--update-inventory', '--diagnostic-arm64'].includes(arg))],
  {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: {
      ...process.env,
      DOCKER_DEFAULT_PLATFORM: diagnostic ? 'linux/arm64' : 'linux/amd64',
      VISUAL_DIAGNOSTIC_ARM64: diagnostic ? '1' : '0',
      VISUAL_RECORD_ASSETS: recordAssets ? '1' : '0',
      VISUAL_UPDATE_INVENTORY: updateInventory ? '1' : '0',
    },
    stdio: 'inherit',
  },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
