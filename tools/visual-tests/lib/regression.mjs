import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import {
  copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync,
  realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';

export const regressionTarget = 'components-tooltip--variants--inverted';
export const regressionRule = '\n.d-tooltip--inverted { outline: 4px solid red !important; }\n';
export const regressionPhases = ['control', 'regression', 'update', 'confirm-update', 'restored'];
export const hashBytes = (bytes) => createHash('sha256').update(bytes).digest('hex');

function inside(parent, child) {
  const relative = path.relative(parent, child);
  return relative !== '' && !relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative);
}

function plainDirectory(directory) {
  const stat = lstatSync(directory);
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), 'Disposable directories must not be symlinks');
}

export function regressionPaths(harness, runId, phase) {
  assert.match(runId ?? '', /^run-[0-9a-f-]{36}$/);
  assert.ok(regressionPhases.includes(phase), 'Unknown regression phase');
  const root = realpathSync(harness);
  const parent = path.join(root, 'test-output', 'regression-validation');
  const run = path.join(parent, runId);
  for (const directory of [path.join(root, 'test-output'), parent, run]) plainDirectory(directory);
  const workspace = path.join(run, 'workspace');
  plainDirectory(workspace);
  const baselines = path.join(workspace, 'baselines');
  plainDirectory(baselines);
  return {
    run, workspace, baselines, style: path.join(workspace, 'capture.css'),
    phase: path.join(run, phase),
    results: path.join(run, phase, 'results', 'results.json'),
    report: path.join(run, phase, 'reports'),
  };
}

function filesIn(directory) {
  const entries = readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  return entries.flatMap((entry) => {
    assert.ok(!entry.isSymbolicLink(), 'Protected inputs must not be symlinks');
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? filesIn(file) : [file];
  });
}

export function originalHashes(harness) {
  const paths = ['capture.css', 'pilot.json', 'playwright.visual.config.ts'];
  const directories = ['e2e/pilot.visual.spec.ts-snapshots', 'fixtures'];
  const files = [
    ...paths.map((p) => path.join(harness, p)),
    ...directories.flatMap((p) => filesIn(path.join(harness, p))),
  ];
  return Object.fromEntries(files.map((file) => [path.relative(harness, file), hashBytes(readFileSync(file))]));
}

function captureNames(harness) {
  const pilot = JSON.parse(readFileSync(path.join(harness, 'pilot.json'), 'utf8'));
  const names = pilot.flatMap((capture) =>
    (capture.overlays ?? [null]).map((overlay) =>
      overlay ? capture.id + '--' + overlay.name : capture.id,
    ),
  );
  assert.equal(names.length, 162, 'Review the self-test when pilot coverage changes');
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.includes(regressionTarget));
  return names;
}

function baselineInputs(harness, names) {
  const review = JSON.parse(readFileSync(path.join(harness, 'baseline-review.json'), 'utf8'));
  const reviewed = review.stories.flatMap((story) => story.snapshots ?? [story]);
  assert.equal(reviewed.length, names.length);
  const result = new Map();
  for (const name of names) {
    const file = name + '-chromium.png';
    const relative = 'e2e/pilot.visual.spec.ts-snapshots/' + file;
    const row = reviewed.find((r) => r.baseline === relative);
    assert.ok(row, 'Missing baseline review: ' + name);
    const source = path.join(harness, relative);
    assert.ok(!lstatSync(source).isSymbolicLink());
    const bytes = readFileSync(source);
    assert.equal(hashBytes(bytes), row.candidate_sha256, 'Unreviewed baseline: ' + name);
    result.set(file, bytes);
  }
  const actual = readdirSync(path.join(harness, 'e2e/pilot.visual.spec.ts-snapshots')).filter((f) => f.endsWith('.png'));
  assert.deepEqual(actual.sort(), [...result.keys()].sort());
  return result;
}

function restoreCopies(context, inputs, css) {
  for (const file of readdirSync(context.baselines)) {
    assert.ok(inputs.has(file) && !lstatSync(path.join(context.baselines, file)).isSymbolicLink());
  }
  for (const [file, bytes] of inputs) writeFileSync(path.join(context.baselines, file), bytes, { flag: 'w' });
  assert.ok(!existsSync(context.style) || !lstatSync(context.style).isSymbolicLink());
  writeFileSync(context.style, css);
}

function specs(suites) {
  return suites.flatMap((suite) => [...suite.specs ?? [], ...specs(suite.suites ?? [])]);
}

function validateAttempt(spec, negative) {
  assert.equal(spec.ok, !negative);
  assert.equal(spec.tests.length, 1);
  const test = spec.tests[0];
  assert.equal(test.expectedStatus, 'passed');
  assert.equal(test.results.length, 1, 'Retries cannot establish regression validation');
  const attempt = test.results[0];
  assert.equal(attempt.retry, 0);
  assert.equal(attempt.status, negative ? 'failed' : 'passed');
  if (negative) {
    assert.equal(attempt.errors.length, 1, 'Only one screenshot mismatch is expected');
    for (const error of [attempt.error, ...attempt.errors]) {
      assert.match(error?.message ?? '', /toHaveScreenshot/);
      assert.match(error.message, /pixels?.*(?:different|differ)/);
    }
  } else {
    assert.ok(!attempt.error);
    assert.deepEqual(attempt.errors ?? [], []);
  }
}

export function validatePhase(report, phase, names, status) {
  const negative = phase === 'regression';
  assert.equal(status, negative ? 1 : 0, 'Unexpected process result in ' + phase);
  assert.deepEqual(report.errors, [], 'Runner-level errors are not comparison evidence');
  assert.equal(report.config.updateSnapshots, phase === 'update' ? 'all' : 'none');
  const selected = phase === 'restored' ? names : [regressionTarget];
  const entries = specs(report.suites);
  assert.deepEqual(entries.map((s) => s.title).sort(), [...selected].sort(), 'Unexpected test selection');
  assert.equal(report.stats.expected, negative ? 0 : selected.length);
  assert.equal(report.stats.unexpected, negative ? 1 : 0);
  for (const key of ['skipped', 'flaky']) assert.equal(report.stats[key], 0, 'No skipped or flaky cases');
  for (const spec of entries) validateAttempt(spec, negative);
  return entries[0].tests[0].results[0];
}

function preserveMismatch(context, attempt, expectedHash) {
  const destination = path.join(context.phase, 'evidence');
  mkdirSync(destination);
  const evidence = {};
  const htmlHashes = new Set(filesIn(path.join(context.report, 'data'))
    .filter((file) => file.endsWith('.png')).map((file) => hashBytes(readFileSync(file))));
  assert.ok(existsSync(path.join(context.report, 'index.html')), 'HTML report is required');
  for (const kind of ['expected', 'actual', 'diff']) {
    const attachment = attempt.attachments.find((a) => a.name.endsWith('-' + kind + '.png'));
    assert.ok(attachment?.path && attachment.contentType === 'image/png', 'Missing ' + kind + ' image');
    const source = realpathSync(attachment.path);
    assert.ok(inside(context.run, source), 'Comparison attachment escaped the disposable run');
    const bytes = readFileSync(source);
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), 1280);
    assert.equal(bytes.readUInt32BE(20), 720);
    const digest = hashBytes(bytes);
    assert.equal(kind === 'expected' ? digest === expectedHash : digest !== expectedHash, true);
    assert.ok(htmlHashes.has(digest), 'HTML report is missing ' + kind + ' image');
    const file = path.join(destination, kind + '.png');
    copyFileSync(source, file);
    evidence[kind] = { path: path.relative(context.run, file), sha256: digest };
  }
  return evidence;
}

function verifyCopies(context, inputs, changed) {
  assert.deepEqual(readdirSync(context.baselines).sort(), [...inputs.keys()].sort());
  for (const [file, bytes] of inputs) {
    const target = path.join(context.baselines, file);
    assert.ok(!lstatSync(target).isSymbolicLink());
    const different = hashBytes(readFileSync(target)) !== hashBytes(bytes);
    assert.equal(different, changed && file === regressionTarget + '-chromium.png', 'Unexpected copy change: ' + file);
  }
}

function performPhases({ harness, runId, run, inputs, css, names, runPhase, verifySource, before, summary }) {
  for (const phase of regressionPhases) {
    summary.activePhase = phase;
    const paths = regressionPaths(harness, runId, phase);
    if (phase === 'regression') writeFileSync(paths.style, css + regressionRule);
    if (phase === 'restored') restoreCopies(paths, inputs, css);
    mkdirSync(paths.phase);
    const { status, report } = runPhase({ ...paths, runId, name: phase });
    const attempt = validatePhase(report, phase, names, status);
    summary.phases.push({ phase, status: phase === 'regression' ? 'expected-mismatch' : 'passed', stats: report.stats });
    if (phase === 'regression') {
      summary.regressionEvidence = preserveMismatch(paths, attempt, hashBytes(inputs.get(regressionTarget + '-chromium.png')));
    }
    verifyCopies(paths, inputs, ['update', 'confirm-update'].includes(phase));
    if (phase === 'update') {
      const file = path.join(paths.phase, 'updated-baseline.png');
      copyFileSync(path.join(paths.baselines, regressionTarget + '-chromium.png'), file);
      summary.updatedBaseline = { path: path.relative(run, file), sha256: hashBytes(readFileSync(file)) };
    }
    if (phase === 'restored') {
      assert.equal(hashBytes(readFileSync(paths.style)), hashBytes(css));
      summary.copiedBaselinesRestored = true;
    }
    verifySource();
    assert.deepEqual(originalHashes(harness), before, 'Original fixtures or baselines changed');
  }

}

function finishRun({ harness, verifySource, before, run, summary, failure }) {
  try {
    verifySource();
    assert.deepEqual(originalHashes(harness), before, 'Original fixtures or baselines changed');
    summary.originalsUnchanged = true;
  } catch (error) {
    failure ??= error;
    summary.status = 'failed';
    summary.originalsUnchanged = false;
    summary.error = error.message;
  }
  const workspace = path.join(run, 'workspace');
  try {
    rmSync(workspace, { recursive: true, force: true });
  } catch (error) {
    failure ??= error;
    summary.status = 'failed';
    summary.error = error.message;
  }
  summary.workspaceRemoved = !existsSync(workspace);
  writeFileSync(path.join(run, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  return failure;
}

export function runRegressionCycle({ harness, runPhase, metadata, verifySource = () => {} }) {
  const names = captureNames(harness);
  const inputs = baselineInputs(harness, names);
  const css = readFileSync(path.join(harness, 'capture.css'));
  const before = originalHashes(harness);
  const output = path.join(harness, 'test-output');
  if (!existsSync(output)) mkdirSync(output);
  plainDirectory(output);
  const parent = path.join(output, 'regression-validation');
  if (!existsSync(parent)) mkdirSync(parent);
  plainDirectory(parent);
  const runId = 'run-' + randomUUID();
  const run = path.join(parent, runId);
  mkdirSync(path.join(run, 'workspace', 'baselines'), { recursive: true });
  const summary = { ...metadata, status: 'failed', target: regressionTarget, phases: [], originalHashes: before };
  let failure;
  try {
    const context = regressionPaths(harness, runId, 'control');
    restoreCopies(context, inputs, css);
    performPhases({ harness, runId, run, inputs, css, names, runPhase, verifySource, before, summary });
    summary.status = 'passed';
  } catch (error) {
    failure = error;
    summary.error = error.message;
  } finally {
    failure = finishRun({ harness, verifySource, before, run, summary, failure });
  }
  if (failure) throw new Error('Regression validation failed; see ' + path.join(run, 'summary.json'), { cause: failure });
  return summary;
}
