import { test, expect, type Page } from '@playwright/test';
import { currentScreenshot } from '../lib/current-readiness.js';

async function failAssets(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      get() {
        throw new Error('Asset inspection failed');
      },
    });
  });
}

const failures = [
  { name: 'assets', message: 'Asset inspection failed', inject: failAssets },
  {
    name: 'GIF preparation',
    message: 'GIF fetch failed (404)',
    inject: async (page: Page) => {
      await page.evaluate(async () => {
        const image = new Image(2, 1);
        image.src = '/late.gif';
        document.body.append(image);
        await image.decode();
      });
    },
  },
  {
    name: 'clip measurement',
    message: 'Clip inspection failed',
    inject: async (page: Page) => {
      await page.evaluate(() => {
        Object.defineProperty(document.documentElement, 'scrollHeight', {
          configurable: true,
          get() {
            throw new Error('Clip inspection failed');
          },
        });
      });
    },
  },
];

for (const failure of failures) {
  test(`a later ${failure.name} failure retains the previous PNG and fails readiness`, async ({
    page,
  }) => {
    await page.route('http://localhost:9876/**', (route) => {
      const request = route.request();
      if (new URL(request.url()).pathname === '/late.gif') {
        return request.resourceType() === 'image'
          ? route.fulfill({
              contentType: 'image/svg+xml',
              body: '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="1"><rect width="2" height="1" fill="red"/></svg>',
            })
          : route.fulfill({ status: 404, body: 'Missing GIF' });
      }
      return route.fulfill({
        contentType: 'text/html',
        body: '<div id="storybook-root">Ready</div>',
      });
    });
    await page.goto('http://localhost:9876/');
    const screenshot = page.screenshot.bind(page);
    let previous: Buffer | undefined;
    const capture = {
      evaluate: page.evaluate.bind(page),
      screenshot: async (options: Parameters<Page['screenshot']>[0]) => {
        const png = await screenshot(options);
        previous = png;
        await failure.inject(page);
        return png;
      },
    } as unknown as Page;
    const result = await currentScreenshot(capture, '');
    expect(result.stable).toBe(false);
    expect(result.attempts).toBe(1);
    expect(result.png).toBe(previous);
    expect(result.png.readUInt32BE(16)).toBe(1280);
    expect(result.png.readUInt32BE(20)).toBe(result.clip.height);
    expect(result.assets?.broken).toEqual([]);
    expect(result.error).toContain(failure.message);
  });
}

test('an asset failure before any screenshot still rejects', async ({ page }) => {
  await failAssets(page);
  await expect(currentScreenshot(page, '')).rejects.toThrow('Asset inspection failed');
});
