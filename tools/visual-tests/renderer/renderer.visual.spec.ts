import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

test('renders an empty-page control through the pinned browser', async ({ page, browser }, testInfo) => {
  await page.setContent(
    '<!doctype html><html><body><h1>Renderer preflight</h1><div style="width:80px;height:40px;background:rebeccapurple"></div></body></html>',
  );
  await expect(page.getByRole('heading')).toHaveText('Renderer preflight');
  const png = await page.screenshot({ animations: 'disabled' });
  expect(png.readUInt32BE(16)).toBe(1280);
  expect(png.readUInt32BE(20)).toBe(720);
  await testInfo.attach('renderer-preflight', { body: png, contentType: 'image/png' });
  writeFileSync(
    path.resolve('test-output/renderer-check', process.env.VISUAL_RENDERER_ARCH!, 'browser.json'),
    JSON.stringify({ browserVersion: browser.version(), width: 1280, height: 720 }, null, 2) + '\n',
  );
});
