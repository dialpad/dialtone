import { createTestGoblinVisualConfig } from '@dialpad/test-goblin/e2e/config';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { currentOutput, currentRunDirectory, currentPolicy } from './lib/current-capture.mjs';

const phase = process.env.VISUAL_CURRENT_PHASE;
if (!['inventory', 'capture'].includes(phase ?? '')) throw new Error('Run current:benchmark');
const inventory = phase === 'inventory';
const workers = inventory ? 1 : Number(process.env.VISUAL_CURRENT_WORKERS);
const directory = inventory
  ? path.join(currentOutput, 'inventory')
  : currentRunDirectory(workers, process.env.VISUAL_CURRENT_REPETITION);
const root = process.env.VISUAL_CURRENT_SOURCE_ROOT;
if (!root || !path.isAbsolute(root)) throw new Error('An absolute current-source root is required');
const config = createTestGoblinVisualConfig({
  testDir: './e2e',
  testMatch: inventory
    ? '**/current-inventory.visual.spec.ts'
    : '**/current-capture.visual.spec.ts',
  viewport: currentPolicy.viewport,
  outputRoot: directory,
  guards: {
    allowedRequests: [
      '/index.json',
      /^http:\/\/(?:localhost|127\.0\.0\.1):[0-9]+\/assets\/[a-z0-9_-]+\.gif$/i,
    ],
  },
  timeout: inventory ? 180_000 : 60_000,
  threshold: 0.2,
  maxDiffPixels: 0,
  openReport: false,
  webServer: { command: (port) => `node scripts/serve-percy-storybook.mjs ${port}` },
});
export default {
  ...config,
  fullyParallel: true,
  workers,
  retries: 0,
  forbidOnly: true,
  updateSnapshots: 'none' as const,
  snapshotPathTemplate: path.join(directory, 'unused-expected/{arg}{ext}'),
  use: {
    ...config.use,
    contextOptions: { ...config.use?.contextOptions, reducedMotion: 'no-preference' as const },
  },
  webServer: {
    ...config.webServer,
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    env: { PERCY_PARITY_SOURCE_ROOT: root },
  },
};
