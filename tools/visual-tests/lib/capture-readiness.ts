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
