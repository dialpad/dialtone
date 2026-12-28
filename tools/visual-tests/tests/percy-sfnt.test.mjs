import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { inspectSfnt } from '../lib/percy-sfnt.mjs';
import { fontFixture } from './helpers/sfnt.mjs';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
test('font inspection records version and per-table identities without changing bytes', () => {
  const bytes = fontFixture(),
    original = Buffer.from(bytes),
    result = inspectSfnt(bytes, hash);
  assert.deepEqual(result.versionStrings, ['Version fixture']);
  assert.deepEqual(Object.keys(result.tables), [
    'head',
    'name',
    'cmap',
    'glyf',
    'hmtx',
  ]);
  assert.equal(result.tables.glyf, hash(Buffer.from([2, 3])));
  assert.deepEqual(bytes, original);
});
test('font inspection rejects truncated, duplicate, overlapping-directory and out-of-bounds tables', () => {
  const mutations = [
    (b) => b.subarray(0, 10),
    (b) => {
      b.writeUInt32BE(0x74746366);
      return b;
    },
    (b) => {
      b.writeUInt16BE(129, 4);
      return b;
    },
    (b) => {
      b.write('head', 28);
      return b;
    },
    (b) => {
      b.writeUInt32BE(0xffffffff, 20);
      return b;
    },
    (b) => {
      b.writeUInt32BE(0xffffffff, 24);
      return b;
    },
    (b) => {
      b.writeUInt32BE(1, 20);
      return b;
    },
  ];
  for (const mutate of mutations)
    assert.throws(
      () => inspectSfnt(mutate(fontFixture()), hash),
      /Invalid diagnostic TrueType/,
    );
});
test('font inspection rejects invalid name records or missing version evidence', () => {
  for (const action of ['directory', 'string', 'version']) {
    const bytes = fontFixture(),
      start = bytes.readUInt32BE(12 + 16 + 8);
    if (action === 'directory') bytes.writeUInt16BE(0xffff, start + 2);
    if (action === 'string') bytes.writeUInt16BE(0xffff, start + 16);
    if (action === 'version') bytes.writeUInt16BE(4, start + 12);
    assert.throws(
      () => inspectSfnt(bytes, hash),
      /Invalid diagnostic TrueType/,
    );
  }
});
