import test from 'node:test';
import assert from 'node:assert/strict';
import { assertNativeRenderer, inspectRenderer, normalizeArchitecture } from '../lib/renderer.mjs';

test('normalizes Docker architecture aliases and rejects unknown platforms', () => {
  assert.equal(normalizeArchitecture('x86_64'), 'amd64');
  assert.equal(normalizeArchitecture('aarch64'), 'arm64');
  assert.throws(() => normalizeArchitecture('unknown'), /Unsupported/);
});
test('prevents canonical captures on an ARM engine and diagnostic captures on an AMD engine', () => {
  assert.throws(() => assertNativeRenderer({ architecture: 'aarch64' }, 'amd64'), /native linux\/amd64/);
  assert.throws(() => assertNativeRenderer({ architecture: 'x86_64' }, 'arm64'), /native linux\/arm64/);
  assert.doesNotThrow(() => assertNativeRenderer({ architecture: 'x86_64' }, 'amd64'));
  assert.doesNotThrow(() => assertNativeRenderer({ architecture: 'aarch64' }, 'arm64'));
});
test('reports unavailable Docker before attempting a browser launch', () => {
  assert.throws(() => inspectRenderer(() => ({ status: 1, stdout: '' })), /Docker is unavailable/);
});
