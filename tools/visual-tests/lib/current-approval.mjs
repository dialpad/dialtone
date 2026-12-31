import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openSync, closeSync, writeFileSync, renameSync, unlinkSync, lstatSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { assertCurrentHealth } from './current-health.mjs';
import { sha256 } from './current-capture.mjs';
import { completeComparison } from './current-comparison.mjs';
import {
  json, reviewDirectory, reviewPaths, reviewName, readRegular, readJSON,
  currentCoverage, loadReviewSet, checkSource,
} from './current-review.mjs';

function selectedApprovals(root, input, result, ids) {
  return ids.map((id) => {
    const entry = input.entries.find((e) => e.id === id);
    const outcome = result.entries.find((e) => e.id === id);
    assert.ok(entry && ['missing', 'changed', 'state-changed'].includes(outcome?.status),
      'Only explicit missing/changed stories with complete comparison evidence can be approved');
    const state = readJSON(root, `states/${id}.json`);
    const png = readRegular(root, `actual/${id}.png`);
    assertCurrentHealth(state);
    assert.equal(state.id, id);
    checkSource(state.source);
    assert.deepEqual(state.source, input.capture.source);
    assert.deepEqual(state.policy, input.renderer.policy);
    assert.deepEqual(state.effectiveState, entry.contract.effectiveState);
    assert.equal(sha256(png), entry.actualHash);
    assert.equal(state.png.sha256, entry.actualHash);
    return { entry, png, state };
  });
}
function requiredText(value, limit, label) {
  assert.equal(typeof value, 'string', label + ' is required');
  assert.ok(value.trim().length > 0, label + ' is required');
  assert.ok(value.length <= limit, label + ' is too long');
}

function updatedManifest({
  directory, workspace, input, result, selected, reviewer, reason, review, ids, baseline, created, writeImage,
}) {
  const entries = new Map((baseline.manifest?.entries ?? []).map((e) => [e.id, e]));
  const images = reviewDirectory(workspace, 'sets', input.set, 'images');
  const approval = {
    reviewer: reviewer.trim(), reason: reason.trim(), at: new Date().toISOString(),
    review, inputHash: result.inputHash, resultsHash: result.resultsHash,
    captureSummaryHash: input.capture.summaryHash, harnessCommit: input.capture.harnessCommit,
  };
  for (const { entry, png, state } of selected) {
    const file = path.join(images, entry.actualHash + '.png');
    if (lstatSync(file, { throwIfNoEntry: false }))
      assert.equal(sha256(readRegular(directory, `images/${entry.actualHash}.png`)), entry.actualHash);
    else {
      const imageDescriptor = openSync(file, 'wx');
      created.push(file);
      try {
        writeImage(imageDescriptor, png);
      } finally {
        closeSync(imageDescriptor);
      }
    }
    entries.set(entry.id, {
      id: entry.id, pngHash: entry.actualHash, source: state.source,
      contract: entry.contract, approval,
    });
  }
  const untouched = (baseline.manifest?.entries ?? []).filter((entry) => !ids.includes(entry.id));
  assert.ok(isDeepStrictEqual(untouched.map((entry) => entries.get(entry.id)), untouched));
  const manifest = {
    version: 1, set: input.set, previousHash: baseline.hash,
    renderer: input.renderer, entries: [...entries.values()].sort((a, b) => a.id.localeCompare(b.id)),
  };
  return manifest;
}

export function approveComparison({ workspace, review, ids, reviewer, reason }, { writeImage = writeFileSync } = {}) {
  reviewName(workspace);
  reviewName(review);
  requiredText(reviewer, 120, 'Reviewer');
  requiredText(reason, 1000, 'Approval reason');
  assert.ok(Array.isArray(ids), 'An explicit array of story IDs is required');
  assert.ok(ids.length > 0, 'Name story IDs explicitly');
  assert.equal(new Set(ids).size, ids.length, 'Name distinct story IDs explicitly');
  ids.forEach(reviewName);
  const root = reviewPaths(workspace, review).report;
  const input = readJSON(root, 'input.json');
  assert.equal(input.workspace, workspace);
  assert.equal(input.review, review);
  assert.equal(input.coverageHash, currentCoverage().hash, 'Coverage changed; create a new comparison');
  const result = readJSON(root, 'result.json');
  assert.deepEqual(result, completeComparison(root, result.exitCode), 'Comparison evidence changed');
  assert.equal(result.inputHash, sha256(readRegular(root, 'input.json')));
  assert.ok(result.entries.every((entry) => entry.status !== 'error'), 'Comparator errors block approval');
  const selected = selectedApprovals(root, input, result, ids);
  // Serialize approval only; comparisons read a single manifest and immutable images.
  const directory = reviewDirectory(workspace, 'sets', reviewName(input.set));
  const lock = path.join(directory, 'approval.lock');
  const descriptor = openSync(lock, 'wx');
  const created = [];
  const temporary = path.join(directory, `manifest-${randomUUID()}.json`);
  let published = false;
  try {
    const baseline = loadReviewSet(workspace, input.set);
    assert.equal(baseline.hash, input.baselineHash, 'Stale comparison; compare again before approving');
    if (baseline.manifest) assert.deepEqual(baseline.manifest.renderer, input.renderer);
    const manifest = updatedManifest({ directory, workspace, input, result, selected,
      reviewer, reason, review, ids, baseline, created, writeImage });
    writeFileSync(temporary, json(manifest), { flag: 'wx' });
    renameSync(temporary, path.join(directory, 'manifest.json'));
    published = true;
    return { approved: ids, manifestHash: sha256(Buffer.from(json(manifest))), set: input.set };
  } finally {
    if (lstatSync(temporary, { throwIfNoEntry: false })) unlinkSync(temporary);
    if (!published) for (const file of created) unlinkSync(file);
    closeSync(descriptor);
    unlinkSync(lock);
  }
}
