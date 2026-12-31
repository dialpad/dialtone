// One browserless test avoids restarting a worker for every legitimate image mismatch.
import { test } from '@playwright/test';
import { expect } from '@dialpad/test-goblin/e2e';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { reviewPaths, reviewName, readRegular, readJSON, json } from '../lib/current-review.mjs';
import { sha256 } from '../lib/current-capture.mjs';

const { report } = reviewPaths(
  reviewName(process.env.VISUAL_REVIEW_WORKSPACE), reviewName(process.env.VISUAL_REVIEW_NAME),
);
const input = readJSON(report, 'input.json');
test('current-source-image-comparison', async ({}, testInfo) => {
  for (const entry of input.entries) {
    await test.step(entry.id, async () => {
      const actual = readRegular(report, `actual/${entry.id}.png`);
      expect(sha256(actual)).toBe(entry.actualHash);
      const before = testInfo.errors.length;
      expect.soft(actual).toMatchSnapshot(entry.id + '.png', { threshold: 0, maxDiffPixels: 0 });
      const diff = testInfo.attachments.find((a) => a.name === entry.id + '-diff.png');
      const pixels = testInfo.errors.length === before ? 'same'
        : !entry.expected ? 'missing' : diff ? 'different' : 'error';
      writeFileSync(path.join(report, 'outcomes', entry.id + '.json'), json({
        id: entry.id, pixels, stateChanged: entry.stateChanged,
        diff: diff?.path ? path.relative(report, diff.path) : null,
      }), { flag: 'wx' });
      expect.soft(entry.stateChanged, 'Review changed effective state/capture parameters').toBe(false);
    });
  }
});
