import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixture, localization, locales, french, translated, botEmail } from './fixtures/translation-sync.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function passed(result) {
  assert.equal(result.status, 0, result.stdout + result.stderr);
}

function failed(result) {
  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(result.stdout, /Translation PR created:/);
}

function creates(f) {
  return f.calls().filter(call => call.tool === 'gh' && call.args[1] === 'create');
}

function pushes(f) {
  return f.calls().filter(call => call.tool === 'git' && call.args[0] === 'push');
}

test('workflow uses staging history, serialization and the tested helper', () => {
  const workflow = readFileSync(join(root, '.github/workflows/pull-translations.yml'), 'utf8');
  assert.match(workflow, /fetch-depth: 0/);
  assert.match(workflow, /ref: staging/);
  assert.match(workflow, /group: dialtone-translation-sync/);
  assert.match(workflow, /cancel-in-progress: false/);
  assert.match(workflow, /shell: bash --noprofile --norc -euo pipefail \{0\}/);
  assert.match(workflow, /run: bash scripts\/sync-translations\.sh/);
  assert.doesNotMatch(workflow, /gh pr create|git add \.|tail -n 1/);
  const tests = readFileSync(join(root, '.github/workflows/translation-sync-tests.yml'), 'utf8');
  assert.match(tests, /node --test scripts\/sync-translations\.test\.mjs/);
  assert.doesNotMatch(tests, /secrets\./);
  for (const path of ['scripts/sync-translations.sh', 'scripts/sync-translations.test.mjs', 'scripts/fixtures/translation-sync.mjs']) {
    assert.ok(tests.includes(`- '${path}'`));
  }
});

for (const checkOutput of ['false\n', 'Checking translations\ntrue\n']) {
  test(`no changes (${checkOutput.trim().split('\n').at(-1)}) produces no commit, push or PR`, t => {
    const f = fixture(t);
    passed(f.run({ checkOutput }));
    assert.equal(f.git('rev-parse', 'HEAD'), f.base);
    assert.equal(pushes(f).length, 0);
    assert.equal(f.calls().filter(call => call.tool === 'gh').length, 0);
    assert.match(readFileSync(f.summaryPath, 'utf8'), /no PR needed/);
    assert.equal(f.calls().filter(call => call.tool === 'pnpm').length, checkOutput.startsWith('false') ? 1 : 2);
  });
}

test('valid changes push only locale files and open a release-triggering PR', t => {
  const f = fixture(t);
  passed(f.run({ writes: { [french]: translated } }));
  assert.deepEqual(f.git('diff', '--name-only', `${f.base}..HEAD`).split('\n'), [french]);
  assert.equal(f.remoteHead(), f.git('rev-parse', 'HEAD'));
  assert.equal(f.git('log', '-1', '--format=%ae'), botEmail);
  assert.match(f.git('log', '-1', '--format=%s'), /^fix\(dialtone-vue\): NO-JIRA /);
  const [create] = creates(f);
  assert.equal(creates(f).length, 1);
  assert.equal(create.args[create.args.indexOf('--base') + 1], 'staging');
  assert.equal(create.args[create.args.indexOf('--head') + 1], 'translation-sync');
  assert.equal(create.args[create.args.indexOf('--repo') + 1], 'example/dialtone');
  assert.match(readFileSync(f.summaryPath, 'utf8'), /Translation PR created:/);
  assert.equal(f.git('config', 'user.email'), 'fixture@example.invalid');
});

test('all 11 target locales are staged explicitly', t => {
  const f = fixture(t);
  const writes = Object.fromEntries(locales.map(locale => [`${localization}/${locale}.ftl`, translated]));
  passed(f.run({ writes }));
  assert.equal(f.git('diff', '--name-only', `${f.base}..HEAD`).split('\n').length, 11);
});

test('repeated runs reuse an existing PR without a duplicate commit or push', t => {
  const f = fixture(t);
  const config = { writes: { [french]: translated } };
  passed(f.run(config));
  const firstHead = f.remoteHead();
  f.freshCheckout();
  passed(f.run(config));
  assert.equal(f.remoteHead(), firstHead);
  assert.equal(pushes(f).length, 1);
  assert.equal(creates(f).length, 1);
});

test('the next run updates the same branch when another locale is published', t => {
  const f = fixture(t);
  passed(f.run({ writes: { [french]: translated } }));
  const firstHead = f.remoteHead();
  f.freshCheckout();
  passed(f.run({ writes: { [`${localization}/de-DE.ftl`]: translated } }));
  assert.notEqual(f.remoteHead(), firstHead);
  assert.equal(pushes(f).length, 2);
  assert.equal(creates(f).length, 1);
  assert.equal(f.git('show', `HEAD:${french}`), translated.trim());
});

for (const checkOutput of ['false\n', 'true\n']) {
  test(`retry recovers a pushed branch after PR failure with should-pull=${checkOutput.trim()}`, t => {
    const f = fixture(t);
    failed(f.run({ writes: { [french]: translated }, createExit: 23 }));
    const firstHead = f.remoteHead();
    f.freshCheckout();
    passed(f.run({ checkOutput }));
    assert.equal(f.remoteHead(), firstHead);
    assert.equal(pushes(f).length, 1);
    assert.equal(creates(f).length, 2);
  });
}

for (const config of [
  { checkExit: 17 },
  { checkOutput: 'false\n', checkExit: 17 },
  { checkOutput: '' },
  { checkOutput: 'unexpected\n' },
  { writes: { [french]: translated }, pullExit: 18 },
  { writes: { [`${localization}/en-US.ftl`]: 'LABEL = Unexpected\n' } },
  { writes: { 'unexpected.txt': 'unexpected\n' } },
  { writes: { 'README.md': 'Unexpected staged edit\n' }, stageWrites: true },
  { writes: { [french]: translated }, gitFail: ['commit'] },
  { gitFail: ['fetch'] },
  { gitFail: ['status'] },
  { gitFail: ['rev-parse', 'HEAD'] },
  { gitFail: ['ls-remote'] },
  { gitFail: ['diff', '--quiet'] },
  { gitFail: ['diff', '--cached', '--quiet'] },
]) {
  test(`failure before delivery is reported without pushing: ${JSON.stringify(config)}`, t => {
    const f = fixture(t);
    failed(f.run(config));
    assert.equal(pushes(f).length, 0);
    assert.equal(creates(f).length, 0);
  });
}

test('a rejected push fails before any PR operation', t => {
  const f = fixture(t);
  failed(f.run({ writes: { [french]: translated }, gitFail: ['push'] }));
  assert.equal(f.calls().filter(call => call.tool === 'gh').length, 0);
});

test('a GitHub list failure is not mistaken for an absent PR', t => {
  const f = fixture(t);
  failed(f.run({ writes: { [french]: translated }, listExit: 31 }));
  assert.equal(pushes(f).length, 1);
  assert.equal(creates(f).length, 0);
});

test('an empty successful create response fails and a retry finds the created PR', t => {
  const f = fixture(t);
  failed(f.run({ writes: { [french]: translated }, emptyUrl: true }));
  f.freshCheckout();
  passed(f.run({ checkOutput: 'false\n' }));
  assert.equal(creates(f).length, 1);
});

for (const path of [french, 'README.md']) {
  test(`an existing branch with a manual change to ${path} is preserved`, t => {
    const f = fixture(t);
    f.git('switch', '-qc', 'translation-sync');
    f.put(path, 'Manual edit\n');
    const manual = f.commit([path]);
    f.git('push', '-q', 'origin', 'translation-sync');
    f.freshCheckout();
    failed(f.run());
    assert.equal(f.remoteHead(), manual);
    assert.equal(pushes(f).length, 0);
    assert.equal(f.calls().filter(call => call.tool === 'pnpm').length, 0);
  });
}

test('an existing sync branch absorbs unrelated staging changes without losing translations', t => {
  const f = fixture(t);
  passed(f.run({ writes: { [french]: translated } }));
  f.freshCheckout();
  f.put('README.md', 'New staging content\n');
  f.commit(['README.md']);
  f.git('push', '-q', 'origin', 'staging');
  passed(f.run({ checkOutput: 'false\n' }));
  assert.equal(f.git('show', 'HEAD:README.md'), 'New staging content');
  assert.equal(f.git('show', `HEAD:${french}`), translated.trim());
  assert.equal(creates(f).length, 1);
});

test('a dirty checkout is rejected without changing or staging user work', t => {
  const f = fixture(t);
  f.put('README.md', 'User work\n');
  failed(f.run());
  assert.equal(f.git('diff', '--cached', '--name-only'), '');
  assert.equal(readFileSync(join(f.cwd, 'README.md'), 'utf8'), 'User work\n');
  assert.equal(f.calls().length, 2);
});

test('a merge conflict preserves the remote translation branch and stops before pulling', t => {
  const f = fixture(t);
  passed(f.run({ writes: { [french]: translated } }));
  const firstHead = f.remoteHead();
  f.freshCheckout();
  f.put(french, 'LABEL = Staging correction\n');
  f.commit([french]);
  f.git('push', '-q', 'origin', 'staging');
  const before = f.calls().filter(call => call.tool === 'pnpm').length;
  failed(f.run());
  assert.equal(f.remoteHead(), firstHead);
  assert.equal(f.calls().filter(call => call.tool === 'pnpm').length, before);
  assert.equal(creates(f).length, 1);
});

test('a merged translation branch does not create another PR after staging advances', t => {
  const f = fixture(t);
  passed(f.run({ writes: { [french]: translated } }));
  const firstHead = f.remoteHead();
  f.freshCheckout();
  f.git('merge', '--ff-only', firstHead);
  f.put('README.md', 'Later staging content\n');
  f.commit(['README.md']);
  f.git('push', '-q', 'origin', 'staging');
  passed(f.run({ checkOutput: 'false\n' }));
  assert.equal(pushes(f).length, 1);
  assert.equal(creates(f).length, 1);
});

test('invalid configuration fails before invoking translation tools', t => {
  const f = fixture(t);
  failed(f.run({}, { USE_FTL_FLOW: '' }));
  assert.equal(f.calls().filter(call => call.tool === 'pnpm').length, 0);
});
