import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { assertNativeRenderer, inspectRenderer, visualCliPath } from '../lib/renderer.mjs';
import { buildProvenance } from '../lib/provenance.mjs';
import { runRegressionCycle } from '../lib/regression.mjs';
import { assertRegressionBatch } from '../lib/capture-batches.mjs';

if (process.argv.length !== 2) throw new Error('regression:validate accepts no arguments');
assertRegressionBatch();
for (const name of ['VISUAL_DIAGNOSTIC_ARM64', 'VISUAL_RECORD_ASSETS', 'VISUAL_UPDATE_INVENTORY']) {
  assert.ok(!process.env[name] || process.env[name] === '0', 'Unsupported mode: ' + name);
}
const harness = fileURLToPath(new URL('..', import.meta.url));
const renderer = inspectRenderer();
assertNativeRenderer(renderer, 'amd64');
const preflight = path.join(harness, 'test-output/renderer-check/amd64');
const environment = JSON.parse(readFileSync(path.join(preflight, 'environment.json'), 'utf8'));
const browser = JSON.parse(readFileSync(path.join(preflight, 'browser.json'), 'utf8'));
assert.deepEqual(environment, { ...renderer, targetArchitecture: 'amd64', native: true }, 'Run renderer:check first');
const provenance = buildProvenance();

const summary = runRegressionCycle({
  harness,
  metadata: { source: provenance, renderer: environment, browser, ci: process.env.CI ?? '' },
  verifySource: () => assert.deepEqual(buildProvenance(), provenance, 'Source or built Storybook changed'),
  runPhase: (phase) => {
    console.log('Regression validation phase: ' + phase.name);
    const result = spawnSync(process.execPath, [
      visualCliPath(), '--config', 'playwright.regression.config.ts',
    ], {
      cwd: harness,
      env: {
        ...process.env,
        DOCKER_DEFAULT_PLATFORM: 'linux/amd64',
        VISUAL_REGRESSION_RUN: phase.runId,
        VISUAL_REGRESSION_PHASE: phase.name,
        VISUAL_DIAGNOSTIC_ARM64: '0',
        VISUAL_RECORD_ASSETS: '0',
        VISUAL_UPDATE_INVENTORY: '0',
        PW_BLOB: '0',
      },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 16 * 1024 * 1024,
    });
    writeFileSync(path.join(phase.phase, 'stdout.log'), result.stdout ?? '');
    writeFileSync(path.join(phase.phase, 'stderr.log'), result.stderr ?? '');
    if (result.error) throw result.error;
    if (result.signal) throw new Error('Phase interrupted by ' + result.signal);
    return { status: result.status, report: JSON.parse(readFileSync(phase.results, 'utf8')) };
  },
});
console.log('Regression/update/restore validation passed: ' + summary.phases.length + ' phases.');
