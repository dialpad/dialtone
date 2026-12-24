import { expect, type Page } from '@playwright/test';

// Preserve the Date encoding used by @percy/storybook 6.
export function serializePercyArgs(values: Record<string, any> = {}) {
  return Object.entries(values)
    .map(([key, value]) => {
      if (!/^[a-zA-Z0-9 _-]+$/.test(key))
        throw new Error('Unsupported Percy argument key: ' + key);
      let encoded;
      if (value instanceof Date) encoded = `!date(${value.toISOString()})`;
      else if (value === null || value === undefined) encoded = `!${value}`;
      else if (typeof value === 'boolean' || typeof value === 'number')
        encoded = String(value);
      else if (typeof value === 'string' && /^[a-zA-Z0-9 _-]*$/.test(value))
        encoded = value.replace(/ /g, '+');
      else throw new Error('Unsupported Percy argument value: ' + key);
      return `${key.replace(/ /g, '+')}:${encoded}`;
    })
    .join(';');
}

export async function openPercyStory(
  page: Page,
  reference: { id: string; percy: Record<string, any> },
) {
  await page.goto(`/iframe.html?id=${reference.id}`);
  await page.waitForFunction(
    () => (globalThis as any).__STORYBOOK_PREVIEW__?.ready,
  );
  // Load the same source metadata without applying the pilot's onUpdateArgs fallback.
  const details = await page.evaluate(async (id) => {
    const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
    await preview.ready();
    const story = await preview.loadStory({ storyId: id });
    const percy = story.parameters.percy ?? {};
    return {
      percy: JSON.parse(JSON.stringify(percy)),
      args: Object.entries(percy.args ?? {}).map(([key, value]) => [
        key,
        value instanceof Date ? { date: value.toISOString() } : { value },
      ]),
      globals: percy.globals ?? {},
    };
  }, reference.id);
  expect(details.percy).toEqual(reference.percy);
  const args = Object.fromEntries(
    details.args.map(([key, encoded]: any) => [
      key,
      encoded.date ? new Date(encoded.date) : encoded.value,
    ]),
  );
  const unsupported = Object.keys(details.percy).filter(
    (key) => !['args', 'globals', 'skip', 'name', 'globalShow'].includes(key),
  );
  expect(unsupported, 'Review new Percy capture options').toEqual([]);
  const query = serializePercyArgs(args),
    globals = serializePercyArgs(details.globals);
  await page.goto(
    `/iframe.html?id=${reference.id}${query ? '&args=' + query : ''}${globals ? '&globals=' + globals : ''}`,
  );
  await page.waitForFunction((id) => {
    const render = (globalThis as any).__STORYBOOK_PREVIEW__?.currentRender;
    return render?.id === id && render.phase === 'finished';
  }, reference.id);
  await expect(page.locator('#storybook-root')).toBeAttached();
  await expect(page.locator('#storybook-root')).not.toContainText(
    'Error loading story',
  );
  await page.mouse.move(-1, -1);
  return { url: page.url(), declaredPercy: details.percy };
}

export async function checkPercyState(page: Page, stateCheck: string) {
  if (stateCheck === 'closed-popover')
    await expect(page.locator('[data-qa="dt-popover"]:visible')).toHaveCount(0);
  if (stateCheck === 'closed-emoji-picker')
    await expect(
      page.locator('[data-qa="dt-emoji-picker"]:visible'),
    ).toHaveCount(0);
  if (stateCheck === 'composite-tooltips')
    await expect
      .poll(() => page.locator('[data-qa="dt-tooltip"]:visible').count())
      .toBeGreaterThan(1);
}

export async function percyClip(page: Page) {
  return page.evaluate(() => ({
    x: 0,
    y: 0,
    width: 1280,
    height: Math.max(
      1024,
      Math.ceil(
        Math.max(
          document.documentElement.scrollHeight,
          document.body.scrollHeight,
        ),
      ),
    ),
  }));
}

export function observePercyRequests(page: Page) {
  const httpErrors: { url: string; status: number; resourceType: string }[] =
    [];
  const requestFailures: { url: string; error: string | null }[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400)
      httpErrors.push({
        url: response.url(),
        status: response.status(),
        resourceType: response.request().resourceType(),
      });
  });
  page.on('requestfailed', (request) =>
    requestFailures.push({
      url: request.url(),
      error: request.failure()?.errorText ?? null,
    }),
  );
  return { httpErrors, requestFailures };
}

// Element/text geometry accepts media-only stories while rejecting empty/hidden roots.
export async function inspectPercyRoot(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('#storybook-root');
    if (!root)
      return { attached: false, visibleElements: 0, visibleText: false };
    const visible = (element: Element) =>
      element.checkVisibility({
        checkOpacity: true,
        checkVisibilityCSS: true,
      }) &&
      [...element.getClientRects()].some(
        (rect) => rect.width > 0 && rect.height > 0,
      );
    const visibleElements = [...root.querySelectorAll('*')].filter(
      (element) =>
        !['SCRIPT', 'STYLE', 'TEMPLATE'].includes(element.tagName) &&
        visible(element),
    ).length;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let visibleText = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (
        !node.textContent?.trim() ||
        !node.parentElement ||
        !visible(node.parentElement)
      )
        continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if (
        [...range.getClientRects()].some(
          (rect) => rect.width > 0 && rect.height > 0,
        )
      ) {
        visibleText = true;
        break;
      }
    }
    return { attached: true, visibleElements, visibleText };
  });
}

export async function inspectPercyAssets(page: Page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    // Preserve lazy loading and story state; do not force the pilot's eager image pass.
    await Promise.all(
      [...document.images]
        .filter((image) => image.loading !== 'lazy' || image.complete)
        .map((image) => image.decode().catch(() => undefined)),
    );
    for (let frame = 0; frame < 2; frame++)
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
    // Only exempt the known Windows-local fallback when CSS confirms it has no URL source.
    // A downloaded font failure (including one with this family name) must still fail.
    const sources: string[] = [];
    let readable = true;
    const inspectRules = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (
          rule instanceof CSSFontFaceRule &&
          rule.style.getPropertyValue('font-family').replace(/["']/g, '') ===
            'Segoe UI Adjusted'
        ) {
          sources.push(
            rule.style
              .getPropertyValue('src')
              .replace(/["']/g, '')
              .trim()
              .toLowerCase(),
          );
        }
        if (rule instanceof CSSImportRule && rule.styleSheet)
          inspectSheet(rule.styleSheet);
        else if ('cssRules' in rule)
          inspectRules((rule as CSSGroupingRule).cssRules);
      }
    };
    const inspectSheet = (sheet: CSSStyleSheet) => {
      try {
        inspectRules(sheet.cssRules);
      } catch {
        readable = false;
      }
    };
    for (const sheet of document.styleSheets) inspectSheet(sheet);
    const optionalLocalFonts: string[] = [];
    const fonts = [...document.fonts]
      .filter((font) => font.status === 'error')
      .filter((font) => {
        if (
          font.family.replace(/["']/g, '') === 'Segoe UI Adjusted' &&
          readable &&
          sources.length > 0 &&
          sources.every((source) => source === 'local(segoe ui)')
        ) {
          optionalLocalFonts.push(font.family);
          return false;
        }
        return true;
      })
      .map((font) => font.family);
    return {
      broken: [...document.images]
        .filter(
          (image) =>
            image.currentSrc && image.complete && image.naturalWidth === 0,
        )
        .map((image) => image.currentSrc),
      fonts,
      optionalLocalFonts,
      deferredLazy: [...document.images]
        .filter((image) => image.loading === 'lazy' && !image.complete)
        .map((image) => image.src),
    };
  });
}
