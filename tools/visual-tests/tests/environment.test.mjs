import test from 'node:test';
import assert from 'node:assert/strict';
import { isCI, assertLocalUpdates } from '../lib/environment.mjs';

test('allows explicit local CI=false while keeping alternative CI values protected', () => {
  for (const value of ['', 'false', 'FALSE', ' false ', '0']) assert.equal(isCI(value), false, value);
  for (const value of ['true', '1', 'yes', 'unexpected']) assert.equal(isCI(value), true, value);
  const previous = process.env.CI;
  delete process.env.CI;
  try {
    assert.equal(isCI(), false);
  } finally {
    if (previous === undefined) delete process.env.CI;
    else process.env.CI = previous;
  }
});

test('all update spellings are blocked in CI, including the SDK short alias', () => {
  for (const flag of [
    '--update',
    '-u',
    '--update-snapshots',
    '--update-snapshots=all',
    '--record-assets',
    '--update-inventory',
  ]) {
    for (const ci of ['true', '1']) {
      assert.throws(() => assertLocalUpdates([flag], ci), /Update fixtures, inventory and baselines locally/);
    }
    assert.doesNotThrow(() => assertLocalUpdates([flag], 'false'));
  }
  assert.doesNotThrow(() => assertLocalUpdates(['--config', 'playwright.visual.config.ts'], 'true'));
});
