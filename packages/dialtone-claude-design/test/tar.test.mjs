/**
 * The release archive: the same files make the same bytes, and tar reads them back.
 * Run: node --test packages/dialtone-claude-design/test/tar.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { deterministicTarGz } from '../lib/tar.mjs';

const MTIME = 1765000000;
// "a-b.txt" sorts before "a/one.html" ('-' < '/'), but a folder walk reaches a/ first: the archive must use path order,
// which doesn't depend on how a file system lists a folder.
const FILES = { 'project/a/one.html': '<p>one</p>\n', 'project/a/two.css': '', 'project/a-b.txt': 'second\n' };

// Writes FILES under a new folder in the given order, then gives each file the given modification time.
function folder (order, fileTime) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-design-tar-'));
  for (const rel of order) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), FILES[rel]);
    fs.utimesSync(path.join(root, rel), fileTime, fileTime);
  }
  return root;
}

describe('deterministicTarGz', () => {
  it('makes the same archive from the same files, whatever their order on disk and their times', () => {
    const keys = Object.keys(FILES);
    const a = deterministicTarGz(folder(keys, 1000), 'project', MTIME);
    const b = deterministicTarGz(folder([...keys].reverse(), 2000000), 'project', MTIME);
    assert.ok(a.equals(b));
  });

  it('lists the files in path order and extracts with tar to the same files', () => {
    const archive = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'claude-design-tar-')), 'out.tar.gz');
    fs.writeFileSync(archive, deterministicTarGz(folder(Object.keys(FILES), 1000), 'project', MTIME));
    assert.deepEqual(execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n'), Object.keys(FILES).sort());
    const into = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-design-tar-'));
    execFileSync('tar', ['-xzf', archive, '-C', into]);
    for (const [rel, text] of Object.entries(FILES)) {
      assert.equal(fs.readFileSync(path.join(into, rel), 'utf8'), text);
      assert.equal(fs.statSync(path.join(into, rel)).mtimeMs, MTIME * 1000);
    }
  });
});
