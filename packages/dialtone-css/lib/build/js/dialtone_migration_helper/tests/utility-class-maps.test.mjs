// The pixel → token stop maps in utility-class-to-token-stops are written by hand.
// Each must list exactly what postcss/constants.cjs generates classes from.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';
import { extractMap } from '../../../../../../../scripts/lib/migration-guidance.mjs';

const constants = createRequire(import.meta.url)('../../../../../postcss/constants.cjs');
const config = readFileSync(new URL('../configs/utility-class-to-token-stops.mjs', import.meta.url), 'utf8');
const map = name => extractMap(config, name);
const entries = (list, toEntry) => Object.fromEntries(list.map(toEntry));
const negatives = sizes => entries(
  Object.entries(sizes).filter(([px]) => px.startsWith('n')),
  ([px, stop]) => [px.slice(1), stop.replace('-negative', '')],
);
const positives = sizes => entries(Object.entries(sizes).filter(([px]) => !px.startsWith('n')), entry => entry);

describe('utility-class maps match postcss/constants.cjs', () => {
  it('SIZING_MAP covers every layout stop', () => {
    // A number stop is on the 64px base (stop × 64 / 100); an 'Npx' stop is that many pixels.
    assert.deepEqual(map('SIZING_MAP'), entries(constants.LAYOUT_STOPS,
      stop => typeof stop === 'string' ? [parseInt(stop, 10), stop] : [stop * 64 / 100, String(stop)]));
  });

  for (const name of ['GAP_SPACES_SPACING', 'MARGIN_SIZES_SPACING', 'PADDING_SIZES_SPACING', 'POSITION_SIZES_SPACING']) {
    it(`SPACING_MAP matches ${name}`, () => assert.deepEqual(map('SPACING_MAP'), positives(constants[name])));
  }

  for (const name of ['MARGIN_SIZES_SPACING', 'POSITION_SIZES_SPACING']) {
    it(`NEGATIVE_SPACING_MAP matches ${name}`, () => {
      // No d-*n20 class was ever generated, but the lint rules rely on the map
      // naming d-*-n250 for it, so it stays as the one exception.
      assert.deepEqual(map('NEGATIVE_SPACING_MAP'), { ...negatives(constants[name]), 20: '250' });
    });
  }

  it('RADIUS_MAP matches the numeric radius stops', () => {
    const numeric = constants.RADIUS_STOPS.filter(({ legacyPx }) => /^\d+$/.test(legacyPx));
    assert.deepEqual(map('RADIUS_MAP'), entries(numeric, ({ stop, legacyPx }) => [legacyPx, stop]));
  });
});
