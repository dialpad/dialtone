import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const referenceRoot = fileURLToPath(
  new URL('../percy-reference/', import.meta.url),
);
export const parityOutput = fileURLToPath(
  new URL('../test-output/percy-parity/', import.meta.url),
);
export const parityViewport = Object.freeze({ width: 1280, height: 1024 });

export function readReferenceExport(root = referenceRoot) {
  const manifest = JSON.parse(
    readFileSync(path.join(root, 'manifest.json'), 'utf8'),
  );
  assert.equal(manifest.schemaVersion, 1, 'Unsupported Percy export schema');
  assert.equal(
    manifest.approvedBuild.status,
    'auto-approved',
    'Expected the pinned approved build',
  );
  assert.match(manifest.approvedBuild.sourceCommit, /^[a-f0-9]{40}$/);
  assert.match(manifest.sourceFingerprint, /^[a-f0-9]{64}$/);
  assert.match(manifest.indexHash, /^[a-f0-9]{64}$/);
  assert.deepEqual(manifest.capture.viewport, parityViewport);
  assert.equal(manifest.capture.reducedMotion, 'no-preference');
  assert.equal(manifest.capture.clock, 'native');
  assert.equal(manifest.capture.scrollableWidth, 'clip-to-viewport');
  const ids = new Set(),
    names = new Set(),
    snapshots = new Set();
  assert.equal(
    manifest.stories.length,
    manifest.approvedBuild.snapshotCount,
    'Incomplete Percy export',
  );
  for (const story of manifest.stories) {
    assert.match(story.id, /^[a-z0-9][a-z0-9-]*$/);
    assert.ok(
      !ids.has(story.id) &&
        !names.has(story.name) &&
        !snapshots.has(story.snapshotId),
      'Duplicate Percy reference',
    );
    ids.add(story.id);
    names.add(story.name);
    snapshots.add(story.snapshotId);
    assert.ok(Number.isSafeInteger(story.snapshotId) && story.snapshotId > 0);
    assert.equal(
      story.file,
      `pngs/${story.id}.png`,
      'Reference path must use its story ID',
    );
    const file = path.join(root, story.file);
    assert.equal(
      realpathSync(file),
      path.join(realpathSync(root), story.file),
      'Reference symlinks are not supported',
    );
    const png = readFileSync(file);
    assert.equal(
      png.subarray(0, 8).toString('hex'),
      '89504e470d0a1a0a',
      'Expected a PNG original',
    );
    assert.equal(
      createHash('sha256').update(png).digest('hex'),
      story.sha256,
      `Changed Percy reference: ${story.id}`,
    );
    assert.equal(png.readUInt32BE(16), story.width);
    assert.equal(png.readUInt32BE(20), story.height);
    assert.equal(story.width, parityViewport.width);
    assert.ok(story.height >= parityViewport.height);
    assert.ok(!story.percy.skip, 'Skipped story in approved export');
    assert.ok(
      [
        'url-initial-state',
        'closed-popover',
        'closed-emoji-picker',
        'composite-tooltips',
      ].includes(story.stateCheck),
    );
  }
  assert.deepEqual(
    readdirSync(path.join(root, 'pngs')).sort(),
    [...ids].map((id) => `${id}.png`).sort(),
    'Unmapped reference images',
  );
  return manifest;
}

export function assertApprovedCommit(manifest, provenance) {
  assert.equal(
    provenance.sourceCommit,
    manifest.approvedBuild.sourceCommit,
    'Percy parity requires the exact approved source commit',
  );
  if (provenance.captureCommit !== undefined) {
    assert.equal(
      provenance.captureCommit,
      manifest.approvedBuild.sourceCommit,
      'Percy parity requires the checked-out approved source commit',
    );
  }
}

export function assertParitySource(manifest, provenance) {
  assertApprovedCommit(manifest, provenance);
  assert.equal(
    provenance.sourceFingerprint,
    manifest.sourceFingerprint,
    'Percy parity requires unchanged exported rendering sources',
  );
  assert.equal(
    provenance.indexHash,
    manifest.indexHash,
    'Storybook index differs from the approved export',
  );
}

export function assertCaptureOnly(args) {
  // Updates/config overrides are deliberately absent from this capture-only route.
  for (let i = 0; i < args.length; i++) {
    if (['--list', '--diagnostic-arm64'].includes(args[i])) continue;
    if (['--grep', '-g'].includes(args[i]) && args[i + 1]) {
      i++;
      continue;
    }
    throw new Error(`Unsupported Percy capture argument: ${args[i]}`);
  }
}
