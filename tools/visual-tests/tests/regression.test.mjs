import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, existsSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  hashBytes, originalHashes, regressionPaths, regressionTarget, runRegressionCycle,
} from '../lib/regression.mjs';

const pilot = JSON.parse(readFileSync(new URL('../pilot.json', import.meta.url), 'utf8'));
const names = pilot.flatMap((c) => (c.overlays ?? [null]).map((o) => o ? c.id + '--' + o.name : c.id));
const png = (tag) => {
  const bytes = Buffer.alloc(40, tag);
  Buffer.from('89504e470d0a1a0a', 'hex').copy(bytes);
  bytes.writeUInt32BE(1280, 16);
  bytes.writeUInt32BE(720, 20);
  return bytes;
};
const initial = png(1);
const changed = png(2);

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'visual-regression-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const baselines = path.join(root, 'e2e/pilot.visual.spec.ts-snapshots');
  mkdirSync(baselines, { recursive: true });
  mkdirSync(path.join(root, 'fixtures'));
  writeFileSync(path.join(root, 'fixtures/external-assets.json'), '{}');
  writeFileSync(path.join(root, 'capture.css'), '/* original capture CSS */');
  writeFileSync(path.join(root, 'playwright.visual.config.ts'), 'export default {};');
  writeFileSync(path.join(root, 'pilot.json'), JSON.stringify(pilot));
  const stories = names.map((name) => {
    const baseline = 'e2e/pilot.visual.spec.ts-snapshots/' + name + '-chromium.png';
    writeFileSync(path.join(root, baseline), initial);
    return { baseline, candidate_sha256: hashBytes(initial) };
  });
  writeFileSync(path.join(root, 'baseline-review.json'), JSON.stringify({ stories }));
  return root;
}

function report(phase, selection, failing = false) {
  return {
    config: { updateSnapshots: phase === 'update' ? 'all' : 'none' },
    errors: [],
    stats: { expected: failing ? 0 : selection.length, unexpected: failing ? 1 : 0, skipped: 0, flaky: 0 },
    suites: [{ specs: selection.map((title) => ({
      title, ok: !failing,
      tests: [{
        expectedStatus: 'passed',
        results: [{
          status: failing ? 'failed' : 'passed', retry: 0, errors: [],
          ...(failing ? {
            error: { message: 'expect(page).toHaveScreenshot failed: 20 pixels are different.' },
            errors: [{ message: 'expect(page).toHaveScreenshot failed: 20 pixels are different.' }],
          } : {}),
          attachments: [],
        }],
      }],
    })) }],
  };
}

function mismatchArtifacts(context, result, target) {
  assert.match(readFileSync(context.style, 'utf8'), /outline: 4px solid red/);
  const data = path.join(context.report, 'data');
  mkdirSync(data, { recursive: true });
  writeFileSync(path.join(context.report, 'index.html'), '<html></html>');
  const attachments = result.suites[0].specs[0].tests[0].results[0].attachments;
  for (const [kind, bytes] of [['expected', initial], ['actual', changed], ['diff', png(3)]]) {
    const file = kind === 'expected' ? target : path.join(context.phase, kind + '.png');
    if (kind !== 'expected') writeFileSync(file, bytes);
    writeFileSync(path.join(data, kind + '.png'), bytes);
    attachments.push({ name: regressionTarget + '-' + kind + '.png', contentType: 'image/png', path: file });
  }
}

function simulatedPhase(context) {
  const negative = context.name === 'regression';
  const result = report(context.name, context.name === 'restored' ? names : [regressionTarget], negative);
  const target = path.join(context.baselines, regressionTarget + '-chromium.png');
  if (negative) {
    mismatchArtifacts(context, result, target);
  }
  if (context.name === 'update') writeFileSync(target, changed);
  if (context.name === 'restored') {
    assert.equal(readFileSync(context.style, 'utf8'), '/* original capture CSS */');
    assert.deepEqual(readFileSync(target), initial);
  }
  return { status: negative ? 1 : 0, report: result };
}

function summaries(root) {
  const parent = path.join(root, 'test-output/regression-validation');
  return readdirSync(parent).map((id) => JSON.parse(readFileSync(path.join(parent, id, 'summary.json'), 'utf8')));
}

test('cycle accepts only a real mismatch, one temporary update and a restored 162-case pass', (t) => {
  const root = fixture(t);
  const before = originalHashes(root);
  const visited = [];
  const summary = runRegressionCycle({
    harness: root, metadata: { ci: 'true' },
    runPhase: (phase) => { visited.push(phase.name); return simulatedPhase(phase); },
  });
  assert.deepEqual(visited, ['control', 'regression', 'update', 'confirm-update', 'restored']);
  assert.equal(summary.status, 'passed');
  assert.equal(summary.originalsUnchanged, true);
  assert.equal(summary.workspaceRemoved, true);
  assert.equal(summary.copiedBaselinesRestored, true);
  assert.notEqual(summary.updatedBaseline.sha256, hashBytes(initial));
  assert.deepEqual(originalHashes(root), before);
  const directory = path.join(root, 'test-output/regression-validation');
  const run = path.join(directory, readdirSync(directory)[0]);
  for (const value of Object.values(summary.regressionEvidence)) {
    assert.equal(hashBytes(readFileSync(path.join(run, value.path))), value.sha256);
  }
  assert.equal(existsSync(path.join(run, 'workspace')), false);
  assert.equal(summary.phases.at(-1).stats.expected, 162);
});

for (const [label, phase, mutate] of [
  ['unexpected green regression', 'regression', (r) => {
    r.status = 0; r.report = report('regression', [regressionTarget]);
  }],
  ['unrelated browser or asset failure', 'regression', (r) => {
    r.report.suites[0].specs[0].tests[0].results[0].error.message = 'Font readiness failed';
  }],
  ['a secondary teardown error', 'regression', (r) => {
    r.report.suites[0].specs[0].tests[0].results[0].errors.push({ message: 'teardown failed' });
  }],
  ['missing diff evidence', 'regression', (r) => {
    r.report.suites[0].specs[0].tests[0].results[0].attachments.pop();
  }],
  ['a skipped restored comparison', 'restored', (r) => { r.report.stats.skipped = 1; }],
  ['a flaky restored comparison', 'restored', (r) => { r.report.stats.flaky = 1; }],
  ['a retried comparison', 'confirm-update', (r) => {
    r.report.suites[0].specs[0].tests[0].results.push(r.report.suites[0].specs[0].tests[0].results[0]);
  }],
  ['wrong test selection', 'restored', (r) => { r.report.suites[0].specs.pop(); }],
  ['snapshot updates in a comparison phase', 'control', (r) => { r.report.config.updateSnapshots = 'all'; }],
]) {
  test('cycle rejects ' + label + ' and always removes its workspace', (t) => {
    const root = fixture(t);
    const before = originalHashes(root);
    assert.throws(() => runRegressionCycle({
      harness: root, metadata: {},
      runPhase: (context) => {
        const result = simulatedPhase(context);
        if (context.name === phase) mutate(result);
        return result;
      },
    }), /Regression validation failed/);
    const summary = summaries(root)[0];
    assert.equal(summary.status, 'failed');
    assert.equal(summary.workspaceRemoved, true);
    assert.deepEqual(originalHashes(root), before);
  });
}

test('an extra baseline update is rejected while the canonical directory stays untouched', (t) => {
  const root = fixture(t);
  const before = originalHashes(root);
  assert.throws(() => runRegressionCycle({
    harness: root, metadata: {},
    runPhase: (phase) => {
      const r = simulatedPhase(phase);
      if (phase.name === 'update') writeFileSync(path.join(phase.baselines, names[0] + '-chromium.png'), changed);
      return r;
    },
  }), /Regression validation failed/);
  assert.deepEqual(originalHashes(root), before);
  assert.equal(summaries(root)[0].workspaceRemoved, true);
});

test('an interrupted phase cannot leave the disposable workspace or accept validation', (t) => {
  const root = fixture(t);
  const before = originalHashes(root);
  assert.throws(() => runRegressionCycle({
    harness: root, metadata: {},
    runPhase: (phase) => {
      if (phase.name === 'update') throw new Error('interrupted');
      return simulatedPhase(phase);
    },
  }), /Regression validation failed/);
  assert.deepEqual(originalHashes(root), before);
  assert.equal(summaries(root)[0].status, 'failed');
  assert.equal(summaries(root)[0].workspaceRemoved, true);
});

test('unreviewed canonical bytes are refused before launching any comparison', (t) => {
  const root = fixture(t);
  writeFileSync(path.join(root, 'e2e/pilot.visual.spec.ts-snapshots', names[0] + '-chromium.png'), changed);
  assert.throws(() => runRegressionCycle({
    harness: root, metadata: {}, runPhase: () => assert.fail('must not execute'),
  }), /Unreviewed baseline/);
  assert.equal(existsSync(path.join(root, 'test-output')), false);
});

test('symlinked output and forged run paths cannot redirect update writes', (t) => {
  const root = fixture(t);
  const other = mkdtempSync(path.join(tmpdir(), 'visual-regression-outside-'));
  t.after(() => rmSync(other, { recursive: true, force: true }));
  symlinkSync(other, path.join(root, 'test-output'), 'dir');
  assert.throws(() => runRegressionCycle({
    harness: root, metadata: {}, runPhase: () => assert.fail('must not execute'),
  }), /symlinks/);
  assert.deepEqual(readdirSync(other), []);
  assert.throws(() => regressionPaths(root, '../../outside', 'update'));
});

test('unexpected original fixture changes fail validation without overwriting the changed file', (t) => {
  const root = fixture(t);
  assert.throws(() => runRegressionCycle({
    harness: root, metadata: {},
    runPhase: (phase) => {
      const result = simulatedPhase(phase);
      if (phase.name === 'control') writeFileSync(path.join(root, 'fixtures/external-assets.json'), 'changed externally');
      return result;
    },
  }), /Regression validation failed/);
  assert.equal(readFileSync(path.join(root, 'fixtures/external-assets.json'), 'utf8'), 'changed externally');
  assert.equal(summaries(root)[0].status, 'failed');
  assert.equal(summaries(root)[0].workspaceRemoved, true);
});
