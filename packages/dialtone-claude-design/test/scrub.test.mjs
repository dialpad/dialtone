import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { prePushTargets, scrubText } from '../scrub.mjs';

const SCRUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../scrub.mjs');
// Seeded private strings are put together at run time, so this file passes the scrub itself.
const join = (...parts) => parts.join('');
const SEEDED = {
  'local path': join('/Use', 'rs/someone/src/dialtone'),
  'home path': join('see ', '~', '/Notes/plan.md'),
  'scratch folder': join('in ', '.te', 'mp/plan.md'),
  'claude.ai link': join('https://claude', '.ai/artifact/abc'),
  'artifact version id': join('17972812', '00-c469'),
  uuid: join('6c8c9b8d', '-244a-4cd3-befd-740da1abf499'),
  'email address': join('someone', '@', 'dialpad.com'),
  'private host': join('https://dialpad', '.atlassian.net/browse/DLT-1'),
  credential: join('gh', 'p_', 'a'.repeat(30)),
};

test('flags each kind of private string', () => {
  const text = Object.values(SEEDED).join('\n');
  assert.deepEqual(scrubText(text).map(f => f.pattern), Object.keys(SEEDED));
});

test('passes the team address and reserved example addresses', () => {
  assert.deepEqual(scrubText(join('dialtone', '@dialpad.com, john', '@example.com')), []);
});

test('refuses private terms in any case', () => {
  assert.deepEqual(scrubText('Built by ALEX', { terms: ['alex'] }), [{ line: 1, pattern: 'private term' }]);
});

test('the CLI fails on a seeded file without printing what it found', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrub-'));
  fs.writeFileSync(path.join(dir, 'notes.md'), `ok\n${SEEDED['local path']}\n`);
  const r = spawnSync(process.execPath, [SCRUB, dir], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /notes\.md:2: local path/);
  assert.ok(!r.stderr.includes(SEEDED['local path']));
});

test('the CLI withholds a file name that is itself a finding', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrub-'));
  const name = `notes-${SEEDED.uuid}.md`;
  fs.writeFileSync(path.join(dir, name), `${SEEDED['local path']}\n`);
  const r = spawnSync(process.execPath, [SCRUB, dir], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.ok(!r.stderr.includes(name));
});

// A throwaway repository: each commit writes one file, and the push sends every commit (it has no remote).
function repoWith (commits) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrub-push-'));
  const git = (...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  for (const [file, text] of commits) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
    git('add', file);
    git('commit', '-q', '-m', `edit ${file}`);
  }
  return { dir, tip: git('rev-parse', 'HEAD'), first: git('rev-list', '--max-parents=0', 'HEAD') };
}
const pushOf = (tip) => `refs/heads/main ${tip} refs/heads/main ${'0'.repeat(40)}\n`;

test('the pre-push check reads what each outgoing commit added, not only the tip', () => {
  const file = 'packages/dialtone-claude-design/notes.md';
  const { dir, tip, first } = repoWith([[file, `${SEEDED['local path']}\n`], [file, 'cleaned up\n']]);
  const found = prePushTargets(pushOf(tip), { repo: dir }).filter(t => scrubText(t.text).length).map(t => t.name);
  assert.deepEqual(found, [`${file} (${first.slice(0, 9)})`]);
});

test('the pre-push check has nothing to read when no outgoing commit touches its scope', () => {
  const { dir, tip } = repoWith([['packages/dialtone-vue/notes.md', `${SEEDED['local path']}\n`]]);
  assert.deepEqual(prePushTargets(pushOf(tip), { repo: dir }), []);
});

test('the package and its guide page pass', () => {
  const r = spawnSync(process.execPath, [SCRUB], { encoding: 'utf8' });
  assert.equal(r.stderr, '');
  assert.equal(r.status, 0);
});
