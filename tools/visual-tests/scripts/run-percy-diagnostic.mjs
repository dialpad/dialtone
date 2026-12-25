import assert from 'node:assert/strict';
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
import {
  diagnosticRoot,
  diagnosticProfiles,
  diagnosticStories,
  captureOutput,
  hostBrowserExecutable,
} from '../lib/percy-diagnostic.mjs';

const args = process.argv.slice(2);
assert.ok(
  args.length === 0 || (args.length === 1 && args[0] === '--list'),
  'Only --list is supported; updates/config overrides are forbidden',
);
const listing = args.length === 1;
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
  for (const [name, profile] of Object.entries(diagnosticProfiles))
    if (profile.execution === 'host') hostBrowserExecutable(name);
}
const require = createRequire(import.meta.url);
const summary = [];
const startup = new AbortController();
let server,
  current,
  cleanupError,
  interrupted = false;
const stop = () => {
  interrupted = true;
  current?.kill('SIGTERM');
  startup.abort();
  try {
    server?.close();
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
    server = await startDiagnosticServer(renderer, startup.signal);
  }
  for (const [name, profile] of Object.entries(diagnosticProfiles)) {
    if (interrupted) break;
    if (!listing) {
      assertApprovedCheckout(root, manifest);
    }
    const env = {
      ...process.env,
      PERCY_DIAGNOSTIC_PROFILE: name,
      PERCY_PARITY_SOURCE_ROOT: root,
      DOCKER_DEFAULT_PLATFORM: 'linux/amd64',
    };
    // Do not let inherited Playwright endpoints redirect a host control to another browser.
    delete env.PW_TEST_CONNECT_WS_ENDPOINT;
    if (listing || profile.execution === 'host')
      env.DP_E2E_VISUAL_WS_ENDPOINT = 'ws://127.0.0.1:1/diagnostic-config-only';
    else env.DP_E2E_VISUAL_WS_ENDPOINT = server.endpoint;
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
          [...diagnosticStories].sort(),
          'Incomplete diagnostic selection',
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
    server?.close();
  } catch (error) {
    cleanupError = error;
    console.error(error);
  } finally {
    process.removeListener('SIGTERM', stop);
    process.removeListener('SIGINT', stop);
    if (!listing && server)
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
        stories: diagnosticStories,
        profiles: summary,
        cleanup,
      },
      null,
      2,
    ) + '\n',
  );
}
