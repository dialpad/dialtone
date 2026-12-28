import { createTestGoblinVisualConfig } from '@dialpad/test-goblin/e2e/config';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parityOutput, parityViewport } from './lib/percy-reference.mjs';

const config = createTestGoblinVisualConfig({
  testDir: './e2e',
  testMatch: '**/percy.visual.spec.ts',
  viewport: parityViewport,
  outputRoot: 'test-output/percy-parity',
  guards: {
    allowedRequests: [
      '/index.json',
      /^http:\/\/(?:localhost|127\.0\.0\.1):[0-9]+\/assets\/[a-z0-9_-]+\.gif$/i,
    ],
  },
  timeout: 60_000,
  threshold: 0.2,
  maxDiffPixels: 0,
  openReport: false,
  webServer: {
    command: (port) => `node scripts/serve-percy-storybook.mjs ${port}`,
  },
});
export default {
  ...config,
  use: {
    ...config.use,
    contextOptions: {
      ...config.use?.contextOptions,
      reducedMotion: 'no-preference' as const,
    },
  },
  snapshotPathTemplate: path.join(parityOutput, 'expected/{arg}{ext}'),
  updateSnapshots: 'none' as const,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  webServer: {
    ...config.webServer,
    cwd: fileURLToPath(new URL('.', import.meta.url)),
  },
};
