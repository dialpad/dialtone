import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  symlinkSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  assertSeparateCheckouts,
  assertApprovedCheckout,
  buildApprovedStorybook,
} from '../lib/percy-source.mjs';
import { buildStorybook } from '../lib/build-storybook.mjs';
import { sourceState, buildProvenance, stampName } from '../lib/provenance.mjs';

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'percy-source-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: 'pipe',
    }).trim();
  git('init', '-q');
  git('config', 'user.name', 'Visual Test');
  git('config', 'user.email', 'visual@example.test');
  git('config', 'core.hooksPath', '/dev/null');
  mkdirSync(path.join(root, 'common/utils'), { recursive: true });
  writeFileSync(
    path.join(root, 'common/utils/client.mjs'),
    'export const value = 1;',
  );
  writeFileSync(path.join(root, 'nx.json'), '{}');
  writeFileSync(
    path.join(root, '.gitignore'),
    'packages/dialtone-vue/storybook-static/\n',
  );
  git('add', '--', 'common/utils/client.mjs', 'nx.json', '.gitignore');
  git('commit', '-qm', 'fixture');
  const state = sourceState(root);
  const index = '{"entries":{}}';
  const manifest = {
    approvedBuild: { sourceCommit: state.sourceCommit },
    sourceFingerprint: state.sourceFingerprint,
    indexHash: createHash('sha256').update(index).digest('hex'),
  };
  const output = path.join(root, 'packages/dialtone-vue/storybook-static');
  const render = () => {
    mkdirSync(output, { recursive: true });
    writeFileSync(path.join(output, 'index.json'), index);
    writeFileSync(path.join(output, 'bundle.js'), 'render');
    return { status: 0 };
  };
  const build = () => buildStorybook({ root, run: render });
  return { root, git, manifest, output, render, build };
}

test('the clean approved checkout can build and reuse its ignored output', (t) => {
  const f = fixture(t);
  const built = buildApprovedStorybook(f);
  assert.equal(built.sourceCommit, f.manifest.approvedBuild.sourceCommit);
  assert.equal(
    assertApprovedCheckout(f.root, f.manifest).sourceCommit,
    built.sourceCommit,
  );
  assert.equal(buildProvenance(f).outputHash, built.outputHash);
  assert.equal(existsSync(path.join(f.output, stampName)), true);
});

test('unstaged and staged edits outside the pilot fingerprint fail before building', (t) => {
  const f = fixture(t);
  for (const file of ['nx.json', 'common/utils/client.mjs']) {
    writeFileSync(path.join(f.root, file), 'changed');
    assert.equal(
      sourceState(f.root).sourceFingerprint,
      f.manifest.sourceFingerprint,
    );
    assert.throws(
      () => assertApprovedCheckout(f.root, f.manifest),
      /clean tracked source/,
    );
    assert.throws(
      () =>
        buildApprovedStorybook({
          ...f,
          build: () => assert.fail('dirty input must not build'),
        }),
      /clean tracked source/,
    );
    f.git('add', '--', file);
    assert.throws(
      () => assertApprovedCheckout(f.root, f.manifest),
      /clean tracked source/,
    );
    f.git('restore', '--staged', '--worktree', '--', file);
  }
});

test('deleted tracked build inputs are rejected', (t) => {
  const f = fixture(t);
  rmSync(path.join(f.root, 'nx.json'));
  assert.throws(
    () => assertApprovedCheckout(f.root, f.manifest),
    /clean tracked source/,
  );
});

test('a build that dirties an omitted input loses its stamp, even after the input is restored', (t) => {
  const f = fixture(t);
  const build = () =>
    buildStorybook({
      root: f.root,
      run: () => {
        writeFileSync(path.join(f.root, 'nx.json'), '{"changed":true}');
        return f.render();
      },
    });
  assert.throws(
    () => buildApprovedStorybook({ ...f, build }),
    /clean tracked source/,
  );
  assert.equal(existsSync(path.join(f.output, stampName)), false);
  f.git('restore', '--', 'nx.json');
  assert.throws(() => buildProvenance(f), /Missing visual build provenance/);
});

test('capture source validation rejects dirty omitted inputs even with a valid earlier stamp', (t) => {
  const f = fixture(t);
  buildApprovedStorybook(f);
  writeFileSync(path.join(f.root, 'common/utils/client.mjs'), 'changed');
  assert.doesNotThrow(() => buildProvenance(f));
  assert.throws(
    () => assertApprovedCheckout(f.root, f.manifest),
    /clean tracked source/,
  );
});

test('nested or symlinked source/harness checkouts are rejected before Nx discovery', (t) => {
  const f = fixture(t);
  const sibling = f.root + '-harness';
  mkdirSync(sibling);
  t.after(() => rmSync(sibling, { recursive: true, force: true }));
  const nested = path.join(f.root, '.percy-parity-harness');
  mkdirSync(nested);
  assert.doesNotThrow(() => assertSeparateCheckouts(f.root, sibling));
  assert.throws(() => assertSeparateCheckouts(f.root, nested), /non-nested/);
  assert.throws(() => assertSeparateCheckouts(nested, f.root), /non-nested/);
  assert.throws(() => assertSeparateCheckouts(f.root, f.root), /non-nested/);
  const alias = path.join(sibling, 'nested-alias');
  symlinkSync(nested, alias, 'dir');
  assert.throws(() => assertSeparateCheckouts(f.root, alias), /non-nested/);
});
