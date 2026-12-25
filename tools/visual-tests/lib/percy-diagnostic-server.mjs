import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';

export function diagnosticDockerArgs({
  version,
  image,
  name,
  port,
  endpointPath,
}) {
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
    image,
    '/bin/sh',
    '-c',
    `cd /home/pwuser && npx -y playwright@${version} run-server --unsafe --port ${port} --host 0.0.0.0 --path ${endpointPath}`,
  ];
}

// Launch-option support is confined to a short-lived, loopback-published server.
// The shared test-goblin launcher intentionally filters custom args and is untouched.
export async function startDiagnosticServer(renderer, signal) {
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
    }),
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    child.kill('SIGTERM');
    spawnSync('docker', ['rm', '--force', name], {
      stdio: 'ignore',
      timeout: 20_000,
    });
  };
  process.once('exit', close);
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
    return {
      endpoint: `ws://127.0.0.1:${port}${endpointPath}`,
      close: () => {
        close();
        process.removeListener('exit', close);
      },
    };
  } catch (error) {
    close();
    process.removeListener('exit', close);
    throw error;
  } finally {
    if (abort) signal?.removeEventListener('abort', abort);
  }
}
