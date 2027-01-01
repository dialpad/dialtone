import { test, expect } from '@playwright/test';
import {
  fixtureCurrentEmoji,
  prepareCurrentLayout,
  screenshotCurrentTooltips,
} from '../lib/current-fixtures.js';

const custom = {
  shortname: ':blinkingguy:',
  name: 'blinkingguy',
  custom: true,
  image: 'https://example.test/registered-custom',
};

test('gallery repair wraps only presentation rows and retains every example unchanged', async ({
  page,
}) => {
  await page.setContent(`<style>.d-stack--row{display:flex;flex-direction:row}main{width:400px}span{flex:none;width:300px}</style>
    <main id="storybook-root">${Array.from({ length: 8 }, (_, i) => `<div data-qa="dt-stack" class="d-stack--row"><span data-example="${i}">First ${i}</span><span>Second ${i}</span></div>`).join('')}</main>`);
  const before = await page
    .locator('span')
    .evaluateAll((els) => els.map((e) => e.outerHTML));
  await prepareCurrentLayout(page, 'components-box--variants');
  expect(
    await page
      .locator('span')
      .evaluateAll((els) => els.map((e) => e.outerHTML)),
  ).toEqual(before);
  expect(
    await page
      .locator('.d-stack--row')
      .first()
      .evaluate((e) => e.scrollHeight),
  ).toBeGreaterThan(30);
  await expect(
    prepareCurrentLayout(page, 'components-box--variants'),
  ).rejects.toThrow('changed gallery');
});

test('headline repair preserves text and unrelated stories receive no layout override', async ({
  page,
}) => {
  await page.setContent(`<style>.row{display:flex;flex-direction:row;width:400px}span{flex:none;width:300px}</style>
    <div id="storybook-root"><section><h3>Headline</h3><div data-qa="dt-stack" class="row"><span>Headline 700</span><span>Headline 100</span></div></section></div>`);
  const before = await page.content();
  await prepareCurrentLayout(page, 'unrelated');
  expect(await page.content()).toBe(before);
  await prepareCurrentLayout(page, 'components-text--variants');
  await expect(page.locator('.row')).toHaveCSS('flex-wrap', 'wrap');
  await expect(page.locator('span')).toHaveText([
    'Headline 700',
    'Headline 100',
  ]);
});

test('RTL repair rejects a still-squeezed layout even when the root direction is corrected', async ({
  page,
}) => {
  await page.setContent(
    '<div id="storybook-root"><div data-qa="dt-stack" style="display:flex;flex-direction:column"><div dir="rtl" style="width:60px">First panel</div><div dir="rtl" style="width:60px">Second panel</div></div></div>',
  );
  await expect(
    prepareCurrentLayout(page, 'components-resizable--right-to-left'),
  ).rejects.toThrow();
});

test('custom asset routing is exact, decoded and does not waive an invalid image', async ({
  page,
}) => {
  let invalidRequests = 0;
  await page.route('https://example.test/**', async (route) => {
    invalidRequests++;
    await route.fulfill({ status: 404, body: 'missing' });
  });
  const fixture = await fixtureCurrentEmoji(page, [custom]);
  expect(fixture.code).toBe(':blinkingguy:');
  expect(fixture.sha256).toMatch(/^[a-f0-9]{64}$/);
  await page.setContent(
    `<img id="custom" src="${custom.image}"><img id="invalid" src="https://example.test/invalid">`,
  );
  await page
    .locator('#custom')
    .evaluate((image: HTMLImageElement) => image.decode());
  expect(
    await page
      .locator('#custom')
      .evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBe(32);
  await expect.poll(() => invalidRequests).toBe(1);
  expect(
    await page
      .locator('#invalid')
      .evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBe(0);
});

test('changed/missing custom registration fails rather than masking a source gap', async ({
  page,
}) => {
  for (const entries of [
    [],
    [custom, custom],
    [{ ...custom, custom: false }],
    [{ ...custom, image: 'http://example.test/custom' }],
  ])
    await expect(fixtureCurrentEmoji(page, entries)).rejects.toThrow();
});

test('tooltip preparation requires original visible states and cleans up partial setup', async ({
  page,
}) => {
  await page.setContent(
    '<button aria-describedby="tip">bottom</button><div data-tippy-root><div id="tip">Tooltip</div></div>',
  );
  await page.locator('[data-tippy-root]').evaluate((element) => {
    (element as any)._tippy = { state: { isVisible: false } };
  });
  await expect(screenshotCurrentTooltips(page, '')).rejects.toThrow(
    'original requested-open',
  );
  expect(
    await page.evaluate(() => (globalThis as any).__visualCurrentTooltipViews),
  ).toBeUndefined();
});
