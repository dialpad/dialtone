import { createTestGoblinVisualConfig } from '@dialpad/test-goblin/e2e/config';
import { fileURLToPath } from 'node:url';

const diagnostic = process.env.VISUAL_DIAGNOSTIC_ARM64 === '1';
const config = createTestGoblinVisualConfig({
  testDir: './e2e',
  testMatch: '**/pilot.visual.spec.ts',
  viewport: { width: 1280, height: 720 },
  outputRoot: diagnostic ? 'test-output/arm64' : 'test-output',
  guards: { allowedRequests: ['/index.json'] },
  timeout: 60_000,
  expectTimeout: 15_000,
  threshold: 0.2,
  maxDiffPixels: 0,
  stylePath: fileURLToPath(new URL('./capture.css', import.meta.url)),
  openReport: false,
  webServer: { command: (port) => `node scripts/serve-storybook.mjs ${port}` },
});
export default {
  ...config,
  updateSnapshots: 'none',
  ...(diagnostic
    ? {
        snapshotPathTemplate: fileURLToPath(
          new URL('./test-output/arm64/baselines/{arg}{-projectName}{ext}', import.meta.url),
        ),
      }
    : {}),
  workers: 1,
};
