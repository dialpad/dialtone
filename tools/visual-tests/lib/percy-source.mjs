import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { buildStorybook } from './build-storybook.mjs';
import { sourceState, stampName } from './provenance.mjs';
import {
  assertApprovedCommit,
  assertParitySource,
} from './percy-reference.mjs';

export function assertApprovedCheckout(root, manifest) {
  const state = sourceState(root);
  assertApprovedCommit(manifest, state);
  // Check every tracked input, including shared/Nx files outside the pilot fingerprint.
  const result = spawnSync(
    'git',
    [
      'diff',
      '--quiet',
      '--no-ext-diff',
      '--ignore-submodules=none',
      'HEAD',
      '--',
    ],
    {
      cwd: root,
      encoding: 'utf8',
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0 && result.status !== 1)
    throw new Error('Could not check Percy source cleanliness');
  assert.equal(
    result.status,
    0,
    'Percy parity requires a clean tracked source checkout',
  );
  return state;
}

export function buildApprovedStorybook({
  root,
  manifest,
  build = buildStorybook,
}) {
  assertApprovedCheckout(root, manifest);
  try {
    const built = build({ root });
    assertApprovedCheckout(root, manifest);
    assertParitySource(manifest, built);
    return built;
  } catch (error) {
    // A rejected rebuild must not leave a reusable success stamp behind.
    rmSync(
      path.join(root, 'packages/dialtone-vue/storybook-static', stampName),
      { force: true },
    );
    throw error;
  }
}
