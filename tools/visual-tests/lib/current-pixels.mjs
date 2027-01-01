import assert from 'node:assert/strict';
import { PNG } from 'pngjs';

export const pixelComparison = 'rgba-exact-v1';
export function decodeReviewPNG(bytes) {
  const png = PNG.sync.read(bytes, { checkCRC: true });
  assert.equal(png.depth, 8, 'Only the native renderer’s 8-bit PNGs are supported');
  return png;
}
function pixelAt(png, x, y) {
  if (x >= png.width || y >= png.height) return null;
  return png.data.readUInt32LE((y * png.width + x) * 4);
}
function pixelDiff(current, previous) {
  const diff = new PNG({ width: Math.max(current.width, previous.width),
    height: Math.max(current.height, previous.height) });
  let count = 0;
  for (let y = 0; y < diff.height; y++) {
    for (let x = 0; x < diff.width; x++) {
      const a = pixelAt(current, x, y), b = pixelAt(previous, x, y);
      const changed = a !== b;
      if (changed) count++;
      diff.data.writeUInt32LE(changed ? 0xffff00ff : a ?? b ?? 0, (y * diff.width + x) * 4);
    }
  }
  return { pixels: 'different', count, diff: PNG.sync.write(diff) };
}
function samePixels(current, previous) {
  return current.width === previous.width && current.height === previous.height
    && current.data.equals(previous.data);
}
export function compareReviewPixels(actual, expected) {
  // Equal encodings necessarily contain equal pixels; avoid decoding unchanged captures.
  if (expected && actual.equals(expected)) return { pixels: 'same', count: 0, diff: null };
  const current = decodeReviewPNG(actual);
  if (!expected) return { pixels: 'missing', count: null, diff: null };
  const previous = decodeReviewPNG(expected);
  if (samePixels(current, previous)) return { pixels: 'same', count: 0, diff: null };
  return pixelDiff(current, previous);
}
