import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';

export const currentEmojiFixtureSHA256 =
  '12ee01e1dad2747ac55c3cf794543b16fd1e7fc3a7132f42bdce1da0e522000b';

// Manual current-source views only. Never imported by Percy or the canonical pilot.
export const currentTooltipViews = [
  ...['bottom', 'right', 'left', 'top'].flatMap((side) =>
    [side, `${side}-start`, `${side}-end`].map((name) => ({
      name,
      anchor: name,
    })),
  ),
  { name: 'circle-button', anchor: 'Circle button tooltip' },
  { name: 'link', anchor: 'Link Tooltip' },
  { name: 'without-arrow', anchor: 'Without Arrow + Open' },
  { name: 'click-open', anchor: 'Open on click', clickToOpen: true },
  { name: 'custom-theme', anchor: 'Custom Theme' },
  { name: 'inverted', anchor: 'Inverted' },
  { name: 'external-anchor', anchor: 'External anchor' },
];
export function currentFixtureNames(id) {
  return (
    {
      'components-box--variants': ['box-gallery-wrap'],
      'components-text--variants': ['text-headline-wrap'],
      'components-resizable--right-to-left': ['rtl-story-column'],
      'components-emoji--custom-emoji': ['registered-custom-emoji'],
      'components-tooltip--variants': ['isolated-tooltip-views'],
    }[id] ?? []
  );
}
export function currentFixtureArgs(id, values) {
  if (id === 'components-resizable--right-to-left') {
    assert.equal(
      values.direction,
      'row',
      'Review changed RTL source direction',
    );
    return { direction: 'column' };
  }
  if (id === 'components-emoji--custom-emoji') {
    assert.equal(values.code, ':shipit:', 'Review changed custom emoji source');
    return { code: ':blinkingguy:' };
  }
  return {};
}
const digest = (data) => createHash('sha256').update(data).digest('hex');

// Preserve decoded native pixels; concatenate vertical crops, without scaling,
// drawing labels, replacing content or using a comparison tolerance.
export function composeCurrentViews(frames) {
  assert.deepEqual(
    frames.map((f) => f.name),
    currentTooltipViews.map((f) => f.name),
  );
  const decoded = frames.map((frame) => {
    const png = PNG.sync.read(frame.png, { checkCRC: true });
    assert.equal(png.width, 1280);
    assert.equal(png.height, 1024);
    assert.ok(Number.isInteger(frame.top) && Number.isInteger(frame.bottom));
    assert.ok(
      frame.top >= 0 && frame.bottom <= 1024 && frame.bottom > frame.top,
    );
    return png.data.subarray(frame.top * 1280 * 4, frame.bottom * 1280 * 4);
  });
  const height = frames.reduce((sum, f) => sum + f.bottom - f.top, 0);
  const output = new PNG({ width: 1280, height: Math.max(1024, height) });
  output.data.fill(255);
  const views = [];
  let y = 0;
  for (const [i, frame] of frames.entries()) {
    decoded[i].copy(output.data, y * 1280 * 4);
    views.push({
      name: frame.name,
      y,
      height: frame.bottom - frame.top,
      sourceTop: frame.top,
      rgbaSHA256: digest(decoded[i]),
      pixelStability: frame.pixelStability,
    });
    y += frame.bottom - frame.top;
  }
  return {
    png: PNG.sync.write(output),
    views,
    clip: { x: 0, y: 0, width: 1280, height: output.height },
  };
}
export function assertCurrentViews(state) {
  assert.deepEqual(
    state.views?.map((v) => v.name),
    currentTooltipViews.map((v) => v.name),
    'Incomplete or reordered tooltip views',
  );
  let y = 0;
  for (const view of state.views) {
    assert.equal(view.y, y, 'Invalid view offset');
    assert.ok(Number.isInteger(view.height) && view.height > 0);
    assert.ok(Number.isInteger(view.sourceTop) && view.sourceTop >= 0);
    assert.ok(
      view.sourceTop + view.height <= 1024,
      'View exceeds the native viewport',
    );
    assert.match(view.rgbaSHA256 ?? '', /^[a-f0-9]{64}$/);
    assert.equal(view.pixelStability?.matched, true, 'Unstable tooltip view');
    assert.ok(
      Number.isInteger(view.pixelStability.attempts) &&
        view.pixelStability.attempts >= 2,
    );
    y += view.height;
  }
  assert.equal(
    state.clip?.height,
    Math.max(1024, y),
    'Incomplete tooltip sheet',
  );
}
export function assertCurrentViewPixels(bytes, state) {
  if (state.id !== 'components-tooltip--variants') return;
  assertCurrentViews(state);
  const png = PNG.sync.read(bytes, { checkCRC: true });
  assert.equal(png.width, 1280);
  assert.equal(png.height, state.clip.height);
  for (const view of state.views)
    assert.equal(
      digest(
        png.data.subarray(view.y * 1280 * 4, (view.y + view.height) * 1280 * 4),
      ),
      view.rgbaSHA256,
      'Tooltip view pixels changed',
    );
  const end = state.views.at(-1).y + state.views.at(-1).height;
  assert.ok(
    png.data.subarray(end * 1280 * 4).every((value) => value === 255),
    'Changed sheet padding',
  );
}
