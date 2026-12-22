import path from 'node:path';
import { fileURLToPath } from 'node:url';
import base from './playwright.visual.config.js';
import { regressionPaths, regressionTarget } from './lib/regression.mjs';
import { assertRegressionBatch } from './lib/capture-batches.mjs';

assertRegressionBatch();
const harness = fileURLToPath(new URL('.', import.meta.url));
const phase = process.env.VISUAL_REGRESSION_PHASE;
const paths = regressionPaths(harness, process.env.VISUAL_REGRESSION_RUN, phase);
const screenshot = base.expect?.toHaveScreenshot;
const originalStyle = path.join(harness, 'capture.css');
const styles = [screenshot?.stylePath ?? []].flat().map((style) =>
  path.resolve(style) === originalStyle ? paths.style : style,
);
if (!styles.includes(paths.style)) throw new Error('Missing original capture stylesheet');
if (!base.webServer || Array.isArray(base.webServer)) throw new Error('Expected one pilot web server');

export default {
  ...base,
  testDir: path.join(harness, 'e2e'),
  snapshotPathTemplate: path.join(paths.baselines, '{arg}{-projectName}{ext}'),
  outputDir: path.join(paths.phase, 'artifacts'),
  reporter: [
    ['dot'],
    ['html', { open: 'never', outputFolder: paths.report }],
    ['json', { outputFile: paths.results }],
  ] as import('@playwright/test').ReporterDescription[],
  grep: phase === 'restored' ? undefined : new RegExp(regressionTarget + '$'),
  retries: 0,
  forbidOnly: true,
  updateSnapshots: phase === 'update' ? 'all' as const : 'none' as const,
  expect: {
    ...base.expect,
    toHaveScreenshot: { ...screenshot, stylePath: styles },
  },
  webServer: { ...base.webServer, cwd: harness },
};
