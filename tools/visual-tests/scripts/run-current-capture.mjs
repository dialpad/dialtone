import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectRenderer, assertNativeRenderer, visualCliPath } from '../lib/renderer.mjs';
import { repoRoot } from '../lib/provenance.mjs';
import {
  currentOutput,
  currentInventoryFile,
  ensureCurrentOutput,
  readCurrentInventory,
  sha256,
} from '../lib/current-capture.mjs';
import {
  assertCurrentSource,
  buildCurrentSource,
  currentProvenance,
  currentCaptureCSS,
} from '../lib/current-source.mjs';
import { readCurrentRun, summarizeCurrentRuns, currentReportHTML } from '../lib/current-report.mjs';
import { currentCampaign } from '../lib/current-campaign.mjs';

const args = process.argv.slice(2);
assert.ok(
  [[], ['--build'], ['--list'], ['--paired-source'], ['--paired-source', '--list']]
    .some((valid) => JSON.stringify(valid) === JSON.stringify(args)),
  'Only --build, --list or --paired-source [--list] is supported; updates and overrides are forbidden',
);
const paired = args.includes('--paired-source');
const campaign = currentCampaign(paired ? 'paired-source' : 'benchmark',
  process.env.VISUAL_CURRENT_REPETITIONS ?? '2');
const { plan } = campaign;
if (args.includes('--list')) {
  console.log(
    JSON.stringify(
      {
        candidateOnly: true,
        ...(paired ? { campaign: campaign.profile } : {}),
        plan,
        selection: 'Live source inventory; no fixed historical story count',
      },
      null,
      2,
    ),
  );
} else {
  const root = path.resolve(process.env.VISUAL_CURRENT_SOURCE_ROOT ?? '');
  const expectedSHA = process.env.VISUAL_CURRENT_SOURCE_SHA;
  assertCurrentSource(root, expectedSHA);
  ensureCurrentOutput();
  if (args[0] === '--build') {
    const start = performance.now();
    const source = buildCurrentSource(root, expectedSHA);
    writeFileSync(
      path.join(currentOutput, 'build.json'),
      JSON.stringify({ source, buildMs: performance.now() - start }, null, 2) + '\n',
    );
  } else {
    assert.equal(process.platform, 'linux', 'Current benchmark requires native Linux AMD64');
    assert.equal(process.arch, 'x64', 'Current benchmark requires native Linux AMD64');
    const renderer = inspectRenderer();
    assertNativeRenderer(renderer, 'amd64');
    const browserVersion = JSON.parse(
      readFileSync(
        path.join(repoRoot, 'tools/visual-tests/test-output/renderer-check/amd64/browser.json'),
        'utf8',
      ),
    ).browserVersion;
    assert.match(browserVersion, /^\d+\.\d+\.\d+\.\d+$/, 'Run renderer:check before benchmarking');
    const source = currentProvenance(root, expectedSHA);
    const build = JSON.parse(readFileSync(path.join(currentOutput, 'build.json'), 'utf8'));
    assert.equal(build.source.sourceCommit, source.sourceCommit);
    assert.equal(build.source.outputHash, source.outputHash);
    currentCaptureCSS(root);
    // A fresh invocation cannot report stale candidates as a completed run.
    rmSync(path.join(currentOutput, 'runs'), { recursive: true, force: true });
    rmSync(path.join(currentOutput, 'inventory'), { recursive: true, force: true });
    rmSync(currentInventoryFile, { force: true });
    for (const name of ['summary.json', 'index.html'])
      rmSync(path.join(currentOutput, name), { force: true });
    const report = {
      schemaVersion: 1,
      candidateOnly: true,
      ...(paired ? { campaign: campaign.profile } : {}),
      harnessCommit: execFileSync('git', ['rev-parse', 'HEAD'], {
        cwd: repoRoot,
        encoding: 'utf8',
      }).trim(),
      nodeVersion: process.version,
      startedAt: new Date().toISOString(),
      source,
      renderer,
      browserVersion,
      build,
      cpuCount: os.availableParallelism(),
      totalMemoryBytes: os.totalmem(),
      plan,
      runs: [],
      preparation: {},
      comparison: null,
      fatalError: null,
    };
    let inventory;
    const start = performance.now();
    const abort = new AbortController();
    const stop = () => abort.abort();
    process.once('SIGTERM', stop);
    process.once('SIGINT', stop);
    const write = () => {
      report.benchmarkElapsedMs = performance.now() - start;
      if (inventory)
        report.comparison = summarizeCurrentRuns(
          inventory,
          report.runs,
          plan.length,
          report.fatalError,
          campaign.profile,
        );
      writeFileSync(
        path.join(currentOutput, 'summary.json'),
        JSON.stringify(report, null, 2) + '\n',
      );
      writeFileSync(path.join(currentOutput, 'index.html'), currentReportHTML(report));
    };
    const audit = () => {
      assert.ok(!abort.signal.aborted, 'Benchmark interrupted');
      assert.deepEqual(
        currentProvenance(root, expectedSHA),
        source,
        'Source/build drift during benchmark',
      );
    };
    const run = (phase, entry) =>
      new Promise((resolve, reject) => {
        const env = {
          ...process.env,
          VISUAL_CURRENT_PHASE: phase,
          DOCKER_DEFAULT_PLATFORM: 'linux/amd64',
        };
        delete env.DP_E2E_VISUAL_WS_ENDPOINT;
        delete env.PW_TEST_CONNECT_WS_ENDPOINT;
        if (entry)
          Object.assign(env, {
            VISUAL_CURRENT_WORKERS: String(entry.workers),
            VISUAL_CURRENT_REPETITION: String(entry.repetition),
          });
        const child = spawn(
          process.execPath,
          [visualCliPath(), '--config', 'playwright.current.config.ts'],
          {
            cwd: fileURLToPath(new URL('..', import.meta.url)),
            env,
            stdio: 'inherit',
            signal: abort.signal,
          },
        );
        child.once('error', reject);
        child.once('exit', (code, signal) => resolve(signal ? 1 : code ?? 1));
      });
    try {
      write();
      const inventoryStart = performance.now();
      const status = await run('inventory');
      report.preparation.inventoryMs = performance.now() - inventoryStart;
      assert.equal(status, 0, 'Current-source inventory failed');
      inventory = readCurrentInventory();
      assert.deepEqual(inventory.source, source);
      const inventoryHash = sha256(readFileSync(currentInventoryFile));
      report.inventorySHA256 = inventoryHash;
      report.policy = inventory.policy;
      write();
      for (const entry of plan) {
        audit();
        assert.equal(
          sha256(readFileSync(currentInventoryFile)),
          inventoryHash,
          'Inventory changed during benchmark',
        );
        const captureStart = performance.now();
        const code = await run('capture', entry);
        const wallMs = performance.now() - captureStart;
        report.runs.push(
          readCurrentRun(inventory, entry, wallMs, code, browserVersion, currentOutput),
        );
        write();
        audit();
        assert.equal(
          sha256(readFileSync(currentInventoryFile)),
          inventoryHash,
          'Inventory changed during capture',
        );
      }
    } catch (error) {
      report.fatalError = String(error);
      console.error(error);
    } finally {
      process.removeListener('SIGTERM', stop);
      process.removeListener('SIGINT', stop);
      write();
    }
    process.exitCode = report.fatalError || !report.comparison?.qualityPassed ? 1 : 0;
  }
}
