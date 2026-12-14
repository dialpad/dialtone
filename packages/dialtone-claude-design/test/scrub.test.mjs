/**
 * The scrub check: what it refuses, what its CLI prints, what the pre-push hook reads, and the package passing it.
 * Run: node --test packages/dialtone-claude-design/test/scrub.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { prePushTargets, scrubText } from '../scrub.mjs';

const SCRUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../scrub.mjs');
const SUMMARY = (n) => `scrub: ${n} finding(s). Remove them; the matched text isn't printed.\n`;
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

const scrubFile = (name, text) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'scrub-')), name);
  fs.writeFileSync(file, text);
  return { file, run: spawnSync(process.execPath, [SCRUB, path.dirname(file)], { encoding: 'utf8' }) };
};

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

describe('scrubText', () => {
  it('flags each kind of private string', () => {
    const text = Object.values(SEEDED).join('\n');
    assert.deepEqual(scrubText(text).map(f => f.pattern), Object.keys(SEEDED));
  });

  it('passes the team address and reserved example addresses', () => {
    assert.deepEqual(scrubText(join('dialtone', '@dialpad.com, john', '@example.com')), []);
  });

  it('refuses private terms in any case', () => {
    assert.deepEqual(scrubText('Built by ALEX', { terms: ['alex'] }), [{ line: 1, pattern: 'private term' }]);
  });
});

describe('the CLI', () => {
  it('names the file, line and kind of a finding, and never what it matched', () => {
    const { file, run } = scrubFile('notes.md', `ok\n${SEEDED['local path']}\n`);
    assert.equal(run.status, 1);
    assert.equal(run.stderr, `scrub: ${path.relative(process.cwd(), file)}:2: local path\n${SUMMARY(1)}`);
  });

  it('shows a file whose name is itself a finding by number', () => {
    const { run } = scrubFile(`notes-${SEEDED.uuid}.md`, `${SEEDED['local path']}\n`);
    assert.equal(run.status, 1);
    assert.equal(run.stderr, `scrub: file #1 (its name has a finding):1: local path\nscrub: file names:1: uuid\n${SUMMARY(2)}`);
  });

  it('passes the package and its guide page', () => {
    const run = spawnSync(process.execPath, [SCRUB], { encoding: 'utf8' });
    assert.equal(run.stderr, '');
    assert.equal(run.status, 0);
  });
});

describe('prePushTargets', () => {
  it('reads what each outgoing commit added, not only the tip', () => {
    const file = 'packages/dialtone-claude-design/notes.md';
    const { dir, tip, first } = repoWith([[file, `${SEEDED['local path']}\n`], [file, 'cleaned up\n']]);
    const found = prePushTargets(pushOf(tip), { repo: dir }).filter(t => scrubText(t.text).length).map(t => t.name);
    assert.deepEqual(found, [`${file} (${first.slice(0, 9)})`]);
  });

  it('has nothing to read when no outgoing commit touches its scope', () => {
    const { dir, tip } = repoWith([['packages/dialtone-vue/notes.md', `${SEEDED['local path']}\n`]]);
    assert.deepEqual(prePushTargets(pushOf(tip), { repo: dir }), []);
  });
});
