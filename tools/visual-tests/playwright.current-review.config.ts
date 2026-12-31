import { createTestGoblinE2eConfig } from '@dialpad/test-goblin/e2e/config';
import path from 'node:path';
import { reviewPaths, reviewName } from './lib/current-review.mjs';

const workspace = reviewName(process.env.VISUAL_REVIEW_WORKSPACE);
const review = reviewName(process.env.VISUAL_REVIEW_NAME);
const { report } = reviewPaths(workspace, review);
const config = createTestGoblinE2eConfig({
  testDir: './e2e',
  outputRoot: report,
  projects: [{ name: 'images' }],
  retries: 0,
  timeout: 180_000,
});
export default {
  ...config,
  testMatch: '**/current-review.visual.spec.ts',
  outputDir: path.join(report, 'artifacts'),
  reporter: [
    ['html', { open: 'never', outputFolder: path.join(report, 'visual/reports') }],
    ['json', { outputFile: path.join(report, 'visual/results/results.json') }],
  ] as import('@playwright/test').ReporterDescription[],
  snapshotPathTemplate: path.join(report, 'expected/{arg}{ext}'),
  updateSnapshots: 'none' as const,
  forbidOnly: true,
  workers: 1,
};
