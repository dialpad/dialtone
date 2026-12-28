import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export async function prepareDiagnosticBrowser(
  pin,
  root,
  fetchBytes = fetch,
  extract = spawnSync,
) {
  assert.match(pin.version, /^15[56]\.0\.[0-9]+\.[0-9]+$/);
  assert.equal(
    pin.url,
    `https://storage.googleapis.com/chrome-for-testing-public/${pin.version}/linux64/chrome-linux64.zip`,
  );
  assert.match(pin.sha256, /^[a-f0-9]{64}$/);
  const response = await fetchBytes(pin.url, {
    redirect: 'error',
    signal: AbortSignal.timeout(180_000),
  });
  assert.equal(response.status, 200, 'Diagnostic browser download failed');
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    pin.sha256,
    'Diagnostic browser integrity mismatch',
  );
  const destination = path.join(root, pin.version);
  mkdirSync(destination, { recursive: true });
  const archive = path.join(destination, 'chrome.zip');
  writeFileSync(archive, bytes);
  try {
    const result = extract('unzip', ['-q', '-o', archive, '-d', destination], {
      encoding: 'utf8',
    });
    if (result.error) throw result.error;
    assert.equal(
      result.status,
      0,
      result.stderr || 'Could not extract diagnostic browser',
    );
    const executable = path.join(destination, 'chrome-linux64/chrome');
    assert.ok(existsSync(executable), 'Missing diagnostic browser executable');
    return { ...pin, executable };
  } finally {
    rmSync(archive, { force: true });
  }
}
