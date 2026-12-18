import { existsSync, readFileSync } from 'node:fs';
import { test, expect } from '@dialpad/test-goblin/e2e';
import { expectScreenshot, freezeTime, settle, storyUrl } from '@dialpad/test-goblin/e2e/visual';
import { fixtureAssets, assertAssets } from '../lib/assets.js';
import { loadStory, openStory } from '../lib/storybook.js';

const pilot = JSON.parse(readFileSync(new URL('../pilot.json', import.meta.url), 'utf8')) as {
  id: string;
  visible: string;
  args?: Record<string, any>;
  clickButton?: string;
  clock?: string;
  visibleCount?: number;
}[];

for (const capture of pilot) {
  test(capture.id, async ({ page }) => {
    if (process.env.VISUAL_RECORD_ASSETS === '1') test.setTimeout(300_000);
    const externalFailures = await fixtureAssets(page);
    if (capture.clock !== 'native') await freezeTime(page);
    await page.goto(storyUrl(capture.id));
    await page.waitForFunction(() => (globalThis as any).__STORYBOOK_PREVIEW__?.ready);
    const story = await loadStory(page, capture.id);
    expect(story.percy.skip).not.toBe(true);
    expect(story.percy.args ?? {}).toEqual(capture.args ?? {});
    await openStory(page, capture.id, story.percy.args, story.percy.globals);
    if (capture.clickButton) await page.getByRole('button', { name: capture.clickButton, exact: true }).click();
    await expect(page.locator(capture.visible).first()).toBeVisible();
    if (capture.visibleCount) await expect(page.locator(capture.visible)).toHaveCount(capture.visibleCount);
    expect(await assertAssets(page)).toEqual({ broken: [], fonts: [] });
    expect(externalFailures).toEqual([]);
    if (!existsSync(test.info().snapshotPath(`${capture.id}.png`))) {
      // Keep a review candidate even when comparison refuses a missing baseline.
      await settle(page, { loadingSelector: false });
      const candidate = test.info().outputPath(`${capture.id}-candidate.png`);
      await page.screenshot({
        path: candidate,
        fullPage: true,
        animations: 'disabled',
        caret: 'hide',
        style: readFileSync(new URL('../capture.css', import.meta.url), 'utf8'),
      });
      await test.info().attach(`${capture.id}-candidate`, { path: candidate, contentType: 'image/png' });
      expect(externalFailures).toEqual([]);
    }
    await expectScreenshot(page, `${capture.id}.png`, { fullPage: true, loadingSelector: false });
    expect(externalFailures).toEqual([]);
  });
}
