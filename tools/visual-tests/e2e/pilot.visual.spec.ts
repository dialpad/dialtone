import { existsSync, readFileSync } from 'node:fs';
import { test, expect } from '@dialpad/test-goblin/e2e';
import { expectScreenshot, freezeTime, settle, storyUrl } from '@dialpad/test-goblin/e2e/visual';
import { fixtureAssets, assertAssets } from '../lib/assets.js';
import { loadStory, openStory } from '../lib/storybook.js';
import { isolateOverlay, type OverlayCapture } from '../lib/overlays.js';
import { readCaptureBatch } from '../lib/capture-batches.mjs';
import { prepareCaptureArgs, revealCaptureIfHidden } from '../lib/capture-readiness.js';

const pilot = readCaptureBatch() as {
  id: string;
  visible: string;
  args?: Record<string, any>;
  clickButton?: string;
  revealButton?: string;
  normalizeBackgroundImage?: boolean;
  clock?: string;
  visibleCount?: number;
  checks?: { selector: string; count: number; text?: string | string[] }[];
  overlays?: OverlayCapture[];
}[];

for (const capture of pilot) {
  for (const overlay of capture.overlays ?? [undefined]) {
    const name = overlay ? `${capture.id}--${overlay.name}` : capture.id;
    test(name, async ({ page }) => {
      if (process.env.VISUAL_RECORD_ASSETS === '1') test.setTimeout(300_000);
      const externalFailures = await fixtureAssets(page);
      if (capture.clock !== 'native') await freezeTime(page);
      await page.goto(storyUrl(capture.id));
      await page.waitForFunction(() => (globalThis as any).__STORYBOOK_PREVIEW__?.ready);
      const story = await loadStory(page, capture.id);
      expect(story.percy.skip).not.toBe(true);
      expect(story.percy.args ?? {}).toEqual(capture.args ?? {});
      const args = await prepareCaptureArgs(page, capture, story.percy.args);
      await openStory(page, capture.id, args, story.percy.globals);
      if (capture.clickButton) await page.getByRole('button', { name: capture.clickButton, exact: true }).click();
      await revealCaptureIfHidden(page, capture);
      await expect(page.locator(capture.visible).first()).toBeVisible();
      if (capture.visibleCount) await expect(page.locator(capture.visible)).toHaveCount(capture.visibleCount);
      for (const check of capture.checks ?? []) {
        const elements = page.locator(check.selector);
        await expect(elements).toHaveCount(check.count);
        for (const element of await elements.all()) await expect(element).toBeVisible();
        if (check.text !== undefined) await expect(elements).toHaveText(check.text);
      }
      if (overlay) await isolateOverlay(page, overlay);
      expect(await assertAssets(page)).toEqual({ broken: [], fonts: [] });
      expect(externalFailures).toEqual([]);
      if (!existsSync(test.info().snapshotPath(`${name}.png`))) {
        // Keep a review candidate even when comparison refuses a missing baseline.
        await settle(page, { loadingSelector: false });
        const candidate = test.info().outputPath(`${name}-candidate.png`);
        await page.screenshot({
          path: candidate,
          fullPage: !overlay,
          animations: 'disabled',
          caret: 'hide',
          style: readFileSync(new URL('../capture.css', import.meta.url), 'utf8'),
        });
        await test.info().attach(`${name}-candidate`, { path: candidate, contentType: 'image/png' });
        expect(externalFailures).toEqual([]);
      }
      await expectScreenshot(page, `${name}.png`, { fullPage: !overlay, loadingSelector: false });
      expect(externalFailures).toEqual([]);
    });
  }
}
