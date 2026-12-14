import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scrubText } from '../scrub.mjs';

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

test('exempts an email address that is already public, never a path', () => {
  const isPublic = () => true;
  assert.deepEqual(scrubText(`${SEEDED['email address']}\n${SEEDED['local path']}`, { isPublic }), [{ line: 2, pattern: 'local path' }]);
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

test('the package, its workflow and its guide page pass', () => {
  const r = spawnSync(process.execPath, [SCRUB], { encoding: 'utf8' });
  assert.equal(r.stderr, '');
  assert.equal(r.status, 0);
});
