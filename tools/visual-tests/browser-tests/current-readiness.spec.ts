import { test, expect } from '@playwright/test';
import {
  openCurrentStory,
  prepareCurrentMotion,
  prepareCurrentPaint,
  currentScreenshot,
} from '../lib/current-readiness.js';

test.use({ baseURL: 'http://localhost:9876' });

async function storybook(
  page: import('@playwright/test').Page,
  id: string,
  percy: Record<string, any>,
) {
  await page.route('http://localhost:9876/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `
    <div id="storybook-root"></div><script>
    const percy = ${JSON.stringify(percy)};
    if (percy.args?.date) percy.args.date = new Date(percy.args.date);
    const args = { backgroundImage: null };
    const preview = {
      ready: async () => {},
      loadStory: async () => ({ parameters: { percy } }),
      getStoryContext: () => ({ args }),
      onUpdateArgs: async ({ updatedArgs }) => Object.assign(args, updatedArgs),
      onSetCurrentStory: async ({ storyId }) => {
        if (!(args.date instanceof Date)) throw new Error('Date was not applied before mount');
        document.querySelector('#storybook-root').textContent = args.date.toISOString();
        preview.currentRender = { id: storyId, phase: 'finished' };
        window.firstMountedDate = args.date.toISOString();
      },
    };
    window.__STORYBOOK_PREVIEW__ = preview;
    if (location.search) throw new Error('A throwaway story mounted before setup');
    </script>`,
    }),
  );
  return { id, percy };
}

for (const popover of [false, true]) {
  test(`declared Date survives before the first ${popover ? 'popover' : 'default'} mount`, async ({
    page,
  }) => {
    const entry = await storybook(
      page,
      `components-datepicker--${popover ? 'with-popover' : 'default'}`,
      {
        args: {
          date: '2023-01-01T00:00:00.000Z',
          ...(popover ? { opened: true } : {}),
        },
      },
    );
    const result = await openCurrentStory(page, entry);
    expect(result.normalizations).toEqual(['typed-date-before-mount']);
    await expect(page.locator('#storybook-root')).toHaveText('2023-01-01T00:00:00.000Z');
    expect(await page.evaluate(() => (window as any).firstMountedDate)).toBe(
      '2023-01-01T00:00:00.000Z',
    );
  });
}

test('metadata changes fail before mounting a story', async ({ page }) => {
  const entry = await storybook(page, 'components-datepicker--default', {
    args: { date: '2023-01-01T00:00:00.000Z' },
  });
  await expect(openCurrentStory(page, { ...entry, percy: {} })).rejects.toThrow(
    'Source capture parameters changed',
  );
  expect(await page.evaluate(() => (window as any).firstMountedDate)).toBeUndefined();
});

test('Motion Text resting capture calls the public method through the production VNode tree', async ({
  page,
}) => {
  await page.setContent(
    '<div id="storybook-root"><span data-qa="dt-motion-text">Visible words</span></div>',
  );
  await page.evaluate(() => {
    const element = document.querySelector('[data-qa="dt-motion-text"]')!;
    (document.querySelector('#storybook-root') as any)._vnode = {
      component: {
        subTree: {
          children: [
            {
              component: {
                type: { name: 'DtMotionText' },
                proxy: {
                  $props: { loop: true },
                  skipToEnd() {
                    element.classList.add('d-motion-text--complete');
                  },
                },
              },
            },
          ],
        },
      },
    };
  });
  expect(await prepareCurrentMotion(page, 'components-motion-text--modes')).toEqual({
    motionText: 1,
    progress: null,
  });
  await expect(page.locator('[data-qa="dt-motion-text"]')).toHaveText('Visible words');
});

test('Motion Text capture rejects missing or changed public targets', async ({ page }) => {
  await page.setContent('<div id="storybook-root">No animation targets</div>');
  await expect(prepareCurrentMotion(page, 'components-motion-text--modes')).rejects.toThrow(
    'Missing Motion Text',
  );
  await page.evaluate(() => {
    (document.querySelector('#storybook-root') as any)._vnode = {
      component: { type: { name: 'DtMotionText' }, proxy: {} },
    };
  });
  await expect(prepareCurrentMotion(page, 'components-motion-text--modes')).rejects.toThrow(
    'public capture API',
  );
});

test('screenshot readiness freezes infinite CSS motion and requires consecutive full-height paints', async ({
  page,
}) => {
  await page.setContent(`<style>@keyframes spin {to{transform:rotate(360deg)}} .spinner{width:40px;height:20px;background:red;animation:spin 100ms infinite linear} body{margin:0}</style>
    <div id="storybook-root" style="height:1400px"><div class="spinner"></div>Real text and geometry</div>`);
  const first = await currentScreenshot(page, '');
  const second = await currentScreenshot(page, '');
  expect(first.stable).toBe(true);
  expect(second.stable).toBe(true);
  expect(first.attempts).toBeGreaterThanOrEqual(2);
  expect(first.clip.height).toBe(1400);
  expect(first.png.readUInt32BE(20)).toBe(1400);
  expect(first.png.equals(second.png)).toBe(true);
});

test('screenshot readiness remeasures a layout changed by finishing a finite animation', async ({
  page,
}) => {
  await page.setContent(
    '<style>body{margin:0}</style><div id="storybook-root" style="height:1400px;background:red">Full content</div>',
  );
  await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('#storybook-root')!;
    const animation = root.animate([{ height: '1400px' }, { height: '1600px' }], {
      duration: 60_000,
      fill: 'forwards',
    });
    animation.onfinish = () => {
      root.style.height = '1600px';
    };
  });
  const result = await currentScreenshot(page, '');
  expect(result.stable).toBe(true);
  expect(result.clip.height).toBe(1600);
  expect(result.png.readUInt32BE(20)).toBe(1600);
});

test('unstable screenshots and invalid deadlines cannot pass readiness', async ({ page }) => {
  let generation = 0;
  const changing = {
    screenshot: async () => {
      const png = Buffer.alloc(24);
      png.writeUInt32BE(++generation, 0);
      png.writeUInt32BE(1024, 20);
      return png;
    },
    evaluate: page.evaluate.bind(page),
  } as unknown as import('@playwright/test').Page;
  const unstable = await currentScreenshot(changing, '', 160);
  expect(unstable.stable).toBe(false);
  expect(unstable.png.length).toBeGreaterThan(0);
  expect(unstable.attempts).toBeGreaterThan(1);
  await expect(currentScreenshot(page, '', 0)).rejects.toThrow('Invalid screenshot timeout');
});

test('a later screenshot timeout retains the last paint as failed diagnostic evidence', async ({
  page: browserPage,
}) => {
  let calls = 0;
  const png = Buffer.alloc(24);
  png.writeUInt32BE(1024, 20);
  const page = {
    evaluate: browserPage.evaluate.bind(browserPage),
    screenshot: async () => {
      if (++calls > 1) throw new Error('Screenshot deadline');
      return png;
    },
  } as unknown as import('@playwright/test').Page;
  const result = await currentScreenshot(page, '');
  expect(result.stable).toBe(false);
  expect(result.png).toBe(png);
  expect(result.error).toContain('Screenshot deadline');
});

test('Focusgroup colors are seeded only during first mount and normal randomness is restored', async ({
  page,
}) => {
  await page.route('http://localhost:9876/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `
    <div id="storybook-root"></div><script>
    window.originalRandom = Math.random;
    const preview = {
      ready: async () => {},
      loadStory: async () => ({parameters:{percy:{globalShow:true}}}),
      getStoryContext: () => ({args:{}}),
      onSetCurrentStory: async ({storyId}) => {
        document.querySelector('#storybook-root').innerHTML = '<div aria-label="Contacts">' + Array.from({length:3}, () => '<span data-qa="dt-avatar">' + Math.random() + '</span>').join('') + '</div>';
        preview.currentRender = {id:storyId,phase:'finished'};
      },
    };
    window.__STORYBOOK_PREVIEW__ = preview;
    </script>`,
    }),
  );
  const entry = { id: 'directives-focusgroup--recipes', percy: { globalShow: true } };
  await openCurrentStory(page, entry);
  const first = await page.locator('[data-qa="dt-avatar"]').allTextContents();
  expect(await page.evaluate(() => Math.random === (window as any).originalRandom)).toBe(true);
  await openCurrentStory(page, entry);
  expect(await page.locator('[data-qa="dt-avatar"]').allTextContents()).toEqual(first);
  expect(await page.evaluate(() => Math.random === (window as any).originalRandom)).toBe(true);
});

test('avatar filter compositing preserves source filter and geometry and rejects changed styles', async ({
  page,
}) => {
  await page.setContent(
    '<div id="storybook-root"><div class="d-avatar--deactivated"><div class="d-avatar__canvas" style="filter:saturate(0);width:40px;height:40px;background:red">Avatar</div></div></div>',
  );
  const result = await prepareCurrentPaint(page, 'components-avatar-group--custom-avatar');
  expect(result).toHaveLength(1);
  expect(result[0].filter).toBe('saturate(0)');
  expect(result[0].rect.width).toBe(40);
  expect(await prepareCurrentPaint(page, 'another-story')).toEqual([]);
  await page.locator('.d-avatar__canvas').evaluate((element) => {
    (element as HTMLElement).style.filter = 'saturate(0.5)';
  });
  await expect(prepareCurrentPaint(page, 'components-avatar-group--custom-avatar')).rejects.toThrow(
    'Review changed avatar filter',
  );
});

test('hovercard avatar mask compositing preserves the mask and geometry', async ({ page }) => {
  await page.setContent(
    '<div id="storybook-root"><div data-qa="dt-avatar"><div class="d-avatar__canvas" style="mask-image:linear-gradient(black,black);width:32px;height:32px;background:red">Avatar</div></div></div>',
  );
  const result = await prepareCurrentPaint(page, 'components-hovercard--with-input');
  expect(result).toHaveLength(1);
  expect(result[0].filter).toBe('none');
  expect(result[0].contentMask).toContain('linear-gradient');
  expect(result[0].rect.width).toBeGreaterThan(0);
  await page.locator('.d-avatar__canvas').evaluate((element) => {
    (element as HTMLElement).style.maskImage = 'none';
  });
  await expect(prepareCurrentPaint(page, 'components-hovercard--with-input')).rejects.toThrow(
    'Review changed avatar mask',
  );
});
