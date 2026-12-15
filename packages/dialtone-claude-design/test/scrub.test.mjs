/**
 * The scrub check: what it refuses, what its CLI prints, and the package passing it.
 * Run: node --test packages/dialtone-claude-design/test/scrub.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scrubText } from '../scrub.mjs';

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
  'private link': join('https://www.fig', 'ma.com/design/AbC123/Plan'),
  'internal host': join('https://wiki.', 'dialpad.com/x'),
  'encoded email': join('someone', '&#64;', 'dialpad.com'),
};
// Credential shapes beyond the first one above, one per line.
const CREDENTIALS = [
  join('github', '_pat_', 'a'.repeat(30)), join('np', 'm_', 'a'.repeat(36)), join('AI', 'za', 'a'.repeat(35)),
  join('-----BEGIN ', 'PRIVATE KEY-----'), join('xa', 'pp-1-', 'a'.repeat(20)), join('AS', 'IA', 'A'.repeat(16)),
];

// A terms file in the caller's environment mustn't change what the CLI tests see.
const ISOLATED = { ...process.env, DIALTONE_SCRUB_TERMS: '' };
const scrubFile = (name, text) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'scrub-')), name);
  fs.writeFileSync(file, text);
  return { file, run: spawnSync(process.execPath, [SCRUB, path.dirname(file)], { encoding: 'utf8', env: ISOLATED }) };
};

describe('scrubText', () => {
  it('flags each kind of private string', () => {
    const text = Object.values(SEEDED).join('\n');
    assert.deepEqual(scrubText(text).map(f => f.pattern), Object.keys(SEEDED));
  });

  it('flags each credential shape', () => {
    assert.deepEqual(scrubText(CREDENTIALS.join('\n')).map(f => f.pattern), CREDENTIALS.map(() => 'credential'));
  });

  it('flags a Dialpad host at any depth', () => {
    assert.deepEqual(scrubText(join('https://a.b.', 'dialpad.com/x')).map(f => f.pattern), ['internal host']);
  });

  it('passes the team address, reserved example addresses and the public hosts the system links to', () => {
    assert.deepEqual(scrubText(join('dialtone', '@dialpad.com, john', '@example.com, jane', '&#64;', 'example.org')), []);
    assert.deepEqual(scrubText('https://dialtone.dialpad.com/components/ and https://www.dialpad.com and https://dialpad.com'), []);
  });

  it('refuses private terms in any case', () => {
    assert.deepEqual(scrubText('Built by ALEX', { terms: ['aLeX'] }), [{ line: 1, pattern: 'private term' }]);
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
    const run = spawnSync(process.execPath, [SCRUB], { encoding: 'utf8', env: ISOLATED });
    assert.equal(run.stderr, '');
    assert.equal(run.status, 0);
  });
});
