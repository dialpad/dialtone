import { test, expect } from '@dialpad/test-goblin/e2e';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  currentOutput,
  currentInventoryFile,
  currentStoryIds,
  createCurrentInventory,
} from '../lib/current-capture.mjs';
import { currentProvenance, currentCaptureCSS } from '../lib/current-source.mjs';
import { fixtureAssets } from '../lib/assets.js';

test('inventory all current-source stories and explicit skips', async ({ page, baseURL }) => {
  const root = process.env.VISUAL_CURRENT_SOURCE_ROOT!;
  const source = currentProvenance(root, process.env.VISUAL_CURRENT_SOURCE_SHA);
  const failures = await fixtureAssets(page, undefined, 'percy');
  const response = await page.request.get(new URL('/index.json', baseURL).href);
  expect(response.ok()).toBe(true);
  const index = await response.json();
  const ids = currentStoryIds(index);
  await page.goto(`/iframe.html?id=${ids[0]}`);
  await page.waitForFunction(() => (globalThis as any).__STORYBOOK_PREVIEW__?.ready);
  const extracted = await page.evaluate(async () => {
    const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
    await preview.ready();
    return JSON.parse(
      JSON.stringify(
        Object.values(await preview.extract()).map((story: any) => ({
          id: story.id,
          percyName: `${story.kind ?? story.title}: ${story.name}`,
          percy: story.parameters.percy ?? {},
        })),
      ),
    );
  });
  const manifest = createCurrentInventory(index, extracted, source, currentCaptureCSS(root));
  expect(failures).toEqual([]);
  mkdirSync(currentOutput, { recursive: true });
  writeFileSync(currentInventoryFile, JSON.stringify(manifest, null, 2) + '\n');
});
