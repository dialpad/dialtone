import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  inspectRenderer,
  assertNativeRenderer,
  visualCliPath,
} from '../lib/renderer.mjs';
assert.equal(process.argv.length, 2, 'Browser check accepts no overrides');
assertNativeRenderer(inspectRenderer(), 'amd64');
const result = spawnSync(
  process.execPath,
  [visualCliPath(), '--config', 'playwright.percy-helpers.config.ts'],
  {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DOCKER_DEFAULT_PLATFORM: 'linux/amd64' },
    stdio: 'inherit',
  },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
