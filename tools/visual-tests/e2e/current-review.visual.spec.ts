// One browserless test avoids restarting a worker for every legitimate image mismatch.
import { test } from '@playwright/test';
import { expect } from '@dialpad/test-goblin/e2e';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { reviewPaths, reviewName, readRegular, readJSON, json } from '../lib/current-review.mjs';
import { sha256 } from '../lib/current-capture.mjs';
import { compareReviewPixels } from '../lib/current-pixels.mjs';

const { report } = reviewPaths(
  reviewName(process.env.VISUAL_REVIEW_WORKSPACE), reviewName(process.env.VISUAL_REVIEW_NAME),
);
const input = readJSON(report, 'input.json');
test('current-source-image-comparison', async ({}, testInfo) => {
  for (const entry of input.entries) {
    await test.step(entry.id, async () => {
      const actual = readRegular(report, `actual/${entry.id}.png`);
      expect(sha256(actual)).toBe(entry.actualHash);
      let pixels = 'error';
      let count: number | null = null;
      let diff: string | null = null;
      try {
        const expected = entry.expected ? readRegular(report, `expected/${entry.id}.png`) : undefined;
        const comparison = compareReviewPixels(actual, expected);
        pixels = comparison.pixels;
        count = comparison.count;
        if (comparison.pixels !== 'same') {
          await testInfo.attach(entry.id + '-actual.png', {
            path: path.join(report, 'actual', entry.id + '.png'), contentType: 'image/png',
          });
          if (expected)
            await testInfo.attach(entry.id + '-expected.png', {
              path: path.join(report, 'expected', entry.id + '.png'), contentType: 'image/png',
            });
        }
        if (comparison.diff) {
          const file = testInfo.outputPath(entry.id + '-diff.png');
          writeFileSync(file, comparison.diff, { flag: 'wx' });
          await testInfo.attach(entry.id + '-diff.png', { path: file, contentType: 'image/png' });
          // Playwright can copy attachments; bind to the path retained in its report.
          const attachment = testInfo.attachments.find((a) => a.name === entry.id + '-diff.png');
          diff = path.relative(report, attachment!.path!);
        }
        expect.soft(comparison.pixels, `${entry.id}: every decoded RGBA pixel must match`).toBe('same');
      } catch (error) {
        pixels = 'error';
        expect.soft(false, String(error)).toBe(true);
      }
      writeFileSync(path.join(report, 'outcomes', entry.id + '.json'), json({
        id: entry.id, pixels, count, stateChanged: entry.stateChanged, diff,
      }), { flag: 'wx' });
      expect.soft(entry.stateChanged, 'Review changed effective state/capture parameters').toBe(false);
    });
  }
});
