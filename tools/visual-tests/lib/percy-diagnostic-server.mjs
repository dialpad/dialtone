import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { isRasterMode } from './percy-raster.mjs';
import {
  diagnosticFontconfigPath,
  prepareDiagnosticFontconfig,
} from './percy-fontconfig.mjs';

export function diagnosticDockerArgs({
  version,
  image,
  name,
  port,
  endpointPath,
  fontconfig,
}) {
  assert.ok(
    fontconfig === undefined ||
      ['default', 'monospace-liberation'].includes(fontconfig) ||
      isRasterMode(fontconfig),
    'Unknown fontconfig control',
  );
  assert.match(version, /^[0-9]+\.[0-9]+\.[0-9]+$/);
  assert.equal(image, `mcr.microsoft.com/playwright:v${version}-noble`);
  assert.match(name, /^percy-diagnostic-[a-f0-9-]+$/);
  assert.ok(Number.isSafeInteger(port) && port > 0 && port < 65536);
  assert.match(endpointPath, /^\/[a-f0-9-]+$/);
  return [
    'run',
    '--rm',
    '--platform=linux/amd64',
    '--init',
    '--ipc=host',
    '--user=pwuser',
    `--name=${name}`,
    `--publish=127.0.0.1:${port}:${port}`,
    ...(fontconfig !== undefined &&
    !['default', 'raster-control'].includes(fontconfig)
      ? ['--env', `FONTCONFIG_FILE=${diagnosticFontconfigPath}`]
      : []),
    image,
    '/bin/sh',
    '-c',
    `cd /home/pwuser && npx -y playwright@${version} run-server --unsafe --port ${port} --host 0.0.0.0 --path ${endpointPath}`,
  ];
}

// Confirm absence through Docker, including an already auto-removed container.
// A failed attempt stays retryable and must never be treated as successful cleanup.
export function createDiagnosticCleanup(name, stop, run = spawnSync) {
  assert.match(name, /^percy-diagnostic-[a-f0-9-]+$/);
  let closed = false,
    stopped = false;
  return () => {
    if (closed) return;
    if (!stopped) {
      stop();
      stopped = true;
    }
    const options = { encoding: 'utf8', timeout: 20_000 };
    const removal = run('docker', ['rm', '--force', name], options);
    const remaining = run(
      'docker',
      [
        'container',
        'ls',
        '--all',
        '--filter',
        `name=^/${name}$`,
        '--format',
        '{{.ID}}',
      ],
      options,
    );
    if (remaining.error || remaining.status !== 0 || remaining.stdout.trim()) {
      const detail = [
        removal.error,
        removal.stderr,
        remaining.error,
        remaining.stderr,
        remaining.stdout,
      ]
        .filter(Boolean)
        .join('; ');
      throw new Error(
        `Could not confirm removal of diagnostic container ${name}. Check Docker and retry: docker rm --force ${name}. ${detail}`,
      );
    }
    closed = true;
  };
}

// Launch-option support is confined to a short-lived, loopback-published server.
// The shared test-goblin launcher intentionally filters custom args and is untouched.
export async function startDiagnosticServer(renderer, signal, fontconfig) {
  signal?.throwIfAborted();
  const reserve = createServer();
  await new Promise((resolve, reject) => {
    reserve.once('error', reject);
    reserve.listen(0, '127.0.0.1', resolve);
  });
  const port = reserve.address().port;
  await new Promise((resolve) => reserve.close(resolve));
  const name = 'percy-diagnostic-' + randomUUID(),
    endpointPath = '/' + randomUUID();
  const child = spawn(
    'docker',
    diagnosticDockerArgs({
      version: renderer.playwright,
      image: renderer.image,
      name,
      port,
      endpointPath,
      fontconfig,
    }),
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const close = createDiagnosticCleanup(name, () => child.kill('SIGTERM'));
  const onExit = () => {
    try {
      close();
    } catch (error) {
      console.error(error);
      process.exitCode = 1;
    }
  };
  process.once('exit', onExit);
  let abort;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () =>
          reject(new Error('Diagnostic renderer did not start within 120s')),
        120_000,
      );
      abort = () => {
        clearTimeout(timer);
        reject(
          signal.reason ?? new Error('Diagnostic renderer startup aborted'),
        );
      };
      if (signal?.aborted) {
        abort();
        return;
      }
      signal?.addEventListener('abort', abort, { once: true });
      let output = '';
      const inspect = (chunk) => {
        output = (output + chunk).slice(-8000);
        if (output.includes('Listening on ws://')) {
          clearTimeout(timer);
          resolve();
        }
      };
      child.stdout.on('data', inspect);
      child.stderr.on('data', inspect);
      child.once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        reject(
          new Error(
            `Diagnostic renderer exited (${code}) before connection: ${output}`,
          ),
        );
      });
    });
    const fonts =
      fontconfig === undefined
        ? undefined
        : prepareDiagnosticFontconfig(name, fontconfig);
    signal?.throwIfAborted();
    return {
      fonts,
      endpoint: `ws://127.0.0.1:${port}${endpointPath}`,
      close: () => {
        close();
        process.removeListener('exit', onExit);
      },
    };
  } catch (error) {
    try {
      close();
      process.removeListener('exit', onExit);
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        'Diagnostic startup and container cleanup failed',
      );
    }
    throw error;
  } finally {
    if (abort) signal?.removeEventListener('abort', abort);
  }
}
