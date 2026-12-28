import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

for (const workflowName of [
  'visual_goblin_pilot.yml',
  'visual_goblin_regression.yml',
  'visual_percy_parity.yml',
  'visual_percy_diagnostic.yml',
]) {
  test(
    workflowName + ' accepts merged sources and refuses an unmerged checkout',
    (t) => {
      const workflow = readFileSync(
        new URL('../../../.github/workflows/' + workflowName, import.meta.url),
        'utf8',
      );
      const gate = workflow.match(
        /- name: Verify merged source before running repository code[\s\S]*?run: \|\n([\s\S]*?)\n {6}- name:/,
      )?.[1];
      assert.ok(gate, 'merged-source gate must precede repository setup');
      const script = gate
        .split('\n')
        .map((line) => line.replace(/^ {10}/, ''))
        .join('\n');
      const root = mkdtempSync(path.join(tmpdir(), 'visual-workflow-'));
      t.after(() =>
        rmSync(root, { recursive: true, force: true, maxRetries: 3 }),
      );
      const git = (...args) =>
        execFileSync('git', args, { cwd: root, stdio: 'pipe' })
          .toString()
          .trim();
      git('init', '-q');
      git('config', 'user.name', 'Visual Test');
      git('config', 'user.email', 'visual@example.test');
      git('config', 'core.hooksPath', '/dev/null');
      writeFileSync(path.join(root, 'source.txt'), 'merged');
      git('add', '--', 'source.txt');
      git('commit', '-qm', 'merged');
      const merged = git('rev-parse', 'HEAD');
      git('update-ref', 'refs/remotes/origin/staging', merged);
      const run = (sha) =>
        spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
          cwd: root,
          encoding: 'utf8',
          env: { ...process.env, SOURCE_SHA: sha },
        });
      assert.equal(run(merged).status, 0);
      writeFileSync(path.join(root, 'source.txt'), 'unmerged');
      git('add', '--', 'source.txt');
      git('commit', '-qm', 'unmerged');
      const rejected = run(git('rev-parse', 'HEAD'));
      assert.notEqual(rejected.status, 0);
      assert.match(rejected.stderr, /already be merged into staging/);
      assert.notEqual(run('f'.repeat(40)).status, 0);
    },
  );
}

for (const workflowName of [
  'visual_percy_parity.yml',
  'visual_percy_diagnostic.yml',
]) {
  test(
    workflowName +
      ' rejects a non-approved SHA before source setup and private installation',
    (t) => {
      const workflow = readFileSync(
        new URL('../../../.github/workflows/' + workflowName, import.meta.url),
        'utf8',
      );
      const name = '- name: Verify exact approved source before setup';
      const position = workflow.indexOf(name);
      assert.ok(
        position >
          workflow.indexOf(
            '- name: Check out the trusted capture harness separately',
          ),
      );
      for (const name of [
        'Setup source pnpm',
        'Setup source Node.js',
        'Install source dependencies',
        'Install isolated capture dependencies',
      ]) {
        assert.ok(
          position < workflow.indexOf('- name: ' + name),
          name + ' must follow the approved-source gate',
        );
      }
      const step = workflow.slice(position).split('\n      - name:')[0];
      assert.match(
        step,
        /APPROVED_MANIFEST:.*\.percy-parity-harness\/tools\/visual-tests\/percy-reference\/manifest.json/,
      );
      const script = step
        .split('run: |\n')[1]
        .split('\n')
        .map((line) => line.replace(/^ {10}/, ''))
        .join('\n');
      const root = mkdtempSync(path.join(tmpdir(), 'approved-workflow-'));
      t.after(() => rmSync(root, { recursive: true, force: true }));
      const manifest = path.join(root, 'trusted.json');
      const approved = 'a'.repeat(40);
      writeFileSync(
        manifest,
        JSON.stringify({ approvedBuild: { sourceCommit: approved } }),
      );
      const run = (source) =>
        spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
          cwd: root,
          encoding: 'utf8',
          env: {
            ...process.env,
            SOURCE_SHA: source,
            APPROVED_MANIFEST: manifest,
          },
        });
      assert.equal(run(approved).status, 0);
      const rejected = run('b'.repeat(40));
      assert.notEqual(rejected.status, 0);
      assert.match(
        rejected.stderr,
        /must match the trusted approved Percy export/,
      );
    },
  );

  test(
    workflowName +
      ' source setup and Nx discovery stay inside a sibling source checkout',
    () => {
      const workflow = readFileSync(
        new URL('../../../.github/workflows/' + workflowName, import.meta.url),
        'utf8',
      );
      const step = (name) =>
        workflow
          .slice(workflow.indexOf('- name: ' + name))
          .split('\n      - name:')[0];
      const sourcePath = step('Check out the Storybook source').match(
        /path: (\S+)/,
      )?.[1];
      const harnessPath = step(
        'Check out the trusted capture harness separately',
      ).match(/path: (\S+)/)?.[1];
      assert.ok(sourcePath && harnessPath);
      assert.equal(path.dirname(sourcePath), '.');
      assert.equal(path.dirname(harnessPath), '.');
      assert.notEqual(sourcePath, harnessPath);
      assert.ok(
        workflow.includes(
          'PERCY_PARITY_SOURCE_ROOT: ${{ github.workspace }}/' + sourcePath,
        ),
      );
      assert.ok(
        step('Verify merged source before running repository code').includes(
          'working-directory: ' + sourcePath,
        ),
      );
      assert.ok(
        step('Setup source pnpm').includes(
          'package_json_file: ' + sourcePath + '/package.json',
        ),
      );
      assert.ok(
        step('Setup source Node.js').includes(
          'node-version-file: ' + sourcePath + '/.nvmrc',
        ),
      );
      assert.ok(
        step('Setup source Node.js').includes(
          'cache-dependency-path: ' + sourcePath + '/pnpm-lock.yaml',
        ),
      );
      assert.ok(
        step('Install source dependencies').includes(
          'working-directory: ' + sourcePath,
        ),
      );
      assert.ok(
        step(
          'Verify references and existing pilot inputs remain unchanged',
        ).includes('git -C ' + sourcePath + ' diff --exit-code'),
      );
    },
  );
}

test('renderer diagnostics are manual, trusted, isolated and retain cleanup/evidence', () => {
  const workflow = readFileSync(
    new URL(
      '../../../.github/workflows/visual_percy_diagnostic.yml',
      import.meta.url,
    ),
    'utf8',
  );
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(
    workflow,
    /pull_request|workflow_call|PERCY_TOKEN|persist-credentials: true/,
  );
  assert.match(workflow, /if: github.ref == 'refs\/heads\/staging'/);
  assert.match(workflow, /group: percy-renderer-diagnostic-/);
  assert.match(workflow, /runs-on: ubuntu-24.04/);
  assert.ok(
    workflow.indexOf('Verify exact approved source before setup') <
      workflow.indexOf('Install isolated capture dependencies'),
  );
  assert.match(workflow, /percy:check-browser/);
  assert.match(workflow, /percy:prepare-browsers/);
  assert.match(workflow, /percy:diagnose/);
  const upload = workflow
    .slice(workflow.indexOf('- name: Preserve comparison evidence'))
    .split('- name: Remove private capture dependencies')[0];
  assert.match(upload, /if: always\(\)/);
  assert.doesNotMatch(
    upload,
    /diagnostic-browsers|percy-diagnostic\/browsers\//,
  );
  assert.match(workflow, /rm -rf.*percy-diagnostic-browsers/);
});

test('named diagnostic batches are manual, validated and isolated from default renderer evidence', () => {
  const workflow = readFileSync(
    new URL(
      '../../../.github/workflows/visual_percy_diagnostic.yml',
      import.meta.url,
    ),
    'utf8',
  );
  const first = workflow
    .slice(workflow.indexOf('- name: Require a full reviewed commit SHA'))
    .split('\n      - name:')[0];
  const script = first
    .split('run: |\n')[1]
    .split('\n')
    .map((line) => line.replace(/^ {10}/, ''))
    .join('\n');
  for (const batch of ['renderer', 'font-ab', 'font-raster', 'arbitrary', '']) {
    const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
      encoding: 'utf8',
      env: {
        ...process.env,
        SOURCE_SHA: 'a'.repeat(40),
        PERCY_DIAGNOSTIC_BATCH: batch,
      },
    });
    assert.equal(
      result.status === 0,
      ['renderer', 'font-ab', 'font-raster'].includes(batch),
    );
  }
  assert.match(workflow, /default: renderer/);
  assert.equal(
    (workflow.match(/format\('-\{0\}', inputs\.diagnostic_batch\)/g) ?? [])
      .length,
    2,
  );
  const prepare = workflow
    .slice(workflow.indexOf('- name: Prepare pinned native browser controls'))
    .split('\n      - name:')[0];
  assert.match(
    prepare,
    /if: inputs\.diagnostic_batch == 'renderer' \|\| !inputs\.diagnostic_batch/,
  );
  assert.match(workflow, /percy-font-ab\/fontconfig.json/);
  assert.match(workflow, /percy-font-raster\/fontconfig.json/);
  assert.match(workflow, /percy-font-raster\/profiles\//);
  assert.match(workflow, /percy-font-ab\/profiles\//);
  assert.match(workflow, /percy-diagnostic\/profiles\//);
});
