import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { currentCampaign } from '../lib/current-campaign.mjs';
import { loadReviewCapture } from '../lib/current-review.mjs';
import { reviewFixture } from './current-review-fixture.mjs';

test('paired scheduling is explicit and bounded; benchmark scheduling remains unchanged', () => {
  assert.deepEqual(
    currentCampaign().plan.map((p) => p.workers),
    [1, 2, 4, 1, 2, 4],
  );
  assert.equal(currentCampaign('benchmark', '3').plan.length, 9);
  assert.deepEqual(currentCampaign('paired-source'), {
    profile: 'paired-source',
    controlWorkers: 4,
    plan: [
      { workers: 4, repetition: 1 },
      { workers: 4, repetition: 2 },
    ],
  });
  for (const profile of ['', 'paired', '../'])
    assert.throws(() => currentCampaign(profile));
  for (const repetitions of ['1', '3', '2x'])
    assert.throws(() => currentCampaign('paired-source', repetitions));
});
test('paired artifacts require both complete stable runs and explicit campaign identity', (t) => {
  const f = reviewFixture(t, 'paired-source');
  assert.equal(
    loadReviewCapture(f.root).summary.comparison.qualityPassed,
    true,
  );
  assert.equal(f.summary.comparison.selected, 291);
  assert.ok(f.summary.comparison.timing.every((row) => row.speedup === null));
  const file = path.join(f.root, 'summary.json'),
    original = readFileSync(file);
  for (const alter of [
    (s) => {
      delete s.campaign;
    },
    (s) => {
      s.campaign = 'unknown';
    },
    (s) => {
      s.runs.pop();
    },
    (s) => {
      s.plan[0].workers = 1;
    },
    (s) => {
      s.comparison.qualityPassed = false;
    },
  ]) {
    const changed = JSON.parse(original);
    alter(changed);
    writeFileSync(file, JSON.stringify(changed));
    assert.throws(() => loadReviewCapture(f.root));
  }
  writeFileSync(file, original);
  const statePath = path.join(
    f.root,
    'runs/workers-4/repeat-2/candidates',
    f.selected[0].id + '.json',
  );
  const state = JSON.parse(readFileSync(statePath));
  state.effectiveState.args.unexpected = true;
  writeFileSync(statePath, JSON.stringify(state));
  assert.throws(() => loadReviewCapture(f.root));
});
test('paired list mode requires no renderer and exposes only the repeated four-worker plan', () => {
  const output = execFileSync(
    process.execPath,
    [
      new URL('../scripts/run-current-capture.mjs', import.meta.url).pathname,
      '--paired-source',
      '--list',
    ],
    {
      encoding: 'utf8',
      env: { ...process.env, VISUAL_CURRENT_REPETITIONS: '2' },
    },
  );
  const result = JSON.parse(output);
  assert.equal(result.candidateOnly, true);
  assert.equal(result.campaign, 'paired-source');
  assert.deepEqual(result.plan, currentCampaign('paired-source').plan);
});
test('paired workflow stays manual, merged-only and separate from Percy and capture updates', () => {
  const workflow = readFileSync(
    new URL(
      '../../../.github/workflows/visual_paired_capture.yml',
      import.meta.url,
    ),
    'utf8',
  );
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /pull_request:|workflow_run:|push:/);
  assert.match(workflow, /github.ref == 'refs\/heads\/staging'/);
  assert.match(workflow, /merge-base --is-ancestor/);
  assert.match(workflow, /role: \[base, head\]/);
  assert.match(workflow, /current:pair-source/);
  assert.match(workflow, /loadReviewCapture/);
  assert.match(workflow, /cancel-in-progress: false/);
  assert.match(workflow, /if: always\(\)/);
  assert.doesNotMatch(
    workflow,
    /PERCY_TOKEN|current:update|visual:update|contents: write|packages: write/,
  );
  assert.match(
    workflow,
    /git -C \.visual-paired-harness diff --exit-code HEAD/,
  );
});
