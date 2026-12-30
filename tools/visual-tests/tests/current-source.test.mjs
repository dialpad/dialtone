import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { assertCurrentSource, buildCurrentSource } from '../lib/current-source.mjs';
import { stampName } from '../lib/provenance.mjs';

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'current-source-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '-q');
  git('config', 'user.name', 'Visual Test');
  git('config', 'user.email', 'visual@example.test');
  git('config', 'core.hooksPath', '/dev/null');
  mkdirSync(path.join(root, 'packages/dialtone-vue/storybook-static'), { recursive: true });
  copyFileSync(
    new URL('../../../packages/dialtone-vue/percy.config.cjs', import.meta.url),
    path.join(root, 'packages/dialtone-vue/percy.config.cjs'),
  );
  writeFileSync(path.join(root, '.gitignore'), 'packages/dialtone-vue/storybook-static/\n');
  writeFileSync(path.join(root, 'nx.json'), '{}');
  git('add', '--', '.gitignore', 'nx.json', 'packages/dialtone-vue/percy.config.cjs');
  git('commit', '-qm', 'fixture');
  const sha = git('rev-parse', 'HEAD');
  return { root, git, sha };
}
test('current-source validation accepts an exact clean revision without the historical export lock', (t) => {
  const f = fixture(t);
  assert.equal(assertCurrentSource(f.root, f.sha).sourceCommit, f.sha);
  assert.throws(() => assertCurrentSource(f.root, '0'.repeat(40)), /moved/);
  assert.throws(() => assertCurrentSource(f.root, '../'), /full current-source SHA/);
});
test('current-source validation rejects tracked, staged and untracked drift outside the rendering fingerprint', (t) => {
  const f = fixture(t);
  writeFileSync(path.join(f.root, 'nx.json'), '{"changed":true}');
  assert.throws(() => assertCurrentSource(f.root, f.sha));
  f.git('add', '--', 'nx.json');
  assert.throws(() => assertCurrentSource(f.root, f.sha));
  f.git('restore', '--staged', '--worktree', '--', 'nx.json');
  writeFileSync(path.join(f.root, 'untracked.txt'), 'drift');
  assert.throws(() => assertCurrentSource(f.root, f.sha), /untracked/);
});
test('a failed or source-dirty build removes its reusable stamp', (t) => {
  const f = fixture(t),
    stamp = path.join(f.root, 'packages/dialtone-vue/storybook-static', stampName);
  writeFileSync(stamp, '{}');
  assert.throws(
    () =>
      buildCurrentSource(f.root, f.sha, () => {
        throw new Error('failed producer');
      }),
    /failed producer/,
  );
  assert.equal(existsSync(stamp), false);
  assert.throws(() =>
    buildCurrentSource(f.root, f.sha, () => {
      writeFileSync(stamp, '{}');
      writeFileSync(path.join(f.root, 'nx.json'), 'dirty');
      return { sourceCommit: f.sha };
    }),
  );
  assert.equal(existsSync(stamp), false);
});
