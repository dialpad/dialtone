import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  assertNativeRenderer,
  inspectRenderer,
  visualCliPath,
} from '../lib/renderer.mjs';
import { buildProvenance, repoRoot } from '../lib/provenance.mjs';
import { assertApprovedCheckout } from '../lib/percy-source.mjs';
import {
  assertCaptureOnly,
  assertParitySource,
  readReferenceExport,
  parityOutput,
} from '../lib/percy-reference.mjs';

const args = process.argv.slice(2);
assertCaptureOnly(args);
const listing = args.includes('--list');
const diagnostic = args.includes('--diagnostic-arm64');
const root = path.resolve(process.env.PERCY_PARITY_SOURCE_ROOT || repoRoot);
const manifest = readReferenceExport();
if (!listing) assertApprovedCheckout(root, manifest);
const provenance = listing ? undefined : buildProvenance({ root });
if (provenance) assertParitySource(manifest, provenance);
const architecture = diagnostic ? 'arm64' : 'amd64';
if (!listing) {
  const renderer = inspectRenderer();
  assertNativeRenderer(renderer, architecture);
  mkdirSync(parityOutput, { recursive: true });
  writeFileSync(
    path.join(parityOutput, 'environment.json'),
    JSON.stringify(
      {
        renderer,
        diagnosticOnly: diagnostic,
        source: provenance,
        approvedBuild: manifest.approvedBuild,
      },
      null,
      2,
    ) + '\n',
  );
}
const require = createRequire(import.meta.url);
const command = listing
  ? [require.resolve('@playwright/test/cli'), 'test']
  : [visualCliPath()];
const result = spawnSync(
  process.execPath,
  [
    ...command,
    '--config',
    'playwright.percy.config.ts',
    ...args.filter((arg) => arg !== '--diagnostic-arm64'),
  ],
  {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: {
      ...process.env,
      ...(listing
        ? { DP_E2E_VISUAL_WS_ENDPOINT: 'ws://127.0.0.1:1/list-only' }
        : {}),
      DOCKER_DEFAULT_PLATFORM: `linux/${architecture}`,
      PERCY_PARITY_SOURCE_ROOT: root,
    },
    stdio: 'inherit',
  },
);
readReferenceExport();
if (!listing) assertApprovedCheckout(root, manifest);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
