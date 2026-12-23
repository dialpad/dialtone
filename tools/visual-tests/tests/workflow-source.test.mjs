import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

for (const workflowName of ['visual_goblin_pilot.yml', 'visual_goblin_regression.yml', 'visual_percy_parity.yml']) {
  test(workflowName + ' accepts merged sources and refuses an unmerged checkout', (t) => {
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
    t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
    const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' }).toString().trim();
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
  });
}
