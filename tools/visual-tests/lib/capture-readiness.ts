import assert from 'node:assert/strict';
import type { Page } from '@playwright/test';

export async function revealCaptureIfHidden(
  page: Page,
  capture: { visible: string; revealButton?: string },
) {
  if (!capture.revealButton) return;
  // Some stories copy initial args into local state before the preview applies them.
  if (!await page.locator(capture.visible).first().isVisible()) {
    await page.getByRole('button', { name: capture.revealButton, exact: true }).click();
  }
}

export async function prepareCaptureArgs(
  page: Page,
  capture: { id: string; normalizeBackgroundImage?: boolean },
  screenshotArgs: Record<string, any> = {},
) {
  if (!capture.normalizeBackgroundImage) return screenshotArgs;
  assert.ok(capture.id.startsWith('components-banner--'), 'Background normalization requires a Banner story');
  assert.ok(!Object.hasOwn(screenshotArgs, 'backgroundImage'), 'Do not override a screenshot-controlled backgroundImage');
  const original = await page.evaluate(async (id) => {
    const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
    const story = await preview.loadStory({ storyId: id });
    return preview.getStoryContext(story).args.backgroundImage;
  }, capture.id);
  assert.equal(original, null, 'Review the changed Banner backgroundImage source value');
  // Banner treats only the empty string as no image; null otherwise requests /null.
  return { ...screenshotArgs, backgroundImage: '' };
}
