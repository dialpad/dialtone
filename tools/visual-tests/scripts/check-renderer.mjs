import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { assertNativeRenderer, inspectRenderer, visualCliPath } from '../lib/renderer.mjs';

const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--diagnostic-arm64')) throw new Error('Only --diagnostic-arm64 is supported');
const architecture = args.includes('--diagnostic-arm64') ? 'arm64' : 'amd64';
const directory = fileURLToPath(new URL(`../test-output/renderer-check/${architecture}/`, import.meta.url));
const renderer = inspectRenderer();
mkdirSync(directory, { recursive: true });
writeFileSync(
  path.join(directory, 'environment.json'),
  JSON.stringify(
    {
      ...renderer,
      targetArchitecture: architecture,
      native: renderer.architecture === architecture,
    },
    null,
    2,
  ) + '\n',
);
assertNativeRenderer(renderer, architecture);
const result = spawnSync(process.execPath, [visualCliPath(), '--config', 'playwright.renderer.config.ts'], {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  env: { ...process.env, DOCKER_DEFAULT_PLATFORM: `linux/${architecture}`, VISUAL_RENDERER_ARCH: architecture },
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
