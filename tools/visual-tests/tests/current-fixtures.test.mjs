import test from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import {
  currentFixtureArgs,
  currentTooltipViews,
  composeCurrentViews,
  assertCurrentViews,
  assertCurrentViewPixels,
} from '../lib/current-fixture-policy.mjs';

test('capture-only argument repairs reject source drift and leave unrelated stories alone', () => {
  assert.deepEqual(currentFixtureArgs('ordinary', {}), {});
  assert.deepEqual(
    currentFixtureArgs('components-resizable--right-to-left', {
      direction: 'row',
    }),
    { direction: 'column' },
  );
  assert.deepEqual(
    currentFixtureArgs('components-emoji--custom-emoji', { code: ':shipit:' }),
    { code: ':blinkingguy:' },
  );
  assert.throws(() =>
    currentFixtureArgs('components-resizable--right-to-left', {
      direction: 'column',
    }),
  );
  assert.throws(() =>
    currentFixtureArgs('components-emoji--custom-emoji', { code: ':new:' }),
  );
});

test('the 19 isolated tooltip crops preserve native RGBA pixels and complete ordered evidence', () => {
  const original = new PNG({ width: 1280, height: 1024 });
  original.data.fill(255);
  // Distinct rows and alpha values catch scaling, offset and alpha conversion bugs.
  for (let y = 0; y < 1024; y++)
    original.data.fill(y % 256, y * 1280 * 4, (y + 1) * 1280 * 4);
  const bytes = PNG.sync.write(original);
  const frames = currentTooltipViews.map((view, i) => ({
    ...view,
    png: bytes,
    top: i,
    bottom: i + 60,
    pixelStability: { matched: true, attempts: 2 },
  }));
  const result = composeCurrentViews(frames);
  const state = {
    id: 'components-tooltip--variants',
    views: result.views,
    clip: result.clip,
  };
  assertCurrentViewPixels(result.png, state);
  const decoded = PNG.sync.read(result.png);
  let y = 0;
  for (const frame of frames) {
    assert.ok(
      decoded.data
        .subarray(y * 1280 * 4, (y + 60) * 1280 * 4)
        .equals(
          original.data.subarray(frame.top * 1280 * 4, frame.bottom * 1280 * 4),
        ),
    );
    y += 60;
  }
  assert.throws(() => composeCurrentViews(frames.slice(1)));
  assert.throws(() => composeCurrentViews([...frames].reverse()));
  assert.throws(() =>
    composeCurrentViews(frames.map((f, i) => (i ? f : { ...f, bottom: 1025 }))),
  );
  for (const alter of [
    (s) => s.views.pop(),
    (s) => {
      s.views[0].pixelStability.matched = false;
    },
    (s) => {
      s.views[0].sourceTop = 1024;
    },
    (s) => {
      s.views[1].y++;
    },
    (s) => {
      s.clip.height++;
    },
  ]) {
    const changed = structuredClone(state);
    alter(changed);
    assert.throws(() => assertCurrentViews(changed));
  }
  decoded.data[0] ^= 1;
  assert.throws(() => assertCurrentViewPixels(PNG.sync.write(decoded), state));
});
