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
  ([px, stop]) => {
    assert.match(stop, /-negative$/, `${px} no longer generates a negative value`);
    return [px.slice(1), stop.replace('-negative', '')];
  },
);
const positives = sizes => entries(Object.entries(sizes).filter(([px]) => !px.startsWith('n')), entry => entry);
const drifted = name => `${name} has drifted from postcss/constants.cjs: ` +
  'update utility-class-to-token-stops.mjs to match';
const matches = (name, expected) => assert.deepEqual(map(name), expected, drifted(name));

describe('utility-class maps match postcss/constants.cjs', () => {
  it('SIZING_MAP covers every layout stop, plus zero', () => {
    // A number stop is on the 64px base (stop × 64 / 100); an 'Npx' stop is that many pixels.
    // 0 is not a layout stop: d-{prefix}-0 is generated beside the legacy d-{prefix}0.
    matches('SIZING_MAP', {
      0: '0',
      ...entries(constants.LAYOUT_STOPS,
        stop => typeof stop === 'string' ? [parseInt(stop, 10), stop] : [stop * 64 / 100, String(stop)]),
    });
  });

  for (const name of ['GAP_SPACES_SPACING', 'MARGIN_SIZES_SPACING', 'PADDING_SIZES_SPACING', 'POSITION_SIZES_SPACING']) {
    it(`SPACING_MAP matches ${name}`, () => matches('SPACING_MAP', positives(constants[name])));
  }

  for (const name of ['SPACING_MAP', 'NEGATIVE_SPACING_MAP']) {
    it(`every ${name} replacement stop is a spacing stop`, () => {
      const stops = new Set(constants.SPACING_STOPS.map(String));
      assert.deepEqual(Object.values(map(name)).filter(stop => !stops.has(stop)), [], drifted(name));
    });
  }

  for (const name of ['MARGIN_SIZES_SPACING', 'POSITION_SIZES_SPACING']) {
    it(`NEGATIVE_SPACING_MAP matches ${name}`, () => {
      // No d-*n20 class was ever generated, but the lint rules rely on the map
      // naming d-*-n250 for it, so it stays as the one exception. It comes first,
      // so a generated n20 would override it and fail here.
      matches('NEGATIVE_SPACING_MAP', { 20: '250', ...negatives(constants[name]) });
    });
  }

  it('RADIUS_MAP matches the numeric radius stops', () => {
    const numeric = constants.RADIUS_STOPS.filter(({ legacyPx }) => /^\d+$/.test(legacyPx));
    matches('RADIUS_MAP', entries(numeric, ({ stop, legacyPx }) => [legacyPx, stop]));
  });
});
