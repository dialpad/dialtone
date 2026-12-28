import { defineConfig } from '@playwright/test';

const endpoint = process.env.DP_E2E_VISUAL_WS_ENDPOINT;
export default defineConfig({
  testDir: './browser-tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 15_000,
  outputDir: 'test-output/percy-helper-check/artifacts',
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-output/percy-helper-check/results.json' }],
  ],
  use: {
    viewport: { width: 1280, height: 1024 },
    ...(endpoint
      ? {
          connectOptions: { wsEndpoint: endpoint, exposeNetwork: '<loopback>' },
        }
      : {}),
  },
});
