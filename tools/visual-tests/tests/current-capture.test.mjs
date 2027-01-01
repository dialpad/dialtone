import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  benchmarkPlan,
  currentRunDirectory,
  currentStoryIds,
  createCurrentInventory,
  readCurrentInventory,
  currentSelection,
  ensureCurrentOutput,
  sha256,
} from '../lib/current-capture.mjs';
import { readCurrentRun, summarizeCurrentRuns, currentReportHTML } from '../lib/current-report.mjs';

const source = {
  sourceCommit: 'a'.repeat(40),
  sourceFingerprint: 'b'.repeat(64),
  indexHash: 'c'.repeat(64),
};
const index = {
  entries: {
    alpha: { id: 'alpha', type: 'story' },
    beta: { id: 'beta', type: 'story' },
    docs: { id: 'docs', type: 'docs' },
  },
};
const extracted = [
  { id: 'alpha', percyName: 'Alpha', percy: { args: { seed: 'seed' } } },
  { id: 'beta', percyName: 'Beta', percy: { skip: true } },
];
const inventory = () => createCurrentInventory(index, extracted, source, 'css');
function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'current-capture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const entry = { workers: 1, repetition: 1 },
    directory = currentRunDirectory(1, 1, root);
  mkdirSync(path.join(directory, 'candidates'), { recursive: true });
  mkdirSync(path.join(directory, 'visual/results'), { recursive: true });
  const png = Buffer.alloc(24);
  Buffer.from('89504e470d0a1a0a', 'hex').copy(png);
  png.writeUInt32BE(1280, 16);
  png.writeUInt32BE(1024, 20);
  const state = {
    effectiveState: { args: { seed: 'seed' }, globals: {} },
    id: 'alpha',
    name: 'Alpha',
    source,
    policy: inventory().policy,
    ...entry,
    browserVersion: '1.2.3.4',
    clip: { height: 1024 },
    png: { sha256: sha256(png), width: 1280, height: 1024 },
    pixelStability: { matched: true, attempts: 2 },
    root: { attached: true, visibleElements: 1 },
    assets: { broken: [], fonts: [] },
    requests: { httpErrors: [], requestFailures: [] },
    externalFailures: [],
    errors: [],
    timings: { totalMs: 2 },
  };
  const report = {
    config: { workers: 1 },
    suites: [
      {
        specs: [
          {
            title: 'alpha',
            tests: [{ results: [{ status: 'passed', retry: 0, duration: 2 }] }],
          },
        ],
      },
    ],
    stats: { skipped: 0, flaky: 0 },
    errors: [],
  };
  const save = () => {
    writeFileSync(path.join(directory, 'candidates/alpha.png'), png);
    writeFileSync(path.join(directory, 'candidates/alpha.json'), JSON.stringify(state));
    writeFileSync(path.join(directory, 'visual/results/results.json'), JSON.stringify(report));
  };
  save();
  const read = () => readCurrentRun(inventory(), entry, 100, 0, '1.2.3.4', root);
  return { root, directory, entry, png, state, report, save, read };
}

test('benchmark plan is bounded and interleaves 1/2/4 workers with separate output roots', () => {
  assert.deepEqual(
    benchmarkPlan().map((p) => p.workers),
    [1, 2, 4, 1, 2, 4],
  );
  assert.equal(benchmarkPlan('3').length, 9);
  for (const n of ['', '1', '4', '2x', '../', 0]) assert.throws(() => benchmarkPlan(n));
  assert.equal(
    new Set(benchmarkPlan().map((p) => currentRunDirectory(p.workers, p.repetition))).size,
    6,
  );
  for (const n of ['../', 0, 3, 8]) assert.throws(() => currentRunDirectory(n, 1));
});
test('live inventory reconciles index metadata and explicit skips without silently excluding names', (t) => {
  const f = fixture(t),
    file = path.join(f.root, 'inventory.json');
  writeFileSync(file, JSON.stringify(inventory()));
  assert.deepEqual(readCurrentInventory(file), inventory());
  assert.deepEqual(
    currentSelection(inventory()).map((e) => e.id),
    ['alpha'],
  );
  assert.deepEqual(currentStoryIds(index), ['alpha', 'beta']);
  assert.throws(
    () => createCurrentInventory(index, extracted.slice(0, 1), source, 'css'),
    /mismatch/,
  );
  assert.throws(
    () => createCurrentInventory(index, [extracted[0], extracted[0]], source, 'css'),
    /mismatch/,
  );
  assert.throws(
    () =>
      createCurrentInventory(
        index,
        [extracted[0], { ...extracted[1], percy: { widths: [400] } }],
        source,
        'css',
      ),
    /capture parameters/,
  );
  const altered = inventory();
  altered.entries[0].excluded = true;
  writeFileSync(file, JSON.stringify(altered));
  assert.throws(() => readCurrentInventory(file));
});
test('healthy evidence requires a single passed attempt, PNG integrity and capture-health guards', (t) => {
  const f = fixture(t);
  assert.equal(f.read().healthy, true);
  f.state.requests.httpErrors.push({ status: 404 });
  f.save();
  assert.equal(f.read().healthy, false);
  f.state.requests.httpErrors = [];
  f.state.png.sha256 = '0'.repeat(64);
  f.save();
  assert.equal(f.read().healthy, false);
  f.state.png.sha256 = sha256(f.png);
  f.report.suites[0].specs[0].tests[0].results.push({
    status: 'passed',
    retry: 1,
  });
  f.save();
  assert.equal(f.read().healthy, false);
});
test('missing, skipped, duplicate and failed capture results cannot become healthy timing evidence', (t) => {
  const f = fixture(t);
  f.report.suites[0].specs.push(f.report.suites[0].specs[0]);
  f.save();
  assert.equal(f.read().healthy, false);
  f.report.suites[0].specs.pop();
  f.report.suites[0].specs[0].tests[0].results[0].status = 'skipped';
  f.save();
  assert.equal(f.read().healthy, false);
  rmSync(path.join(f.directory, 'candidates/alpha.json'));
  assert.equal(f.read().healthy, false);
});
test('byte stability and complete healthy runs gate speedup values independently of capture success', (t) => {
  const f = fixture(t),
    runs = benchmarkPlan().map((p) => ({
      ...f.read(),
      ...p,
      wallMs: 120 / p.workers,
    }));
  const good = summarizeCurrentRuns(inventory(), runs, 6);
  assert.equal(good.qualityPassed, true);
  assert.equal(good.timing[2].speedup, 4);
  assert.equal(summarizeCurrentRuns(inventory(), runs, 6, 'source drift').qualityPassed, false);
  assert.ok(
    summarizeCurrentRuns(inventory(), runs, 6, 'source drift').timing.every(
      (t) => t.speedup === null,
    ),
  );
  runs[5].cases = [{ ...runs[5].cases[0], sha256: 'changed' }];
  const bad = summarizeCurrentRuns(inventory(), runs, 6);
  assert.equal(bad.stable, false);
  assert.ok(bad.timing.every((t) => t.speedup === null));
  assert.equal(summarizeCurrentRuns(inventory(), runs.slice(0, 5), 6).qualityPassed, false);
  runs[5].cases = [
    {
      ...runs[0].cases[0],
      effectiveState: { args: { seed: 'changed' }, globals: {} },
    },
  ];
  assert.equal(summarizeCurrentRuns(inventory(), runs, 6).qualityPassed, false);
  runs[5].cases = runs[0].cases;
  runs[5].healthy = false;
  assert.equal(summarizeCurrentRuns(inventory(), runs, 6).qualityPassed, false);
});
test('report escapes story metadata and retains candidate/state links without baseline claims', (t) => {
  const f = fixture(t),
    result = summarizeCurrentRuns(inventory(), [f.read()], 1);
  result.images[0].name = '<script>bad</script>';
  result.images[0].sourceIssue = '<img src=x onerror=bad>';
  const rendered = currentReportHTML({
    source,
    comparison: result,
    fatalError: '<error>',
  });
  assert.ok(!rendered.includes('<script>bad'));
  assert.ok(!rendered.includes('<img src=x'));
  assert.ok(rendered.includes('&lt;error&gt;') && rendered.includes('candidates/alpha.png'));
  assert.ok(rendered.includes('No baseline approvals'));
});
test('manual workflow has isolated trusted source, fixed workers, retained evidence and cleanup', () => {
  const workflow = readFileSync(
    new URL('../../../.github/workflows/visual_current_capture.yml', import.meta.url),
    'utf8',
  );
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /pull_request:|pull_request_target:|PERCY_TOKEN/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/staging'/);
  assert.ok(
    workflow.indexOf('git merge-base --is-ancestor') <
      workflow.indexOf('Install isolated capture dependencies'),
  );
  assert.match(workflow, /--ignore-scripts/);
  assert.match(workflow, /visual-current-store/);
  assert.match(workflow, /current:benchmark/);
  assert.match(workflow, /if: always\(\)/);
  assert.match(workflow, /Remove any surviving job browser containers/);
  assert.match(workflow, /retention-days: 7/);
});

test('output directories and build metadata cannot redirect writes through symlinks', (t) => {
  const f = fixture(t),
    output = path.join(f.root, 'output'),
    target = path.join(f.root, 'target');
  mkdirSync(target);
  symlinkSync(target, output, 'dir');
  assert.throws(() => ensureCurrentOutput(output), /symlinks/);
  assert.throws(() => ensureCurrentOutput(output + path.sep), /symlinks/);
  rmSync(output);
  mkdirSync(output);
  symlinkSync(path.join(target, 'file'), path.join(output, 'build.json'));
  writeFileSync(path.join(target, 'file'), 'protected');
  assert.throws(() => ensureCurrentOutput(output), /regular file/);
  assert.equal(readFileSync(path.join(target, 'file'), 'utf8'), 'protected');
});

test('CLI discovery exposes only the bounded plan and rejects updates or config overrides', () => {
  const cli = fileURLToPath(new URL('../scripts/run-current-capture.mjs', import.meta.url));
  const env = { ...process.env, VISUAL_CURRENT_REPETITIONS: '2' };
  const result = JSON.parse(
    execFileSync(process.execPath, [cli, '--list'], { env, encoding: 'utf8' }),
  );
  assert.equal(result.candidateOnly, true);
  assert.deepEqual(result.plan, benchmarkPlan());
  for (const flag of ['--update', '--workers=8', '--config=other.ts', '--update-snapshots'])
    assert.throws(
      () => execFileSync(process.execPath, [cli, flag], { env, stdio: 'pipe' }),
      /Only --build, --list or --paired-source/,
    );
  assert.throws(
    () =>
      execFileSync(process.execPath, [cli, '--list'], {
        env: { ...env, VISUAL_CURRENT_REPETITIONS: '1' },
        stdio: 'pipe',
      }),
    /Repetitions must/,
  );
});
test('requested Playwright worker count and complete report remain mandatory', (t) => {
  const f = fixture(t);
  f.report.config.workers = 4;
  f.save();
  assert.equal(f.read().healthy, false);
  rmSync(path.join(f.directory, 'visual/results/results.json'));
  assert.equal(f.read().healthy, false);
});
