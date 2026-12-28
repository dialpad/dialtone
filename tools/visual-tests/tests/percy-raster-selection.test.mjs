import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  rasterProfiles,
  rasterStories,
  rasterPreset,
  assertRasterTypography,
} from '../lib/percy-raster.mjs';
import {
  diagnosticBatch,
  captureOutput,
  rasterRoot,
  diagnosticSelection,
} from '../lib/percy-diagnostic.mjs';
import { readReferenceExport } from '../lib/percy-reference.mjs';

test('raster batch has 20 fixed cases and preserves legacy discovery/output roots', () => {
  const batch = diagnosticBatch('font-raster');
  assert.equal(Object.keys(batch.profiles).length, 5);
  assert.equal(batch.root, rasterRoot);
  assert.equal(
    Object.keys(batch.profiles).flatMap(diagnosticSelection).length,
    20,
  );
  assert.equal(rasterStories.length, 4);
  const ids = new Set(readReferenceExport().stories.map((s) => s.id));
  assert.ok(rasterStories.every((id) => ids.has(id)));
  for (const [name, profile] of Object.entries(batch.profiles)) {
    assert.deepEqual(profile.args, ['--disable-lcd-text']);
    assert.equal(profile.execution, 'docker');
    assert.ok(
      captureOutput(name).startsWith(
        path.join(rasterRoot, 'profiles') + path.sep,
      ),
    );
  }
  assert.equal(
    Object.keys(diagnosticBatch().profiles).flatMap(diagnosticSelection).length,
    60,
  );
  assert.equal(
    Object.keys(diagnosticBatch('font-ab').profiles).flatMap(
      diagnosticSelection,
    ).length,
    42,
  );
  assert.throws(() => rasterPreset('raster-unknown'), /Unknown/);
});

test('raster glyph audit checks the story-specific family and leaves ordinary captures alone', () => {
  const profile = rasterProfiles['raster-control'];
  const glyphs = (familyName) => ({
    nodes: [{ fonts: [{ glyphCount: 4, familyName }] }],
  });
  assert.doesNotThrow(() =>
    assertRasterTypography(
      glyphs('Liberation Sans'),
      profile,
      'components-badge--default',
    ),
  );
  assert.doesNotThrow(() =>
    assertRasterTypography(
      glyphs('Liberation Mono'),
      profile,
      'components-codeblock--default',
    ),
  );
  assert.throws(
    () =>
      assertRasterTypography(
        glyphs('Liberation Sans'),
        profile,
        'components-codeblock--default',
      ),
    /Unexpected/,
  );
  assert.throws(
    () =>
      assertRasterTypography(
        { nodes: [] },
        profile,
        'components-badge--default',
      ),
    /Missing/,
  );
  assert.throws(
    () =>
      assertRasterTypography(
        glyphs('Fallback'),
        profile,
        'components-badge--default',
      ),
    /Unexpected/,
  );
  assert.throws(
    () =>
      assertRasterTypography(glyphs('Liberation Sans'), profile, 'arbitrary'),
    /Unexpected raster story/,
  );
  assert.doesNotThrow(() => assertRasterTypography({ nodes: [] }, undefined));
});
