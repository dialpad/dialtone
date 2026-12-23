import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  readReferenceExport,
  referenceRoot,
  assertCaptureOnly,
  assertApprovedCommit,
  assertParitySource,
} from '../lib/percy-reference.mjs';
import { serializePercyArgs } from '../lib/percy-story.ts';

const complete = () =>
  JSON.parse(readFileSync(path.join(referenceRoot, 'manifest.json'), 'utf8'));
function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'percy-reference-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const manifest = complete();
  manifest.stories = [manifest.stories[0]];
  manifest.approvedBuild.snapshotCount = 1;
  mkdirSync(path.join(root, 'pngs'));
  const image = readFileSync(
    path.join(referenceRoot, manifest.stories[0].file),
  );
  const imageFile = path.join(root, manifest.stories[0].file);
  writeFileSync(imageFile, image);
  const save = () =>
    writeFileSync(path.join(root, 'manifest.json'), JSON.stringify(manifest));
  save();
  return { root, manifest, imageFile, save };
}

test('the complete approved export has 287 unique intact original PNGs', () => {
  const manifest = readReferenceExport();
  assert.equal(manifest.stories.length, 287);
  assert.equal(manifest.approvedBuild.id, 56451580);
  assert.equal(
    manifest.approvedBuild.sourceCommit,
    '9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3',
  );
  assert.ok(
    manifest.stories.some((s) => s.id === 'components-image-viewer--variants'),
  );
  assert.ok(
    manifest.stories.some((s) => s.stateCheck === 'composite-tooltips'),
  );
});

test('corrupted, incomplete and unmapped exports fail before capture', (t) => {
  const f = fixture(t);
  assert.doesNotThrow(() => readReferenceExport(f.root));
  writeFileSync(f.imageFile, 'corrupted');
  assert.throws(() => readReferenceExport(f.root), /PNG original/);
  f.manifest.approvedBuild.snapshotCount = 2;
  f.save();
  assert.throws(() => readReferenceExport(f.root), /Incomplete/);
  f.manifest.approvedBuild.snapshotCount = 1;
  f.save();
  const original = readFileSync(
    path.join(referenceRoot, f.manifest.stories[0].file),
  );
  writeFileSync(f.imageFile, original);
  writeFileSync(path.join(f.root, 'pngs/unmapped.png'), original);
  assert.throws(() => readReferenceExport(f.root), /Unmapped/);
});

test('path traversal and symlinked images are rejected', (t) => {
  const f = fixture(t);
  f.manifest.stories[0].file = '../escaped.png';
  f.save();
  assert.throws(() => readReferenceExport(f.root), /Reference path/);
  f.manifest.stories[0].file = `pngs/${f.manifest.stories[0].id}.png`;
  f.save();
  rmSync(f.imageFile);
  symlinkSync(
    path.join(referenceRoot, f.manifest.stories[0].file),
    f.imageFile,
  );
  assert.throws(() => readReferenceExport(f.root), /symlinks/);
});

test('changed pixel bytes or recorded image dimensions are refused', (t) => {
  const f = fixture(t);
  const bytes = readFileSync(f.imageFile);
  bytes[bytes.length - 1] ^= 1;
  writeFileSync(f.imageFile, bytes);
  assert.throws(() => readReferenceExport(f.root), /Changed Percy reference/);
  f.manifest.stories[0].sha256 = createHash('sha256')
    .update(bytes)
    .digest('hex');
  f.manifest.stories[0].height++;
  f.save();
  assert.throws(() => readReferenceExport(f.root));
});

test('source or story selection drift cannot reuse the approved export silently', () => {
  const manifest = complete();
  const provenance = {
    sourceCommit: manifest.approvedBuild.sourceCommit,
    sourceFingerprint: manifest.sourceFingerprint,
    indexHash: manifest.indexHash,
  };
  assert.doesNotThrow(() => assertParitySource(manifest, provenance));
  assert.throws(
    () =>
      assertParitySource(manifest, {
        ...provenance,
        sourceFingerprint: 'changed',
      }),
    /unchanged exported/,
  );
  assert.throws(
    () => assertParitySource(manifest, { ...provenance, indexHash: 'changed' }),
    /index differs/,
  );
});

test('a later commit cannot reuse the approved source or an older build stamp', () => {
  const manifest = complete();
  const approved = manifest.approvedBuild.sourceCommit;
  const provenance = {
    sourceCommit: approved,
    captureCommit: approved,
    sourceFingerprint: manifest.sourceFingerprint,
    indexHash: manifest.indexHash,
  };
  assert.doesNotThrow(() =>
    assertApprovedCommit(manifest, { sourceCommit: approved }),
  );
  assert.doesNotThrow(() => assertParitySource(manifest, provenance));
  assert.throws(
    () => assertApprovedCommit(manifest, { sourceCommit: 'f'.repeat(40) }),
    /exact approved/,
  );
  assert.throws(
    () =>
      assertParitySource(manifest, {
        ...provenance,
        sourceCommit: 'f'.repeat(40),
      }),
    /exact approved/,
  );
  assert.throws(
    () =>
      assertParitySource(manifest, {
        ...provenance,
        captureCommit: 'f'.repeat(40),
      }),
    /checked-out approved/,
  );
});

test('capture-only CLI accepts filtering/listing and rejects update/config overrides', () => {
  assert.doesNotThrow(() => assertCaptureOnly(['--list']));
  assert.doesNotThrow(() =>
    assertCaptureOnly(['--grep', 'components-modal', '--diagnostic-arm64']),
  );
  for (const args of [
    ['--update'],
    ['-u'],
    ['--update-snapshots=all'],
    ['--config', 'other.ts'],
    ['--grep'],
  ]) {
    assert.throws(() => assertCaptureOnly(args), /Unsupported/);
  }
});

test('URL args preserve Percy booleans and typed Date values without pilot remounts', () => {
  assert.equal(
    serializePercyArgs({
      open: true,
      showSkeleton: false,
      limit: 10,
      seed: 'a b',
    }),
    'open:true;showSkeleton:false;limit:10;seed:a+b',
  );
  assert.equal(
    serializePercyArgs({ date: new Date('2023-01-01T00:00:00Z'), empty: null }),
    'date:!date(2023-01-01T00:00:00.000Z);empty:!null',
  );
  assert.throws(
    () => serializePercyArgs({ date: '2023-01-01T00:00:00.000Z' }),
    /Unsupported/,
  );
  assert.throws(
    () => serializePercyArgs({ 'seed&other': 'value' }),
    /Unsupported/,
  );
  assert.throws(
    () => serializePercyArgs({ nested: { value: true } }),
    /Unsupported/,
  );
});
