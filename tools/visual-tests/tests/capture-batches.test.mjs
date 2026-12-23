import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCaptureBatch, assertRegressionBatch } from '../lib/capture-batches.mjs';

const read = (file) => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));

test('the pilot selection retains all 162 reviewed capture names', () => {
  const captures = readCaptureBatch('pilot');
  assert.deepEqual(captures, read('pilot.json'));
  const names = captures.flatMap((c) => (c.overlays ?? [null]).map((o) => o ? c.id + '--' + o.name : c.id));
  const references = read('baseline-review.json').stories.flatMap((s) => s.snapshots ?? [s]);
  assert.equal(names.length, 162);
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

test('the Badge subset selects the same four reviewed stories as the full pilot without overriding screenshot args', () => {
  const reviewed = read('coverage.json').stories.filter((s) => s.id.startsWith('components-badge--'));
  const captures = readCaptureBatch('badge');
  assert.equal(reviewed.length, 4);
  assert.equal(captures.length, 4);
  assert.equal(new Set(captures.map((c) => c.id)).size, 4);
  assert.deepEqual(captures.map((c) => c.id).sort(), reviewed.map((s) => s.id).sort());
  for (const story of reviewed) {
    const capture = captures.find((c) => c.id === story.id);
    assert.equal(story.decision, 'pilot');
    assert.deepEqual(capture, readCaptureBatch('pilot').find((c) => c.id === story.id));
    assert.deepEqual(capture.args ?? {}, story.args);
    assert.deepEqual(story.globals, {});
    assert.equal(capture.visible, '[data-qa="dt-badge"]');
    assert.ok(capture.visibleCount > 0);
  }
});

test('the core component subset preserves all 20 accepted selections in the full pilot', () => {
  const captures = readCaptureBatch('core-components');
  const stories = read('coverage.json').stories;
  const pilot = readCaptureBatch('pilot');
  const expected = stories.filter((s) => s.decision === 'pilot' && [
    'components-banner--', 'components-button--', 'components-breadcrumbs--',
    'components-link--', 'components-icon--',
  ].some((prefix) => s.id.startsWith(prefix)) && ![
    'components-button--variants', 'components-icon--variants',
  ].includes(s.id));
  assert.equal(captures.length, 20);
  assert.equal(new Set(captures.map((c) => c.id)).size, 20);
  assert.deepEqual(captures.map((c) => c.id).sort(), expected.map((s) => s.id).sort());
  for (const capture of captures) {
    const story = stories.find((s) => s.id === capture.id);
    assert.equal(story.decision, 'pilot');
    assert.deepEqual(capture.args ?? {}, story.args);
    assert.deepEqual(story.globals, {});
    assert.deepEqual(capture, pilot.find((c) => c.id === capture.id));
    assert.ok(capture.visibleCount > 0);
    for (const check of capture.checks ?? []) {
      assert.ok(Number.isInteger(check.count) && check.count >= 0);
      if (Array.isArray(check.text)) assert.equal(check.text.length, check.count);
    }
  }
});

test('the forms and content batch retains 93 reviewed states and one deferred GIF candidate', () => {
  const families = {
    box: 6, 'button-group': 1, card: 5, checkbox: 2, 'checkbox-group': 2, chip: 2,
    'choice-card': 7, collapsible: 1, 'description-list': 4, 'empty-state': 2,
    illustration: 1, 'image-viewer': 2, input: 17, 'input-group': 2, 'item-layout': 1,
    'keyboard-shortcut': 2, 'list-item': 3, 'list-item-group': 1, 'mode-island': 3,
    notice: 7, pagination: 2, presence: 2, radio: 2, 'radio-group': 2, skeleton: 2,
    stack: 4, text: 2, 'text-list': 2, toggle: 2, 'validation-messages': 3,
  };
  const deferred = ['components-text--slide', 'components-validation-messages--interactive-form'];
  const family = (id) => id.split('--')[0].replace('components-', '');
  const stories = read('coverage.json').stories;
  const expected = stories.filter((s) => Object.hasOwn(families, family(s.id)) && !deferred.includes(s.id));
  const captures = readCaptureBatch('forms-and-content');
  const pilot = readCaptureBatch('pilot');
  const deferredGif = 'components-image-viewer--variants';
  const decisions = read('baseline-review.json').forms_and_content_review;
  assert.equal(decisions.accepted_references, 93);
  assert.deepEqual(decisions.deferred_candidates.map((s) => s.story), [deferredGif]);
  assert.equal(captures.length, 94);
  assert.equal(new Set(captures.map((c) => c.id)).size, 94);
  assert.deepEqual(captures.map((c) => c.id).sort(), expected.map((s) => s.id).sort());
  for (const [name, count] of Object.entries(families)) {
    assert.equal(captures.filter((c) => family(c.id) === name).length, count, name);
  }
  for (const capture of captures) {
    const story = stories.find((s) => s.id === capture.id);
    if (capture.id === deferredGif) {
      assert.equal(story.decision, 'pending');
      assert.ok(!pilot.some((c) => c.id === capture.id));
    } else {
      assert.equal(story.decision, 'pilot');
      assert.deepEqual(capture, pilot.find((c) => c.id === capture.id));
    }
    assert.deepEqual(capture.args ?? {}, story.args);
    assert.deepEqual(story.globals, {});
    assert.ok(Number.isInteger(capture.visibleCount) && capture.visibleCount > 0);
    assert.ok(capture.checks.length > 0);
    assert.equal(existsSync(new URL('../e2e/pilot.visual.spec.ts-snapshots/' + capture.id + '-chromium.png', import.meta.url)), capture.id !== deferredGif);
    capture.checks.forEach((check) => {
      assert.ok(Number.isInteger(check.count) && check.count >= 0);
      if (Array.isArray(check.text)) assert.equal(check.text.length, check.count);
    });
  }
});

test('unknown batches cannot select arbitrary files or inherit object properties', () => {
  for (const batch of ['../pilot.json', '/tmp/captures.json', '__proto__', 'constructor', 'future-batch']) {
    assert.throws(() => readCaptureBatch(batch), /Unknown visual capture batch/);
  }
});

test('the regression self-test refuses a migration batch before capture begins', () => {
  assert.doesNotThrow(() => assertRegressionBatch('pilot'));
  for (const batch of ['avatar-group', 'badge', 'core-components', 'forms-and-content']) {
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
  for (const batch of ['avatar-group', 'badge', 'core-components', 'forms-and-content']) {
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
  for (const batch of ['avatar-group', 'badge', 'core-components', 'forms-and-content']) {
    assert.notEqual(run(oldSource, batch).status, 0);
    assert.equal(run(current, batch).status, 0);
  }
  assert.notEqual(run(current, '../pilot.json').status, 0);
});
