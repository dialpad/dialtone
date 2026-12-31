import test from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { compareReviewPixels } from '../lib/current-pixels.mjs';
import { image } from './current-review-fixture.mjs';

test('exact decoded comparison counts one-pixel and anti-aliased edge changes', () => {
  const expected = image();
  for (const actual of [image(true), image('edge')]) {
    const result = compareReviewPixels(actual, expected);
    assert.equal(result.pixels, 'different');
    assert.equal(result.count, 1);
    assert.ok(PNG.sync.read(result.diff).data.length > 0);
  }
});
test('PNG encoding changes do not become pixel differences', () => {
  const expected = image();
  const reencoded = PNG.sync.write(PNG.sync.read(expected), { deflateLevel: 0 });
  assert.ok(!reencoded.equals(expected));
  assert.deepEqual(compareReviewPixels(reencoded, expected), { pixels: 'same', count: 0, diff: null });
});
test('dimension and alpha changes are counted and invalid candidates fail decoding', () => {
  const first = new PNG({ width: 2, height: 2 });
  first.data.fill(255);
  const taller = new PNG({ width: 2, height: 3 });
  taller.data.fill(255);
  assert.equal(compareReviewPixels(PNG.sync.write(first), PNG.sync.write(taller)).count, 2);
  const expected = PNG.sync.write(first);
  first.data[3] = 254;
  assert.equal(compareReviewPixels(PNG.sync.write(first), expected).count, 1);
  assert.throws(() => compareReviewPixels(Buffer.from('invalid'), undefined));
});
