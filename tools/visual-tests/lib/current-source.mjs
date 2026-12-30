import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { assertSeparateCheckouts } from './percy-source.mjs';
import { buildStorybook } from './build-storybook.mjs';
import { buildProvenance, repoRoot, sourceState, stampName } from './provenance.mjs';
import { sha256 } from './current-capture.mjs';

export function assertCurrentSource(root, expectedSHA, harness = repoRoot) {
  assert.match(expectedSHA ?? '', /^[a-f0-9]{40}$/, 'A full current-source SHA is required');
  assertSeparateCheckouts(root, harness);
  const state = sourceState(root);
  assert.equal(state.sourceCommit, expectedSHA, 'Current-source checkout moved');
  execFileSync(
    'git',
    ['diff', '--exit-code', '--no-ext-diff', '--ignore-submodules=none', 'HEAD', '--'],
    { cwd: root, stdio: 'pipe' },
  );
  const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard', '-z'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(untracked, '', 'Current-source checkout has untracked inputs');
  return state;
}
export function currentCaptureCSS(root) {
  const file = path.join(root, 'packages/dialtone-vue/percy.config.cjs');
  const policy = JSON.parse(
    readFileSync(new URL('../selection-policy.json', import.meta.url), 'utf8'),
  );
  assert.equal(
    sha256(readFileSync(file)),
    policy.configSha256,
    'Review changed source Percy selection/capture policy',
  );
  assert.equal(policy.configuredExclusionsActive, false, 'Review the observed selection policy');
  // Only the hash-verified, trusted source config is loaded; its legacy exclusions
  // remain inactive exactly as observed. Story-level skip decisions are inventoried.
  return createRequire(import.meta.url)(file).snapshot.percyCSS;
}
export function currentProvenance(root, expectedSHA) {
  assertCurrentSource(root, expectedSHA);
  const built = buildProvenance({ root });
  assert.equal(built.sourceCommit, expectedSHA, 'Build belongs to a different commit');
  assert.equal(built.captureCommit, expectedSHA);
  return built;
}
export function buildCurrentSource(root, expectedSHA, build = buildStorybook) {
  assertCurrentSource(root, expectedSHA);
  currentCaptureCSS(root);
  try {
    const result = build({ root });
    assertCurrentSource(root, expectedSHA);
    assert.equal(result.sourceCommit, expectedSHA);
    return result;
  } catch (error) {
    rmSync(path.join(root, 'packages/dialtone-vue/storybook-static', stampName), { force: true });
    throw error;
  }
}
