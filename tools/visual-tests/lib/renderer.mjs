import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);

export function normalizeArchitecture(value) {
  if (['amd64', 'x86_64'].includes(value)) return 'amd64';
  if (['arm64', 'aarch64'].includes(value)) return 'arm64';
  throw new Error(`Unsupported Docker architecture: ${value}`);
}

export function inspectRenderer(run = spawnSync) {
  const format = '{"architecture":{{json .Architecture}},"serverVersion":{{json .ServerVersion}}}';
  const result = run('docker', ['info', '--format', format], { encoding: 'utf8' });
  if (result.error || result.status !== 0) {
    throw new Error('Docker is unavailable. Start Docker before checking or capturing the visual suite.');
  }
  const docker = JSON.parse(result.stdout);
  const playwright = JSON.parse(readFileSync(require.resolve('@playwright/test/package.json'), 'utf8')).version;
  return {
    ...docker,
    architecture: normalizeArchitecture(docker.architecture),
    playwright,
    image: `mcr.microsoft.com/playwright:v${playwright}-noble`,
  };
}

export function assertNativeRenderer(renderer, targetArchitecture) {
  if (!['amd64', 'arm64'].includes(targetArchitecture)) throw new Error('Unknown renderer target');
  if (normalizeArchitecture(renderer.architecture) !== targetArchitecture) {
    throw new Error(
      `Visual rendering requires a native linux/${targetArchitecture} Docker engine; this engine is ` +
        `linux/${normalizeArchitecture(renderer.architecture)}. Emulation is not accepted for baselines. ` +
        'Use a native AMD64 host/runner for canonical captures, or --diagnostic-arm64 for separate ARM64 diagnostics.',
    );
  }
}

export function visualCliPath() {
  return resolve(dirname(require.resolve('@dialpad/test-goblin/e2e/config')), '../../bin/visual.mjs');
}
