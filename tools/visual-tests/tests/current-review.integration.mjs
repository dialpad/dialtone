import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, existsSync, symlinkSync, unlinkSync, fstatSync, cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { reviewPaths, loadReviewSet, json } from '../lib/current-review.mjs';
import { approveComparison } from '../lib/current-approval.mjs';
import { reviewFixture } from './current-review-fixture.mjs';

const harness = fileURLToPath(new URL('..', import.meta.url));
test('all 291 images support explicit approval, strict diffs, selective update and restoration', { timeout: 180_000 }, (t) => {
  const f = reviewFixture(t);
  const target = f.selected[0].id;
  const second = f.selected[1].id;
  const set = 'reviewed';
  function command(args, expected) {
    const result = spawnSync(process.execPath, ['scripts/run-current-review.mjs', ...args, '--workspace', f.workspace],
      { cwd: harness, encoding: 'utf8', timeout: 60_000, maxBuffer: 16 * 1024 * 1024,
        env: { ...process.env, CI: '1' } });
    assert.equal(result.status, expected, result.stderr + result.stdout.slice(-4000));
    return result;
  }
  function compare(review, expected) {
    command(['compare', '--capture', f.root, '--set', set, '--review', review], expected);
    const root = reviewPaths(f.workspace, review).report;
    assert.ok(existsSync(path.join(root, 'index.html')));
    assert.ok(existsSync(path.join(root, 'visual/reports/index.html')));
    return { root, result: JSON.parse(readFileSync(path.join(root, 'result.json'))) };
  }
  function approve(review, ids) {
    const file = path.join(f.root, 'selected.json');
    writeFileSync(file, json(ids));
    command(['update', '--review', review, '--ids-file', file,
      '--reviewer', 'fixture-reviewer', '--reason', 'Disposable test fixture approval'], 0);
    return loadReviewSet(f.workspace, set);
  }
  const initial = compare('initial', 1);
  assert.equal(initial.result.entries.filter((e) => e.status === 'missing').length, 291);
  assert.deepEqual(readdirSync(path.join(initial.root, 'expected')), [], 'Comparison must not write missing expected images');
  const partial = approve('initial', [target, second]);
  assert.equal(partial.manifest.entries.length, 2, 'Approval must not import unselected candidates');
  const staleHash = partial.hash;
  assert.throws(() => approveComparison({ workspace: f.workspace, review: 'initial', ids: [f.selected[2].id],
    reviewer: 'fixture', reason: 'Stale report cannot approve' }), /Stale comparison/);
  assert.equal(loadReviewSet(f.workspace, set).hash, staleHash);
  const partialReport = compare('partial', 1);
  assert.equal(partialReport.result.entries.filter((e) => e.status === 'unchanged').length, 2);
  const full = approve('partial', f.selected.slice(2).map((e) => e.id));
  assert.equal(full.manifest.entries.length, 291);
  const originalHashes = full.manifest.entries.map((e) => [e.id, e.pngHash]);
  assert.equal(compare('unchanged', 0).result.entries.filter((e) => e.status === 'unchanged').length, 291);
  f.save(target, null, 'edge');
  const mismatch = compare('regression', 1);
  assert.equal(mismatch.result.entries.filter((e) => e.status === 'changed').length, 1,
    'One changed anti-aliased edge pixel must be detected');
  assert.equal(mismatch.result.entries.find((e) => e.id === target).count, 1);
  assert.equal(mismatch.result.entries.filter((e) => e.status === 'unchanged').length, 290);
  assert.ok(existsSync(path.join(mismatch.root, mismatch.result.entries.find((e) => e.id === target).diff)));
  const diffPath = path.join(mismatch.root, mismatch.result.entries.find((e) => e.id === target).diff);
  const diffBytes = readFileSync(diffPath);
  writeFileSync(diffPath, 'changed diff');
  assert.throws(() => approveComparison({ workspace: f.workspace, review: 'regression', ids: [target],
    reviewer: 'fixture', reason: 'Changed diff evidence cannot be approved' }), /evidence changed/);
  writeFileSync(diffPath, diffBytes);
  const inputPath = path.join(mismatch.root, 'actual', target + '.png');
  const actual = readFileSync(inputPath);
  writeFileSync(inputPath, 'tampered');
  assert.throws(() => approveComparison({ workspace: f.workspace, review: 'regression', ids: [target],
    reviewer: 'fixture', reason: 'Tampering cannot be approved' }));
  writeFileSync(inputPath, actual);
  for (const ids of [[target, target], ['*'], ['unknown-story']])
    assert.throws(() => approveComparison({ workspace: f.workspace, review: 'regression', ids,
      reviewer: 'fixture', reason: 'Invalid selection' }));
  const locked = path.join(full.root, 'approval.lock');
  writeFileSync(locked, 'another author');
  assert.throws(() => approveComparison({ workspace: f.workspace, review: 'regression', ids: [target],
    reviewer: 'fixture', reason: 'Concurrent approval' }), /EEXIST/);
  unlinkSync(locked);
  let failedDescriptor;
  const failingWrite = (descriptor, bytes) => {
    failedDescriptor = descriptor;
    writeFileSync(descriptor, bytes.subarray(0, 24));
    throw new Error('ENOSPC: simulated partial image write');
  };
  assert.throws(() => approveComparison({ workspace: f.workspace, review: 'regression', ids: [target],
    reviewer: 'fixture', reason: 'Failed writes must roll back' }, { writeImage: failingWrite }), /ENOSPC/);
  assert.throws(() => fstatSync(failedDescriptor), { code: 'EBADF' });
  assert.equal(loadReviewSet(f.workspace, set).hash, full.hash);
  const candidateHash = JSON.parse(readFileSync(path.join(mismatch.root, 'input.json')))
    .entries.find((e) => e.id === target).actualHash;
  assert.ok(!existsSync(path.join(full.root, 'images', candidateHash + '.png')));
  assert.ok(!existsSync(locked));
  // Restore the complete workspace into a different checkout path without rewriting evidence.
  const relocated = path.join(f.root, 'relocated/tools/visual-tests');
  cpSync(path.join(harness, 'lib'), path.join(relocated, 'lib'), { recursive: true });
  for (const file of ['coverage.json', 'package.json']) cpSync(path.join(harness, file), path.join(relocated, file));
  symlinkSync(path.join(harness, 'node_modules'), path.join(relocated, 'node_modules'));
  cpSync(reviewPaths(f.workspace, 'regression').root,
    path.join(relocated, 'test-output/current-review', f.workspace), { recursive: true });
  const call = JSON.stringify({ workspace: f.workspace, review: 'regression', ids: [target],
    reviewer: 'fixture', reason: 'Approve intact relocated evidence' });
  execFileSync(process.execPath, ['--input-type=module', '-e',
    `import { approveComparison } from './lib/current-approval.mjs'; approveComparison(${call});`],
  { cwd: relocated, stdio: 'pipe' });
  assert.equal(loadReviewSet(f.workspace, set).hash, full.hash, 'Relocated approval must not alter the original set');
  const updated = approve('regression', [target]);
  for (const entry of full.manifest.entries)
    if (entry.id !== target) assert.deepEqual(updated.manifest.entries.find((e) => e.id === entry.id), entry);
  assert.equal(compare('updated', 0).result.entries.filter((e) => e.status === 'unchanged').length, 291);
  f.save();
  assert.equal(compare('restore-review', 1).result.entries.filter((e) => e.status === 'changed').length, 1);
  const restored = approve('restore-review', [target]);
  assert.deepEqual(restored.manifest.entries.map((e) => [e.id, e.pngHash]), originalHashes);
  assert.equal(compare('restored', 0).result.entries.filter((e) => e.status === 'unchanged').length, 291);
  f.save(null, target);
  const stateChange = compare('state-change', 1);
  assert.equal(stateChange.result.entries.filter((e) => e.status === 'state-changed').length, 1);
  // State-only changes need the same explicit review and never pass on matching pixels.
  approve('state-change', [target]);
  assert.equal(compare('state-updated', 0).result.entries.filter((e) => e.status === 'unchanged').length, 291);
  const images = path.join(restored.root, 'images');
  const pngName = loadReviewSet(f.workspace, set).manifest.entries[0].pngHash + '.png';
  const originalFile = readFileSync(path.join(images, pngName));
  unlinkSync(path.join(images, pngName));
  symlinkSync(path.join(f.root, 'selected.json'), path.join(images, pngName));
  assert.throws(() => loadReviewSet(f.workspace, set), /Symlinked/);
  unlinkSync(path.join(images, pngName));
  writeFileSync(path.join(images, pngName), originalFile);
});
