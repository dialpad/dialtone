import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  currentTooltipViews,
  composeCurrentViews,
  currentEmojiFixtureSHA256,
} from './current-fixture-policy.mjs';
import { isolateOverlay } from './overlays.js';
import { currentScreenshot } from './current-readiness.js';

/** Only the known registered custom entry is fixtured; /invalid is never intercepted. */
export async function fixtureCurrentEmoji(page: Page, entries: any[]) {
  expect(Array.isArray(entries)).toBe(true);
  const matches = entries.filter((e) => e.shortname === ':blinkingguy:');
  expect(matches).toHaveLength(1);
  const asset = matches[0];
  expect(asset.custom).toBe(true);
  expect(asset.name).toBe('blinkingguy');
  expect(new URL(asset.image).protocol).toBe('https:');
  const bytes = readFileSync(
    new URL('../fixtures/current-custom-emoji.svg', import.meta.url),
  );
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  expect(sha256).toBe(currentEmojiFixtureSHA256);
  await page.route(
    (url) => url.href === asset.image,
    (route) => route.fulfill({ body: bytes, contentType: 'image/svg+xml' }),
  );
  return { code: asset.shortname, image: asset.image, sha256 };
}

/** Repair presentation containers only; preserve component styles and content. */
export async function prepareCurrentLayout(page: Page, id: string) {
  if (id === 'components-resizable--right-to-left') {
    const root = page.locator('#storybook-root > [data-qa="dt-stack"]');
    await expect(root).toHaveCSS('flex-direction', 'column');
    const panels = root.locator('[dir="rtl"]');
    await expect(panels).toHaveCount(2);
    for (const panel of await panels.all())
      expect((await panel.boundingBox())!.width).toBeGreaterThan(300);
    for (const text of [
      'First panel',
      'Second panel',
      'Top panel',
      'Bottom panel',
    ]) {
      const label = root.getByText(text, { exact: true });
      await expect(label).toBeVisible();
      expect(
        await label.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const panel = element.closest('[data-qa="d-resizable-panel"]');
          if (!panel) throw new Error('Missing RTL panel');
          const bounds = panel.getBoundingClientRect();
          return [...range.getClientRects()].every(
            (r) => r.left >= bounds.left && r.right <= bounds.right,
          );
        }),
      ).toBe(true);
    }
    return;
  }
  if (!['components-box--variants', 'components-text--variants'].includes(id))
    return;
  const rows =
    id === 'components-box--variants'
      ? page.locator('#storybook-root [data-qa="dt-stack"].d-stack--row')
      : page
          .getByRole('heading', { name: 'Headline', exact: true })
          .locator('..')
          .locator('[data-qa="dt-stack"]');
  expect(await rows.count()).toBe(id === 'components-box--variants' ? 8 : 1);
  for (const row of await rows.all()) {
    await expect(row).toHaveCSS('flex-direction', 'row');
    await row.evaluate((element) => {
      const node = element as HTMLElement;
      if (node.style.flexWrap)
        throw new Error('Review changed gallery inline wrapping');
      // Equivalent to the presentation-only DtStack wrap option. No descendant
      // colors, dimensions, typography, transforms or component props change.
      node.style.flexWrap = 'wrap';
    });
    await expect(row).toHaveCSS('flex-wrap', 'wrap');
    expect(
      await row.evaluate(
        (element) => element.scrollWidth <= element.clientWidth + 1,
      ),
    ).toBe(true);
    expect(
      await row.evaluate((element) =>
        [...element.children].every((child) => {
          const rect = child.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= 1280;
        }),
      ),
    ).toBe(true);
  }
}

/** All 19 original requested-open states must exist before any are dismissed. */
export async function screenshotCurrentTooltips(page: Page, css: string) {
  const frames = [];
  let assets;
  try {
    for (const [index, view] of currentTooltipViews.entries()) {
      const anchor = page.getByRole('button', {
        name: view.anchor,
        exact: true,
        includeHidden: true,
      });
      await expect(anchor).toHaveCount(1);
      await expect(anchor).toHaveAttribute('aria-describedby', /\S+/);
      await anchor.evaluate((element, i) => {
        const id = element.getAttribute('aria-describedby')!;
        const popper = document
          .getElementById(id)
          ?.closest('[data-tippy-root]') as any;
        const instance = popper?._tippy;
        if (!instance?.state.isVisible)
          throw new Error('Missing original requested-open tooltip');
        const saved = ((globalThis as any).__visualCurrentTooltipViews ??= []);
        if (saved.length !== i) throw new Error('Duplicate tooltip setup');
        saved.push(instance);
      }, index);
    }
    for (const [index, view] of currentTooltipViews.entries()) {
      await page.evaluate(
        (i) => (globalThis as any).__visualCurrentTooltipViews[i].show(),
        index,
      );
      await isolateOverlay(page, { ...view, kind: 'tooltip' });
      const result = await currentScreenshot(page, css, 5_000, true);
      expect(result.stable).toBe(true);
      expect(result.assets?.broken).toEqual([]);
      expect(result.assets?.fonts).toEqual([]);
      assets = result.assets;
      const anchor = page.getByRole('button', {
        name: view.anchor,
        exact: true,
      });
      const contentId = await anchor.getAttribute('aria-describedby');
      const boxes = [
        await anchor.boundingBox(),
        await page.locator(`[id=${JSON.stringify(contentId)}]`).boundingBox(),
      ];
      expect(boxes.every(Boolean)).toBe(true);
      const top = Math.max(
        0,
        Math.floor(Math.min(...boxes.map((b) => b!.y))) - 16,
      );
      const bottom = Math.min(
        1024,
        Math.ceil(Math.max(...boxes.map((b) => b!.y + b!.height))) + 16,
      );
      frames.push({
        name: view.name,
        png: result.png,
        top,
        bottom,
        pixelStability: { matched: result.stable, attempts: result.attempts },
      });
    }
    const sheet = composeCurrentViews(frames);
    return {
      ...sheet,
      stable: true,
      attempts: Math.min(...frames.map((f) => f.pixelStability.attempts)),
      assets,
      gifs: [],
    };
  } finally {
    await page.evaluate(() => {
      delete (globalThis as any).__visualCurrentTooltipViews;
    });
  }
}
