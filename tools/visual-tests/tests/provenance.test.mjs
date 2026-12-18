import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildStorybook } from '../lib/build-storybook.mjs';
import { buildProvenance, sourceState } from '../lib/provenance.mjs';

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'visual-provenance-'));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' }).toString().trim();
  git('init', '-q');
  git('config', 'user.name', 'Visual Test');
  git('config', 'user.email', 'visual@example.test');
  git('config', 'core.hooksPath', '/dev/null');
  const css = path.join(root, 'packages/dialtone-css/input.less');
  mkdirSync(path.dirname(css), { recursive: true });
  writeFileSync(css, 'color: red');
  writeFileSync(path.join(root, '.gitignore'), 'packages/dialtone-vue/storybook-static/\n');
  git('add', '--', '.gitignore', 'packages/dialtone-css/input.less');
  git('commit', '-qm', 'fixture');
  const output = path.join(root, 'packages/dialtone-vue/storybook-static');
  const render = () => {
    mkdirSync(output, { recursive: true });
    writeFileSync(path.join(output, 'index.json'), '{"entries":{}}');
    writeFileSync(path.join(output, 'bundle.js'), readFileSync(css));
    return { status: 0 };
  };
  return { root, css, output, render };
}

test('pilot build bypasses Nx cache and binds fresh CSS output to its source', (t) => {
  const f = fixture(t);
  const run = (command, args) => {
    assert.equal(command, 'pnpm');
    assert.ok(args.includes('--skip-nx-cache'));
    return f.render();
  };
  buildStorybook({ ...f, run });
  assert.equal(buildProvenance(f).sourceFingerprint, sourceState(f.root).sourceFingerprint);
  writeFileSync(f.css, 'color: blue');
  assert.throws(() => buildProvenance(f), /sources or built output changed/);
  buildStorybook({ ...f, run });
  assert.equal(readFileSync(path.join(f.output, 'bundle.js'), 'utf8'), 'color: blue');
  assert.doesNotThrow(() => buildProvenance(f));
});

test('refuses changed bundles even when the Storybook index is unchanged', (t) => {
  const f = fixture(t);
  buildStorybook({ ...f, run: f.render });
  writeFileSync(path.join(f.output, 'bundle.js'), 'stale or modified bundle');
  assert.throws(() => buildProvenance(f), /sources or built output changed/);
});

test('a source edit during the producer cannot be restamped as a valid build', (t) => {
  const f = fixture(t);
  assert.throws(
    () =>
      buildStorybook({
        ...f,
        run: () => {
          f.render();
          writeFileSync(f.css, 'changed during build');
          return { status: 0 };
        },
      }),
    /Sources changed during/,
  );
  assert.equal(existsSync(path.join(f.output, 'visual-build.json')), false);
  assert.throws(() => buildProvenance(f), /Missing visual build provenance/);
});

test('a failed producer invalidates a previously accepted stamp', (t) => {
  const f = fixture(t);
  buildStorybook({ ...f, run: f.render });
  assert.throws(() => buildStorybook({ ...f, run: () => ({ status: 1 }) }), /build failed/);
  assert.throws(() => buildProvenance(f), /Missing visual build provenance/);
});
