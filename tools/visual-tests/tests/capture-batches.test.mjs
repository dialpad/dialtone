import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCaptureBatch, assertRegressionBatch } from '../lib/capture-batches.mjs';

const read = (file) => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));

test('the pilot selection retains all 45 reviewed capture names', () => {
  const captures = readCaptureBatch('pilot');
  assert.deepEqual(captures, read('pilot.json'));
  const names = captures.flatMap((c) => (c.overlays ?? [null]).map((o) => o ? c.id + '--' + o.name : c.id));
  const references = read('baseline-review.json').stories.flatMap((s) => s.snapshots ?? [s]);
  assert.equal(names.length, 45);
  assert.deepEqual(names.map((name) => name + '-chromium.png').sort(),
    references.map((r) => r.baseline.split('/').at(-1)).sort());
});

test('the Avatar Group batch selects the same six reviewed stories as the full pilot without overriding screenshot args', () => {
  const reviewed = read('coverage.json').stories.filter((s) => s.id.startsWith('components-avatar-group--'));
  const captures = readCaptureBatch('avatar-group');
  assert.equal(reviewed.length, 6);
  assert.equal(captures.length, 6);
  assert.equal(new Set(captures.map((c) => c.id)).size, 6);
  assert.deepEqual(captures.map((c) => c.id).sort(), reviewed.map((s) => s.id).sort());
  for (const story of reviewed) {
    const capture = captures.find((c) => c.id === story.id);
    assert.equal(story.decision, 'pilot');
    assert.deepEqual(capture, readCaptureBatch('pilot').find((c) => c.id === story.id));
    assert.deepEqual(capture.args ?? {}, story.args);
    assert.deepEqual(story.globals, {});
    assert.equal(capture.clock, 'native');
    assert.ok(capture.visibleCount > 0);
  }
});

test('the Badge candidate batch covers exactly four pending stories without promoting coverage or overriding screenshot args', () => {
  const pending = read('coverage.json').stories.filter((s) => s.id.startsWith('components-badge--'));
  const captures = readCaptureBatch('badge');
  assert.equal(pending.length, 4);
  assert.equal(captures.length, 4);
  assert.equal(new Set(captures.map((c) => c.id)).size, 4);
  assert.deepEqual(captures.map((c) => c.id).sort(), pending.map((s) => s.id).sort());
  for (const story of pending) {
    const capture = captures.find((c) => c.id === story.id);
    assert.equal(story.decision, 'pending');
    assert.equal(readCaptureBatch('pilot').some((c) => c.id === story.id), false);
    assert.deepEqual(capture.args ?? {}, story.args);
    assert.deepEqual(story.globals, {});
    assert.equal(capture.visible, '[data-qa="dt-badge"]');
    assert.ok(capture.visibleCount > 0);
  }
});

test('unknown batches cannot select arbitrary files or inherit object properties', () => {
  for (const batch of ['../pilot.json', '/tmp/captures.json', '__proto__', 'constructor', 'future-batch']) {
    assert.throws(() => readCaptureBatch(batch), /Unknown visual capture batch/);
  }
});

test('the regression self-test refuses a migration batch before capture begins', () => {
  assert.doesNotThrow(() => assertRegressionBatch('pilot'));
  for (const batch of ['avatar-group', 'badge']) {
    assert.throws(() => assertRegressionBatch(batch), /requires the reviewed pilot/);
  }
  assert.throws(() => assertRegressionBatch('../pilot.json'), /requires the reviewed pilot/);
});

test('an absent environment selection defaults to the pilot and the self-test rejects an opted-in batch', (t) => {
  const previous = process.env.VISUAL_CAPTURE_BATCH;
  t.after(() => {
    if (previous === undefined) delete process.env.VISUAL_CAPTURE_BATCH;
    else process.env.VISUAL_CAPTURE_BATCH = previous;
  });
  delete process.env.VISUAL_CAPTURE_BATCH;
  assert.deepEqual(readCaptureBatch(), read('pilot.json'));
  assert.doesNotThrow(() => assertRegressionBatch());
  for (const batch of ['avatar-group', 'badge']) {
    process.env.VISUAL_CAPTURE_BATCH = batch;
    assert.deepEqual(readCaptureBatch(), read('batches/' + batch + '.json'));
    assert.throws(() => assertRegressionBatch(), /requires the reviewed pilot/);
  }
});

test('manual dispatch refuses an older source without batch support instead of silently capturing the pilot', (t) => {
  const workflow = readFileSync(new URL('../../../.github/workflows/visual_goblin_pilot.yml', import.meta.url), 'utf8');
  const script = workflow.match(/- name: Verify capture batch support[\s\S]*?run: \|\n([\s\S]*?)\n {6}- name:/)?.[1]
    .split('\n').map((line) => line.replace(/^ {10}/, '')).join('\n');
  assert.ok(script);
  const oldSource = mkdtempSync(path.join(tmpdir(), 'visual-batch-source-'));
  t.after(() => rmSync(oldSource, { recursive: true, force: true }));
  const current = fileURLToPath(new URL('../../../', import.meta.url));
  const run = (cwd, batch) => spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
    cwd, encoding: 'utf8', env: { ...process.env, VISUAL_CAPTURE_BATCH: batch },
  });
  assert.equal(run(oldSource, 'pilot').status, 0);
  for (const batch of ['avatar-group', 'badge']) {
    assert.notEqual(run(oldSource, batch).status, 0);
    assert.equal(run(current, batch).status, 0);
  }
  assert.notEqual(run(current, '../pilot.json').status, 0);
});
