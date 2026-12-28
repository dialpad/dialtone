import assert from 'node:assert/strict';
import { rasterProfiles, assertRasterPair } from '../lib/percy-raster.mjs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectRenderer, assertNativeRenderer } from '../lib/renderer.mjs';
import { assertApprovedCheckout } from '../lib/percy-source.mjs';
import { buildProvenance, repoRoot } from '../lib/provenance.mjs';
import {
  readReferenceExport,
  assertParitySource,
} from '../lib/percy-reference.mjs';
import { startDiagnosticServer } from '../lib/percy-diagnostic-server.mjs';
import { assertDiagnosticFontPair } from '../lib/percy-fontconfig.mjs';
import {
  diagnosticBatch,
  diagnosticSelection,
  captureOutput,
  hostBrowserExecutable,
} from '../lib/percy-diagnostic.mjs';

const args = process.argv.slice(2);
assert.ok(
  args.length === 0 || (args.length === 1 && args[0] === '--list'),
  'Only --list is supported; updates/config overrides are forbidden',
);
const listing = args.length === 1;
const batch = diagnosticBatch(process.env.PERCY_DIAGNOSTIC_BATCH);
const diagnosticRoot = batch.root;
const root = path.resolve(process.env.PERCY_PARITY_SOURCE_ROOT || repoRoot);
const manifest = readReferenceExport();
let renderer, source;
if (!listing) {
  assert.equal(
    process.platform,
    'linux',
    'Native diagnostic requires Linux AMD64',
  );
  assert.equal(process.arch, 'x64', 'Native diagnostic requires Linux AMD64');
  renderer = inspectRenderer();
  assertNativeRenderer(renderer, 'amd64');
  assertApprovedCheckout(root, manifest);
  source = buildProvenance({ root });
  assertParitySource(manifest, source);
  for (const [name, profile] of Object.entries(batch.profiles))
    if (profile.execution === 'host') hostBrowserExecutable(name);
}
const require = createRequire(import.meta.url);
const summary = [];
const startup = new AbortController();
const servers = {};
let current,
  cleanupError,
  interrupted = false;
const stop = () => {
  interrupted = true;
  current?.kill('SIGTERM');
  startup.abort();
  try {
    closeServers();
  } catch (error) {
    cleanupError = error;
    console.error(error);
  }
};
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
try {
  if (!listing) {
    mkdirSync(diagnosticRoot, { recursive: true });
    rmSync(path.join(diagnosticRoot, 'profiles'), {
      recursive: true,
      force: true,
    });
    rmSync(path.join(diagnosticRoot, 'summary.json'), { force: true });
    if (batch.name !== 'renderer')
      rmSync(path.join(diagnosticRoot, 'fontconfig.json'), { force: true });
    const modes =
      batch.name === 'font-ab'
        ? ['default', 'monospace-liberation']
        : batch.name === 'font-raster'
          ? Object.keys(rasterProfiles)
          : ['default'];
    for (const mode of modes) {
      servers[mode] = await startDiagnosticServer(
        renderer,
        startup.signal,
        batch.name !== 'renderer' ? mode : undefined,
      );
      if (batch.name !== 'renderer')
        writeFileSync(
          path.join(diagnosticRoot, 'fontconfig.json'),
          JSON.stringify(
            Object.fromEntries(
              Object.entries(servers).map(([key, server]) => [
                key,
                server.fonts,
              ]),
            ),
            null,
            2,
          ) + '\n',
        );
    }
    if (batch.name === 'font-ab')
      assertDiagnosticFontPair(
        servers.default.fonts,
        servers['monospace-liberation'].fonts,
      );
    if (batch.name === 'font-raster')
      for (const server of Object.values(servers))
        assertRasterPair(servers['raster-control'].fonts, server.fonts);
  }
  for (const [name, profile] of Object.entries(batch.profiles)) {
    if (interrupted) break;
    if (!listing) {
      assertApprovedCheckout(root, manifest);
    }
    const env = {
      ...process.env,
      PERCY_DIAGNOSTIC_PROFILE: name,
      PERCY_DIAGNOSTIC_BATCH: batch.name,
      PERCY_PARITY_SOURCE_ROOT: root,
      DOCKER_DEFAULT_PLATFORM: 'linux/amd64',
    };
    // Do not let inherited Playwright endpoints redirect a host control to another browser.
    delete env.PW_TEST_CONNECT_WS_ENDPOINT;
    if (listing || profile.execution === 'host')
      env.DP_E2E_VISUAL_WS_ENDPOINT = 'ws://127.0.0.1:1/diagnostic-config-only';
    else
      env.DP_E2E_VISUAL_WS_ENDPOINT =
        servers[
          profile.rasterMode ??
            (profile.monospace ? 'monospace-liberation' : 'default')
        ].endpoint;
    if (listing) env.PERCY_DIAGNOSTIC_LIST = '1';
    else delete env.PERCY_DIAGNOSTIC_LIST;
    const result = await new Promise((resolve) => {
      current = spawn(
        process.execPath,
        [
          require.resolve('@playwright/test/cli'),
          'test',
          '--config',
          'playwright.percy-diagnostic.config.ts',
          ...(listing ? ['--list'] : []),
        ],
        {
          cwd: fileURLToPath(new URL('..', import.meta.url)),
          env,
          stdio: 'inherit',
        },
      );
      current.once('error', (error) => resolve({ status: 1, error }));
      current.once('exit', (status) => resolve({ status }));
    });
    const row = {
      profile: name,
      ...profile,
      stories: diagnosticSelection(name),
      exitCode: result.status ?? 1,
      error: result.error?.message,
    };
    if (!listing) {
      const reportFile = path.join(
        captureOutput(name),
        'visual/results/results.json',
      );
      try {
        const report = JSON.parse(readFileSync(reportFile, 'utf8'));
        const specs = (suites) =>
          suites.flatMap((suite) => [
            ...(suite.specs ?? []),
            ...specs(suite.suites ?? []),
          ]);
        const ids = specs(report.suites).map((spec) => spec.title);
        assert.deepEqual(
          [...ids].sort(),
          [...diagnosticSelection(name)].sort(),
          'Incomplete diagnostic selection',
        );
        assert.equal(report.stats.skipped, 0, 'Skipped diagnostic cases');
        assert.equal(report.stats.flaky, 0, 'Flaky diagnostic cases');
        assert.equal(
          report.stats.expected + report.stats.unexpected,
          diagnosticSelection(name).length,
          'Incomplete diagnostic results',
        );
        row.stats = report.stats;
      } catch (error) {
        row.error = String(error);
        row.exitCode = 1;
      }
      assertApprovedCheckout(root, manifest);
      readReferenceExport();
    }
    summary.push(row);
    if (!listing) writeSummary({ status: 'pending' });
  }
} finally {
  try {
    closeServers();
  } catch (error) {
    cleanupError = error;
    console.error(error);
  } finally {
    process.removeListener('SIGTERM', stop);
    process.removeListener('SIGINT', stop);
    if (!listing && Object.keys(servers).length)
      writeSummary({
        status: cleanupError ? 'failed' : 'passed',
        error: cleanupError?.message,
      });
  }
}
process.exitCode =
  interrupted || cleanupError || summary.some((row) => row.exitCode !== 0)
    ? 1
    : 0;

function writeSummary(cleanup) {
  writeFileSync(
    path.join(diagnosticRoot, 'summary.json'),
    JSON.stringify(
      {
        diagnosticOnly: true,
        renderer,
        source,
        approvedBuild: manifest.approvedBuild,
        batch: batch.name,
        stories: [
          ...new Set(Object.keys(batch.profiles).flatMap(diagnosticSelection)),
        ],
        profiles: summary,
        cleanup,
      },
      null,
      2,
    ) + '\n',
  );
}

function closeServers() {
  const errors = [];
  for (const server of Object.values(servers)) {
    try {
      server.close();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length)
    throw new AggregateError(
      errors,
      errors.map((error) => error.message).join('; '),
    );
}
