import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  diagnosticProfiles,
  diagnosticStories,
  diagnosticProfile,
  captureOutput,
  diagnosticRoot,
  hostBrowserExecutable,
  assertDiagnosticCapture,
} from '../lib/percy-diagnostic.mjs';
import { parityOutput, readReferenceExport } from '../lib/percy-reference.mjs';
import { prepareDiagnosticBrowser } from '../lib/percy-browser-download.mjs';
import {
  diagnosticDockerArgs,
  startDiagnosticServer,
} from '../lib/percy-diagnostic-server.mjs';
import pins from '../diagnostic-browsers.json' with { type: 'json' };

test('diagnostic profiles use separate output, fixed stories and controlled font comparisons', () => {
  assert.equal(captureOutput(), parityOutput);
  assert.equal(diagnosticStories.length, 10);
  assert.equal(new Set(diagnosticStories).size, 10);
  const ids = new Set(readReferenceExport().stories.map((s) => s.id));
  assert.ok(diagnosticStories.every((id) => ids.has(id)));
  assert.equal(Object.keys(diagnosticProfiles).length, 6);
  assert.deepEqual(diagnosticProfiles.control.args, []);
  assert.deepEqual(diagnosticProfiles.combined.args, [
    ...diagnosticProfiles['no-lcd'].args,
    ...diagnosticProfiles['no-hinting'].args,
  ]);
  for (const name of Object.keys(diagnosticProfiles))
    assert.ok(
      captureOutput(name).startsWith(
        path.join(diagnosticRoot, 'profiles') + path.sep,
      ),
    );
  assert.throws(() => diagnosticProfile('../expected'), /Unknown/);
});

test('diagnostics reject an unexpected binary or silently ignored font flag', () => {
  assert.doesNotThrow(() =>
    assertDiagnosticCapture('156.0.8078.80', ['--disable-lcd-text'], 'no-lcd'),
  );
  assert.throws(
    () =>
      assertDiagnosticCapture(
        '155.0.8059.84',
        ['--disable-lcd-text'],
        'no-lcd',
      ),
    /browser version/,
  );
  assert.throws(
    () => assertDiagnosticCapture('156.0.8078.80', [], 'no-lcd'),
    /did not receive/,
  );
});

function temporary(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'percy-browser-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test('host controls bind generated metadata to committed download hashes', (t) => {
  const root = temporary(t),
    file = path.join(root, 'browsers.json');
  writeFileSync(
    file,
    JSON.stringify([{ ...pins[0], executable: '/prepared/chrome' }]),
  );
  assert.equal(hostBrowserExecutable('host-155', file), '/prepared/chrome');
  writeFileSync(
    file,
    JSON.stringify([
      { ...pins[0], sha256: 'f'.repeat(64), executable: '/prepared/chrome' },
    ]),
  );
  assert.throws(() => hostBrowserExecutable('host-155', file), /integrity/);
});

test('browser preparation verifies bytes before extracting and removes its archive', async (t) => {
  const root = temporary(t),
    body = Buffer.from('reviewed archive');
  const pin = {
    ...pins[0],
    sha256: createHash('sha256').update(body).digest('hex'),
  };
  const fetch = async (_url, options) => {
    assert.equal(options.redirect, 'error');
    return { status: 200, arrayBuffer: async () => body };
  };
  const extract = (cmd, args) => {
    assert.equal(cmd, 'unzip');
    const destination = args.at(-1);
    mkdirSync(path.join(destination, 'chrome-linux64'));
    writeFileSync(path.join(destination, 'chrome-linux64/chrome'), 'binary');
    return { status: 0 };
  };
  const result = await prepareDiagnosticBrowser(pin, root, fetch, extract);
  assert.ok(existsSync(result.executable));
  assert.equal(existsSync(path.join(root, pin.version, 'chrome.zip')), false);
});

test('browser preparation refuses redirects, corruption and arbitrary URLs before extraction', async (t) => {
  const root = temporary(t),
    extract = () => assert.fail('must not extract unverified bytes');
  await assert.rejects(
    prepareDiagnosticBrowser(
      pins[0],
      root,
      async () => ({ status: 302 }),
      extract,
    ),
    /download failed/,
  );
  await assert.rejects(
    prepareDiagnosticBrowser(
      pins[0],
      root,
      async () => ({
        status: 200,
        arrayBuffer: async () => Buffer.from('changed'),
      }),
      extract,
    ),
    /integrity/,
  );
  await assert.rejects(
    prepareDiagnosticBrowser(
      { ...pins[0], url: 'https://example.com/archive.zip' },
      root,
      async () => assert.fail('must not fetch arbitrary URL'),
      extract,
    ),
  );
  assert.equal(existsSync(path.join(root, pins[0].version)), false);
});

test('the separate diagnostic command rejects baseline-update and config overrides', () => {
  for (const arg of [
    '--update',
    '--update-snapshots=all',
    '--config',
    '--grep',
  ]) {
    const result = spawnSync(
      process.execPath,
      ['scripts/run-percy-diagnostic.mjs', arg],
      { cwd: new URL('..', import.meta.url), encoding: 'utf8' },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Only --list is supported/);
  }
});

test('custom launch options stay in a separate unprivileged loopback diagnostic server', () => {
  const options = {
    version: '1.64.1',
    image: 'mcr.microsoft.com/playwright:v1.64.1-noble',
    name: 'percy-diagnostic-abc123',
    port: 12345,
    endpointPath: '/abc123',
  };
  const args = diagnosticDockerArgs(options);
  assert.ok(args.includes('--publish=127.0.0.1:12345:12345'));
  assert.ok(args.includes('--user=pwuser'));
  assert.ok(args.includes('--platform=linux/amd64'));
  assert.match(args.at(-1), /run-server --unsafe.*--path \/abc123$/);
  assert.ok(
    !args.some((arg) => /--privileged|--network=host|--volume|--env/.test(arg)),
  );
  assert.throws(() => diagnosticDockerArgs({ ...options, port: 0 }));
  assert.throws(() =>
    diagnosticDockerArgs({ ...options, endpointPath: '/override;command' }),
  );
  assert.throws(() =>
    diagnosticDockerArgs({ ...options, image: 'other/image' }),
  );
});

test('cancelled diagnostics do not start a renderer', async () => {
  const controller = new AbortController();
  controller.abort(new Error('cancelled diagnostic'));
  await assert.rejects(
    startDiagnosticServer({}, controller.signal),
    /cancelled diagnostic/,
  );
});
