import { test, expect } from '@playwright/test';
import { prepareCurrentPaint } from '../lib/current-readiness.js';

const emoji = 'components-emoji-text-wrapper--variants';
const tabs = 'components-tabs--overflow-menu-clipped';
const button = `<button class="d-btn d-btn--primary d-btn--critical" style="border-radius:8px;background:rgb(255,0,64);position:relative;width:250.5px;height:35.25px"><span data-qa="emoji-text-wrapper">Text and emoji</span></button>`;
const chevron = (name: string) =>
  `<button data-qa="dt-tab-overflow" aria-expanded="false"><svg class="d-tablist__more-chevron" data-name="Chevron ${name}" viewBox="0 0 12 12" style="width:18px;height:18px"><path d="M2 4L6 8L10 4"/></svg></button>`;
const examples = () =>
  `<div style="width:383px;overflow:hidden">${chevron('Down')}${chevron('Down')}${chevron('Right')}</div>`;

test('Emoji Text Wrapper promotes only its critical rounded button and preserves content and focus', async ({
  page,
}) => {
  await page.setContent(
    `<div id="storybook-root">${button}<button id="ordinary">Other button</button></div>`,
  );
  await page.locator('.d-btn--critical').focus();
  const before = await page.locator('.d-btn--critical').boundingBox();
  const result = await prepareCurrentPaint(page, emoji);
  expect(result).toHaveLength(1);
  expect(result[0].willChange).toBe('transform');
  expect(result[0].rect).toEqual(before);
  await expect(page.locator('.d-btn--critical')).toBeFocused();
  await expect(page.locator('.d-btn--critical')).toHaveText('Text and emoji');
  await expect(page.locator('#ordinary')).toHaveCSS('will-change', 'auto');
});

test('Tabs clipped-menu capture preserves three chevrons, closed menus and keyboard focus', async ({
  page,
}) => {
  await page.setContent(`<div id="storybook-root">${examples()}</div>`);
  const triggers = page.locator('[data-qa="dt-tab-overflow"]');
  await triggers.last().focus();
  const result = await prepareCurrentPaint(page, tabs);
  expect(result).toHaveLength(3);
  expect(result.map((item) => item.willChange)).toEqual(['transform', 'transform', 'transform']);
  await expect(triggers.last()).toBeFocused();
  for (const trigger of await triggers.all()) {
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toHaveCSS('will-change', 'auto');
  }
  for (const icon of await page.locator('svg').all()) {
    await expect(icon).toHaveCSS('will-change', 'transform');
  }
});

test('raster hints stay scoped and reject changed styles instead of replacing them', async ({
  page,
}) => {
  await page.setContent(`<div id="storybook-root">${button}</div>`);
  expect(await prepareCurrentPaint(page, 'components-emoji-text-wrapper--default')).toEqual([]);
  await expect(page.locator('button')).toHaveCSS('will-change', 'auto');
  await page.locator('button').evaluate((element) => {
    element.style.transform = 'translateX(1px)';
  });
  await expect(prepareCurrentPaint(page, emoji)).rejects.toThrow('Review changed raster transform');
});

test('raster hints reject changed target counts and icon identities', async ({ page }) => {
  await page.setContent(`<div id="storybook-root">${examples()}</div>`);
  await page
    .locator('svg')
    .first()
    .evaluate((element) => {
      element.setAttribute('data-name', 'Unexpected');
    });
  await expect(prepareCurrentPaint(page, tabs)).rejects.toThrow('Review changed Tabs chevrons');
  await page
    .locator('svg')
    .first()
    .evaluate((element) => {
      element.remove();
    });
  await expect(prepareCurrentPaint(page, tabs)).rejects.toThrow();
});

test('a source selector reacting to the hint cannot silently move content', async ({ page }) => {
  await page.setContent(
    `<style>.d-btn[style*="will-change"] { width:300px !important }</style><div id="storybook-root">${button}</div>`,
  );
  await expect(prepareCurrentPaint(page, emoji)).rejects.toThrow();
});

test('Tabs raster preparation rejects an unexpectedly open menu', async ({ page }) => {
  await page.setContent(`<div id="storybook-root">${examples()}</div>`);
  await page
    .locator('button')
    .first()
    .evaluate((element) => element.setAttribute('aria-expanded', 'true'));
  await expect(prepareCurrentPaint(page, tabs)).rejects.toThrow('Review changed Tabs menu state');
  for (const icon of await page.locator('svg').all())
    await expect(icon).toHaveCSS('will-change', 'auto');
});
