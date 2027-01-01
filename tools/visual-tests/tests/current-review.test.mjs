import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, symlinkSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { loadReviewCapture, assertReviewCoverage, currentCoverage, reviewDirectory, reviewName } from '../lib/current-review.mjs';
import { prepareComparison } from '../lib/current-comparison.mjs';
import { sha256 } from '../lib/current-capture.mjs';
import { reviewFixture } from './current-review-fixture.mjs';

test('review coverage selects all 291 stories and preserves ten explicit exclusions', () => {
  const coverage = currentCoverage();
  assert.equal(coverage.stories.filter((s) => s.decision !== 'excluded').length, 291);
  assert.equal(coverage.stories.filter((s) => s.decision === 'excluded').length, 10);
  for (const id of ['components-dropdown--menu-checkboxes', 'components-input--with-step-buttons',
    'components-input--with-split-step-buttons'])
    assert.equal(coverage.stories.find((s) => s.id === id)?.decision, 'pending');
  const inventory = { entries: coverage.stories.map((s) => ({ id: s.id, excluded: s.decision === 'excluded' })) };
  assert.doesNotThrow(() => assertReviewCoverage(inventory));
  inventory.entries = inventory.entries.filter((s) => s.id !== 'components-dropdown--menu-checkboxes');
  assert.throws(() => assertReviewCoverage(inventory), /selection does not match/);
});
test('unhealthy, incomplete, changed or non-native capture evidence cannot enter review', (t) => {
  const f = reviewFixture(t);
  assert.equal(loadReviewCapture(f.root).inventory.entries.length, 301);
  const file = path.join(f.root, 'summary.json');
  const original = readFileSync(file);
  for (const change of [
    (s) => { s.renderer.architecture = 'arm64'; },
    (s) => { s.renderer.playwright = '0.0.0'; },
    (s) => { s.source.outputHash = '0'.repeat(64); },
    (s) => { s.inventorySHA256 = '0'.repeat(64); },
    (s) => { s.comparison.qualityPassed = false; },
    (s) => { s.runs.pop(); },
    (s) => { s.runs[0].cases[0].sha256 = '0'.repeat(64); },
  ]) {
    const altered = JSON.parse(original);
    change(altered); writeFileSync(file, JSON.stringify(altered));
    assert.throws(() => loadReviewCapture(f.root));
  }
  writeFileSync(file, original);
  const png = path.join(f.root, 'runs/workers-4/repeat-1/candidates', f.selected[0].id + '.png');
  writeFileSync(png, 'corrupted');
  assert.throws(() => loadReviewCapture(f.root));
});
test('symlinked evidence and review output cannot redirect writes', (t) => {
  const f = reviewFixture(t);
  const directory = reviewDirectory(f.workspace);
  symlinkSync(f.root, path.join(directory, 'reports'));
  assert.throws(() => reviewDirectory(f.workspace, 'reports'), /Unsafe/);
  for (const name of ['../outside', '*', 'all/stories', '', 'MixedCase'])
    assert.throws(() => reviewName(name));
  const linked = path.join(f.root, 'linked');
  mkdirSync(linked);
  symlinkSync(path.join(f.root, 'inventory.json'), path.join(linked, 'inventory.json'));
  assert.throws(() => loadReviewCapture(linked), /Symlinked/);
});

test('existing reviewed sets cannot silently change renderer policy', (t) => {
  const f = reviewFixture(t);
  const set = reviewDirectory(f.workspace, 'sets', 'reviewed');
  const file = path.join(set, 'manifest.json');
  writeFileSync(file, JSON.stringify({ version: 1, set: 'reviewed', renderer: {}, entries: [] }));
  assert.throws(() => prepareComparison({ capture: f.root, workspace: f.workspace,
    set: 'reviewed', review: 'policy-change' }), /renderer\/policy upgrades/);
});

test('native build stamps omit captureCommit while all provenance checks remain strict', (t) => {
  const f = reviewFixture(t);
  const summaryFile = path.join(f.root, 'summary.json');
  const inventoryFile = path.join(f.root, 'inventory.json');
  const summaryBytes = readFileSync(summaryFile);
  const inventoryBytes = readFileSync(inventoryFile);
  const original = JSON.parse(summaryBytes);
  assert.deepEqual(Object.keys(original.build.source).sort(),
    ['indexHash', 'outputHash', 'sourceCommit', 'sourceFingerprint', 'version']);
  const loaded = loadReviewCapture(f.root);
  assert.equal(loaded.inventory.source.captureCommit, original.build.source.sourceCommit);
  assert.deepEqual(readFileSync(summaryFile), summaryBytes, 'Preflight must not rewrite evidence');
  assert.deepEqual(readFileSync(inventoryFile), inventoryBytes);
  for (const key of Object.keys(original.build.source)) {
    const altered = JSON.parse(summaryBytes);
    altered.build.source[key] = key === 'version' ? 3 : '0'.repeat(key === 'sourceCommit' ? 40 : 64);
    writeFileSync(summaryFile, JSON.stringify(altered));
    assert.throws(() => loadReviewCapture(f.root), /Build provenance differs/);
    delete altered.build.source[key];
    writeFileSync(summaryFile, JSON.stringify(altered));
    assert.throws(() => loadReviewCapture(f.root), /Build provenance differs/);
  }
  for (const change of [
    (s) => { delete s.build; },
    (s) => { s.build.source.captureCommit = s.source.sourceCommit; },
    (s) => { s.build.source.unexpected = true; },
  ]) {
    const altered = JSON.parse(summaryBytes);
    change(altered); writeFileSync(summaryFile, JSON.stringify(altered));
    assert.throws(() => loadReviewCapture(f.root), /Build provenance differs/);
  }
  for (const captureCommit of [undefined, 'f'.repeat(40)]) {
    const inventory = JSON.parse(inventoryBytes);
    const summary = JSON.parse(summaryBytes);
    inventory.source.captureCommit = captureCommit;
    summary.source.captureCommit = captureCommit;
    const bytes = JSON.stringify(inventory);
    summary.inventorySHA256 = sha256(bytes);
    writeFileSync(inventoryFile, bytes);
    writeFileSync(summaryFile, JSON.stringify(summary));
    assert.throws(() => loadReviewCapture(f.root), 'Missing/mismatched captureCommit must still fail');
  }
});
