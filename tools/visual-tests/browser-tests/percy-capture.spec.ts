import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import {
  freezePercyGifs,
  settlePercyCapture,
  inspectPercyTypography,
  probePercyModalFocus,
} from '../lib/percy-capture.js';

// Authored 2x1 GIF: red first frame, blue second frame; no repeat extension.
const gif = Buffer.from(
  'R0lGODlhAgABAIAAAP8AAAAA/yH5BAACAAAALAAAAAACAAEAAAICBAoAIfkEAAIAAAAsAAAAAAIAAQAAAgJMCgA7',
  'base64',
);
async function gifPage(
  page: import('@playwright/test').Page,
  html = '<div id="storybook-root"><img src="/two.gif" loading="lazy" width="2" height="1"></div>',
  failFetch = false,
) {
  let requests = 0;
  await page.route('http://localhost:9876/**', async (route) => {
    if (new URL(route.request().url()).pathname === '/two.gif') {
      requests++;
      await route.fulfill(
        failFetch && requests > 1
          ? { status: 500, body: 'failed' }
          : { contentType: 'image/gif', body: gif },
      );
    } else await route.fulfill({ contentType: 'text/html', body: html });
  });
  await page.goto('http://localhost:9876/');
  return () => requests;
}
const pixel = async (page: import('@playwright/test').Page) => {
  // Canvas drawImage(HTMLImageElement) itself uses the GIF's default frame;
  // inspect a screenshot to prove the displayed animation advanced first.
  const png = await page.locator('img').screenshot({ animations: 'allow' });
  return page.evaluate(
    async (bytes) => {
      const decoder = new (globalThis as any).ImageDecoder({
        data: new Uint8Array(bytes),
        type: 'image/png',
      });
      const { image } = await decoder.decode({ frameIndex: 0 });
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 2;
        canvas.height = 1;
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        return [...context.getImageData(0, 0, 1, 1).data];
      } finally {
        image.close();
        decoder.close();
      }
    },
    [...png],
  );
};

test('first-frame capture restores a red frame after the GIF has advanced to blue', async ({
  page,
}) => {
  await gifPage(page);
  await page
    .locator('img')
    .evaluate((image: HTMLImageElement) => image.decode());
  await expect.poll(() => pixel(page)).toEqual([0, 0, 255, 255]);
  const dimensions = await page.locator('img').boundingBox();
  const result = await freezePercyGifs(page);
  expect(result).toEqual([
    {
      originalURL: 'http://localhost:9876/two.gif',
      originalSha256: createHash('sha256').update(gif).digest('hex'),
      frameIndex: 0,
      width: 2,
      height: 1,
    },
  ]);
  expect(await pixel(page)).toEqual([255, 0, 0, 255]);
  expect(await page.locator('img').boundingBox()).toEqual(dimensions);
  await expect(page.locator('img')).toHaveAttribute('loading', 'lazy');
  expect(await freezePercyGifs(page)).toEqual([]);
});

test('deferred lazy GIFs are not fetched or forced eager', async ({ page }) => {
  const requests = await gifPage(
    page,
    '<div id="storybook-root"><img style="margin-top:10000px" loading="lazy" src="/two.gif"></div>',
  );
  expect(await freezePercyGifs(page)).toEqual([]);
  expect(requests()).toBe(0);
});

test('a GIF source fetch error remains a failure', async ({ page }) => {
  await gifPage(
    page,
    '<div id="storybook-root"><img src="/two.gif"></div>',
    true,
  );
  await page
    .locator('img')
    .evaluate((image: HTMLImageElement) => image.decode());
  await expect(freezePercyGifs(page)).rejects.toThrow('GIF fetch failed (500)');
});

test('missing GIF decoder is explicit, and irrelevant pages do not require it', async ({
  page,
}) => {
  await gifPage(page, '<div id="storybook-root"><img src="/two.gif"></div>');
  await page
    .locator('img')
    .evaluate((image: HTMLImageElement) => image.decode());
  await page.evaluate(() =>
    Object.defineProperty(globalThis, 'ImageDecoder', {
      configurable: true,
      value: undefined,
    }),
  );
  await expect(freezePercyGifs(page)).rejects.toThrow(
    'does not support GIF ImageDecoder',
  );
  await page.setContent('<div id="storybook-root">No GIF</div>');
  expect(await freezePercyGifs(page)).toEqual([]);
});

for (const portal of [false, true]) {
  test(`finite ${portal ? 'portal' : 'story'} height transition finishes before geometry is accepted`, async ({
    page,
  }) => {
    await page.setContent(
      portal
        ? '<div id="storybook-root"></div><div role="dialog" id="box"></div>'
        : '<div id="storybook-root"><div id="box"></div></div>',
    );
    await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('#box')!;
      el.style.cssText =
        'height:10px;width:100px;transition:height 500ms linear';
      void el.offsetHeight;
      el.style.height = '100px';
    });
    const result = await settlePercyCapture(page);
    expect(result.finiteAnimationsObserved).toBeGreaterThan(0);
    expect(result.stableFrames).toBe(3);
    expect(
      await page
        .locator('#box')
        .evaluate((el) => el.getBoundingClientRect().height),
    ).toBe(100);
  });
}

test('a body-level Tippy wrapper finishes its fade before capture readiness', async ({
  page,
}) => {
  await page.setContent(
    '<div id="storybook-root">Story</div><div class="tippy-box">Tooltip</div>',
  );
  await page.evaluate(async () => {
    const box = document.querySelector<HTMLElement>('.tippy-box')!;
    box.style.cssText = 'opacity:0;transition:opacity 500ms linear';
    // Paint the initial opacity so this exercises an actual compositor fade.
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    box.style.opacity = '1';
  });
  const result = await settlePercyCapture(page);
  expect(result.finiteAnimationsObserved).toBeGreaterThan(0);
  expect(result.stableFrames).toBe(3);
  expect(
    await page
      .locator('.tippy-box')
      .evaluate((box) => getComputedStyle(box).opacity),
  ).toBe('1');
});

test('infinite motion and unrelated animation are preserved without blocking readiness', async ({
  page,
}) => {
  await page.setContent(
    '<div id="storybook-root"><span>Ready</span></div><div id="outside">Outside</div>',
  );
  await page.evaluate(() => {
    document
      .querySelector('span')!
      .animate([{ opacity: 1 }, { opacity: 0.8 }], {
        duration: 100,
        iterations: Infinity,
      });
    document
      .querySelector('#outside')!
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 3600000 });
  });
  expect((await settlePercyCapture(page)).finiteAnimationsObserved).toBe(0);
  expect(
    await page.evaluate(
      () =>
        document.getAnimations().filter((a) => a.playState === 'running')
          .length,
    ),
  ).toBe(2);
});

test('an unfinished finite transition times out instead of passing', async ({
  page,
}) => {
  await page.setContent('<div id="storybook-root">Ready</div>');
  await page.evaluate(() =>
    document
      .querySelector('#storybook-root')!
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 3600000 }),
  );
  await expect(settlePercyCapture(page, 80)).rejects.toThrow('did not settle');
});

test('typography diagnostics inspect visible story glyphs and platform fonts', async ({
  page,
}) => {
  await page.setContent(
    '<code style="display:none">Hidden addon</code><div id="storybook-root"><code>Visible code</code></div>',
  );
  const result = await inspectPercyTypography(page, { platformFonts: true });
  const code = result.nodes.find((node) => node.role === 'code');
  expect(code?.text).toBe('Visible code');
  expect(result.nodes.some((node) => node.text === 'Hidden addon')).toBe(false);
  expect(
    code &&
      'fonts' in code &&
      Array.isArray(code.fonts) &&
      code.fonts.some((font) => font.glyphCount > 0),
  ).toBe(true);
  expect(result.version?.product).toContain('Chrome');
});

for (const mode of ['preserve', 'blur'] as const) {
  test(`modal focus ${mode} probe keeps the dialog and its geometry intact`, async ({
    page,
  }) => {
    await page.setContent(
      '<div id="storybook-root"><dialog open data-qa="dt-modal"><p>Unchanged modal text</p><button data-qa="dt-modal-close-button">Close</button></dialog></div>',
    );
    await page.locator('button').focus();
    const probe = await probePercyModalFocus(page, mode);
    expect(probe.before.focused).toBe(true);
    expect(probe.after.focused).toBe(mode === 'preserve');
    expect(probe.after.focusVisible).toBe(mode === 'preserve');
    expect(probe.after.open).toBe(true);
    expect(probe.after.modal).toEqual(probe.before.modal);
    expect(probe.after.close).toEqual(probe.before.close);
  });
}

test('modal focus probe refuses a missing dialog or an unexpected initial focus state', async ({
  page,
}) => {
  await page.setContent('<div id="storybook-root">No modal</div>');
  await expect(probePercyModalFocus(page, 'blur')).rejects.toThrow('requires');
  await page.setContent(
    '<div id="storybook-root"><dialog open data-qa="dt-modal"><button data-qa="dt-modal-close-button">Close</button><button id="other">Other</button></dialog></div>',
  );
  await page.locator('#other').focus();
  await expect(probePercyModalFocus(page, 'blur')).rejects.toThrow('requires');
});

test('font telemetry includes generic kbd glyphs and bounded fractional geometry', async ({
  page,
}) => {
  await page.setContent(
    '<div id="storybook-root" style="height:20.25px"><kbd style="font-family:monospace">Arrow keys</kbd></div>',
  );
  const state = await inspectPercyTypography(page, { platformFonts: true });
  const kbd = state.nodes.find((node) => node.role === 'kbd');
  expect(kbd?.fontFamily).toBe('monospace');
  expect(kbd?.rect.width).toBeGreaterThan(0);
  expect(kbd?.rangeRects.length).toBeLessThanOrEqual(13);
  expect(
    state.geometry.find((node) => node.selector === '#storybook-root')?.height,
  ).toBe(20.25);
});

async function focusedTransitionModal(
  page: import('@playwright/test').Page,
  duration: string,
) {
  await page.setContent(`
    <style>
      button { box-shadow: none; }
      button:focus-visible { box-shadow: rgb(0, 80, 255) 0 0 0 4px inset; }
    </style>
    <div id="storybook-root">Portal owner</div>
    <dialog open data-qa="dt-modal"><p>Unchanged text</p><button data-qa="dt-modal-close-button">Close</button></dialog>
  `);
  const close = page.locator('[data-qa="dt-modal-close-button"]');
  await close.focus();
  await close.evaluate((button, time) => {
    // Establish the focused style before enabling the blur-only transition.
    getComputedStyle(button).boxShadow;
    button.style.transition = `box-shadow ${time} linear`;
  }, duration);
}

test('modal blur waits for the portaled close-button shadow transition to finish', async ({
  page,
}) => {
  await focusedTransitionModal(page, '240ms');
  const probe = await probePercyModalFocus(page, 'blur');
  expect(probe.before.boxShadow).not.toBe('none');
  expect(probe.after.boxShadow).toBe('none');
  expect(probe.settling.finiteAnimationsObserved).toBeGreaterThan(0);
  expect(probe.settling.stableFrames).toBeGreaterThanOrEqual(3);
  expect(probe.after.modal).toEqual(probe.before.modal);
  expect(probe.after.close).toEqual(probe.before.close);
  expect(probe.after.text).toBe(probe.before.text);
  expect(probe.after.focused).toBe(false);
  expect(
    await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a.playState === 'running' || a.pending).length,
    ),
  ).toBe(0);
});

test('modal blur refuses invalid deadlines before changing focus and fails an unfinished transition', async ({
  page,
}) => {
  await focusedTransitionModal(page, '60s');
  await expect(probePercyModalFocus(page, 'blur', 0)).rejects.toThrow(
    'Invalid settling timeout',
  );
  await expect(page.locator('button')).toBeFocused();
  await expect(probePercyModalFocus(page, 'blur', 30)).rejects.toThrow(
    'did not settle',
  );
});

for (const change of ['close', 'hide'] as const) {
  test(`modal blur rejects ${change} during settling`, async ({ page }) => {
    await focusedTransitionModal(page, '240ms');
    await page.locator('button').evaluate((button, action) => {
      button.addEventListener(
        'blur',
        () => {
          if (action === 'close') button.closest('dialog')!.close();
          else button.style.opacity = '0';
        },
        { once: true },
      );
    }, change);
    await expect(probePercyModalFocus(page, 'blur')).rejects.toThrow(
      'changed layout or component state',
    );
  });
}
