import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { currentSelection, sha256 } from './current-capture.mjs';
import { pixelComparison } from './current-pixels.mjs';
import {
  json, reviewDirectory, reviewName, readRegular, readJSON, currentCoverage,
  loadReviewCapture, loadReviewSet, rendererContract, storyContract,
} from './current-review.mjs';

export function prepareComparison({ capture: directory, workspace, set, review, workers = '4', repetition = '1' }) {
  for (const value of [workspace, set, review]) reviewName(value);
  const capture = loadReviewCapture(directory, workers, repetition);
  const baseline = loadReviewSet(workspace, set);
  const renderer = rendererContract(capture);
  const selection = currentSelection(capture.inventory);
  if (baseline.manifest) {
    assert.deepEqual(baseline.manifest.renderer, renderer, 'Review renderer/policy upgrades separately');
    const ids = new Set(selection.map((e) => e.id));
    assert.ok(baseline.manifest.entries.every((e) => ids.has(e.id)), 'Review removed baseline coverage separately');
  }
  const root = path.join(reviewDirectory(workspace, 'reports'), review);
  mkdirSync(root); // A report cannot overwrite evidence from an earlier review.
  for (const name of ['actual', 'expected', 'states', 'outcomes']) mkdirSync(path.join(root, name));
  const entries = selection.map((entry) => {
    const actual = readRegular(capture.directory, `candidates/${entry.id}.png`);
    const state = readJSON(capture.directory, `candidates/${entry.id}.json`);
    const proof = capture.summary.runs.find((run) => run.workers === Number(workers)
      && run.repetition === Number(repetition)).cases.find((item) => item.id === entry.id);
    assert.equal(sha256(actual), proof.sha256, 'Candidate changed after verification');
    assert.equal(state.png.sha256, proof.sha256);
    assert.deepEqual(state.effectiveState, proof.effectiveState);
    assert.deepEqual(state.source, capture.inventory.source);
    const expected = baseline.manifest?.entries.find((e) => e.id === entry.id) ?? null;
    writeFileSync(path.join(root, 'actual', entry.id + '.png'), actual, { flag: 'wx' });
    writeFileSync(path.join(root, 'states', entry.id + '.json'), json(state), { flag: 'wx' });
    if (expected)
      writeFileSync(path.join(root, 'expected', entry.id + '.png'),
        readRegular(baseline.root, `images/${expected.pngHash}.png`), { flag: 'wx' });
    const contract = storyContract(entry, state);
    return {
      id: entry.id, name: entry.name, actualHash: sha256(actual),
      stateHash: sha256(readRegular(root, `states/${entry.id}.json`)),
      contract, expected,
      stateChanged: Boolean(expected && !isDeepStrictEqual(expected.contract, contract)),
    };
  });
  const input = {
    version: 1, comparison: pixelComparison, workspace, set, review, coverageHash: currentCoverage().hash,
    baselineHash: baseline.hash, renderer, entries,
    capture: {
      source: capture.inventory.source, harnessCommit: capture.summary.harnessCommit,
      summaryHash: capture.summaryHash, workers: Number(workers), repetition: Number(repetition),
      healthyRuns: capture.summary.runs.length,
    },
  };
  writeFileSync(path.join(root, 'input.json'), json(input), { flag: 'wx' });
  return { root, input };
}
function flatten(suites) {
  return suites.flatMap((suite) => [...(suite.specs ?? []), ...flatten(suite.suites ?? [])]);
}
function outcomeStatus(outcome) {
  if (outcome.pixels === 'error') return 'error';
  if (outcome.pixels === 'missing') return 'missing';
  if (outcome.pixels === 'different') return 'changed';
  return outcome.stateChanged ? 'state-changed' : 'unchanged';
}
function assertDiffEvidence(root, entry, outcome, result, config) {
  assert.ok(outcome.diff, 'Missing pixel diff');
  const attachment = result.attachments.find((a) => a.name === entry.id + '-diff.png');
  assert.ok(attachment && path.isAbsolute(attachment.path));
  assert.equal(config.projects?.length, 1, 'Expected one comparison project');
  assert.equal(config.projects[0].name, 'images');
  const artifactRoot = config.projects[0].outputDir;
  assert.ok(path.isAbsolute(artifactRoot), 'Missing recorded artifact root');
  const relative = path.relative(artifactRoot, attachment.path);
  assert.ok(relative && !relative.startsWith('..') && !path.isAbsolute(relative), 'Diff escapes artifact root');
  assert.equal(path.resolve(root, 'artifacts', relative), path.resolve(root, outcome.diff));
  readRegular(root, outcome.diff);
}
export function completeComparison(root, exitCode) {
  const input = readJSON(root, 'input.json');
  assert.equal(input.comparison, pixelComparison, 'Create a new comparison with the exact-pixel policy');
  const results = readJSON(root, 'visual/results/results.json');
  const specs = flatten(results.suites ?? []);
  assert.deepEqual(specs.map((s) => s.title), ['current-source-image-comparison']);
  assert.equal(specs[0].tests.length, 1);
  assert.equal(specs[0].tests[0].results.length, 1, 'Comparison must not retry');
  const result = specs[0].tests[0].results[0];
  assert.equal(result.retry, 0);
  assert.equal(results.stats.skipped, 0);
  assert.equal(results.stats.flaky, 0);
  assert.equal(results.errors?.length ?? 0, 0);
  const entries = input.entries.map((entry) => {
    assert.equal(sha256(readRegular(root, `actual/${entry.id}.png`)), entry.actualHash);
    assert.equal(sha256(readRegular(root, `states/${entry.id}.json`)), entry.stateHash);
    if (entry.expected)
      assert.equal(sha256(readRegular(root, `expected/${entry.id}.png`)), entry.expected.pngHash);
    const outcome = readJSON(root, `outcomes/${entry.id}.json`);
    assert.equal(outcome.id, entry.id);
    assert.ok(['same', 'different', 'missing', 'error'].includes(outcome.pixels));
    assert.equal(outcome.stateChanged, entry.stateChanged);
    if (outcome.pixels === 'missing') assert.equal(entry.expected, null);
    else if (outcome.pixels !== 'error') assert.ok(entry.expected);
    if (outcome.pixels === 'different') {
      assertDiffEvidence(root, entry, outcome, result, results.config);
    }
    return { id: entry.id, status: outcomeStatus(outcome), ...outcome,
      diffHash: outcome.diff ? sha256(readRegular(root, outcome.diff)) : null };
  });
  assert.equal(result.status, entries.every((e) => e.status === 'unchanged') ? 'passed' : 'failed');
  assert.equal(exitCode, entries.every((e) => e.status === 'unchanged') ? 0 : 1, 'Unexpected comparator exit');
  return {
    version: 1, inputHash: sha256(readRegular(root, 'input.json')),
    resultsHash: sha256(readRegular(root, 'visual/results/results.json')),
    exitCode, passed: exitCode === 0, entries,
  };
}
const html = (value) => String(value).replace(/[&<>"']/g,
  (c) => ({ 38: '&amp;', 60: '&lt;', 62: '&gt;', 34: '&quot;', 39: '&#39;' })[c.charCodeAt(0)]);
export function comparisonHTML(input, result) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Current-source comparison</title>
<h1>Current-source comparison</h1>
<p>Source: ${html(input.capture.source.sourceCommit)}. Reviewed set: ${html(input.set)}.</p>
<p>${result.entries.length} selected stories; passed: ${result.passed}. Missing baselines and state changes fail.</p>
<p>Decoded RGBA comparison (including anti-aliased edges); allowed differing pixels: 0. Candidates are not approved automatically.</p>
<p><a href="visual/reports/index.html">Playwright expected/actual/diff report</a> ·
<a href="input.json">Source, policy, state and approval provenance</a> · <a href="result.json">Outcomes</a></p>
<ul>${result.entries.map((e) => `<li>${html(e.id)}: ${html(e.status)}
<a href="actual/${e.id}.png">Actual</a> <a href="states/${e.id}.json">Capture state</a>
${input.entries.find((i) => i.id === e.id).expected ? `<a href="expected/${e.id}.png">Expected</a>` : ''}
${e.diff ? `<a href="${html(e.diff)}">Diff</a>` : ''}</li>`).join('')}</ul></html>`;
}
export function writeComparison(root, exitCode) {
  const input = readJSON(root, 'input.json');
  const result = completeComparison(root, exitCode);
  writeFileSync(path.join(root, 'result.json'), json(result), { flag: 'wx' });
  writeFileSync(path.join(root, 'index.html'), comparisonHTML(input, result), { flag: 'wx' });
  return result;
}
