import { expect, type Page } from '@playwright/test';
import { percyClip, serializePercyArgs, inspectPercyAssets } from './percy-story.js';
import { prepareCaptureArgs } from './capture-readiness.js';
import { freezePercyGifs } from './percy-capture.js';
import { currentFixtureArgs } from './current-fixture-policy.mjs';

/** Load metadata without mounting a throwaway copy of the target story. */
export async function openCurrentStory(
  page: Page,
  entry: { id: string; percy: Record<string, any> },
) {
  await page.goto('/iframe.html');
  await page.waitForFunction(() => (globalThis as any).__STORYBOOK_PREVIEW__?.ready);
  const details = await page.evaluate(async (id) => {
    const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
    await preview.ready();
    const story = await preview.loadStory({ storyId: id });
    const percy = story.parameters.percy ?? {};
    const context = preview.getStoryContext(story);
    return {
      percy: JSON.parse(JSON.stringify(percy)),
      args: Object.entries(percy.args ?? {}).map(([key, value]) => [
        key,
        value instanceof Date ? { date: value.toISOString() } : { value },
      ]),
      globals: percy.globals ?? {},
      sourceValues: {
        backgroundImage: context.args.backgroundImage,
        code: context.args.code,
        direction:
          id === 'components-resizable--right-to-left'
            ? context.args.direction
            : undefined,
      },
    };
  }, entry.id);
  expect(details.percy, 'Source capture parameters changed').toEqual(entry.percy);
  const args = Object.fromEntries(
    details.args.map(([key, value]: any) => [key, value.date ? new Date(value.date) : value.value]),
  );
  const normalizeBackgroundImage = [
    'default',
    'critical',
    'info',
    'positive',
    'warning',
    'pinned',
  ].some((name) => entry.id === `components-banner--${name}`);
  const fixtureArgs = currentFixtureArgs(entry.id, details.sourceValues);
  const applied = {
    ...(await prepareCaptureArgs(
      page,
      { id: entry.id, normalizeBackgroundImage },
      args,
    )),
    ...fixtureArgs,
  };
  const typedDate = [
    'components-datepicker--default',
    'components-datepicker--with-popover',
  ].includes(entry.id);
  const seededContacts = entry.id === 'directives-focusgroup--recipes';
  const customEmoji = entry.id === 'components-emoji--custom-emoji';
  if (typedDate || seededContacts || customEmoji) {
    // Storybook's URL control coercion converts this Date to a numeric value.
    // Apply the declared Date before the story copies it into local component state.
    if (typedDate) expect(args.date).toBeInstanceOf(Date);
    expect(Object.keys(args).sort()).toEqual(
      seededContacts || customEmoji
        ? []
        : entry.id.endsWith('--with-popover')
          ? ['date', 'opened']
          : ['date'],
    );
    expect(details.globals).toEqual({});
    await page.evaluate(
      async ({ id, iso, opened, seed, customArgs }) => {
        const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
        if (seed !== null) {
          const original = Math.random;
          let value = seed;
          Math.random = () => {
            value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
            return value / 0x100000000;
          };
          (globalThis as any).__visualCurrentRestoreRandom = () => {
            Math.random = original;
            delete (globalThis as any).__visualCurrentRestoreRandom;
          };
        }
        if (customArgs)
          await preview.onUpdateArgs({ storyId: id, updatedArgs: customArgs });
        if (iso !== null)
          await preview.onUpdateArgs({
            storyId: id,
            updatedArgs: {
              date: new Date(iso),
              ...(opened === undefined ? {} : { opened }),
            },
          });
        await preview.onSetCurrentStory({ storyId: id, viewMode: 'story' });
      },
      {
        id: entry.id,
        iso: typedDate ? args.date.toISOString() : null,
        opened: args.opened,
        seed: seededContacts ? 4177 : null,
        customArgs: customEmoji ? applied : null,
      },
    );
  } else {
    const query = serializePercyArgs(applied),
      globals = serializePercyArgs(details.globals);
    await page.goto(
      `/iframe.html?id=${entry.id}${query ? '&args=' + query : ''}${globals ? '&globals=' + globals : ''}`,
    );
  }
  await page.waitForFunction((id) => {
    const render = (globalThis as any).__STORYBOOK_PREVIEW__?.currentRender;
    return render?.id === id && render.phase === 'finished';
  }, entry.id);
  if (seededContacts) {
    await page.evaluate(() => (globalThis as any).__visualCurrentRestoreRandom());
    await expect(page.locator('[aria-label="Contacts"] [data-qa="dt-avatar"]')).toHaveCount(3);
  }
  await expect(page.locator('#storybook-root')).toBeAttached();
  await expect(page.locator('#storybook-root')).not.toContainText('Error loading story');
  await page.mouse.move(-1, -1);
  return {
    url: page.url(),
    declaredPercy: details.percy,
    sourceValues: details.sourceValues,
    normalizations: [
      ...(normalizeBackgroundImage ? ['banner-null-background'] : []),
      ...(typedDate ? ['typed-date-before-mount'] : []),
      ...(seededContacts ? ['focusgroup-avatar-random-seed-4177'] : []),
      ...(customEmoji ? ['registered-custom-emoji'] : []),
      ...(entry.id === 'components-resizable--right-to-left'
        ? ['rtl-story-column']
        : []),
    ],
  };
}

/** Use the component's public resting state for looping Motion Text examples. */
export async function prepareCurrentMotion(page: Page, id: string) {
  let motionText = 0;
  if (id.startsWith('components-motion-text--')) {
    motionText = await page.evaluate(() => {
      const instances = new Set<any>();
      // Production Vue omits DOM __vueParentComponent links. The root VNode is
      // retained by render(); traverse it to call the component's public API.
      const visited = new Set<any>();
      const visit = (node: any) => {
        if (!node || typeof node !== 'object' || visited.has(node)) return;
        visited.add(node);
        const component = node.component;
        if (component?.type?.name === 'DtMotionText') {
          if (typeof component.proxy?.skipToEnd !== 'function')
            throw new Error('Review changed Motion Text public capture API');
          instances.add(component.proxy);
        }
        visit(component?.subTree);
        if (Array.isArray(node.children)) node.children.forEach(visit);
        visit(node.suspense?.activeBranch);
      };
      visit((document.querySelector('#storybook-root') as any)?._vnode);
      if (!instances.size) throw new Error('Missing Motion Text capture targets');
      const looping = [...instances].filter((instance) => instance.$props.loop === true);
      for (const instance of looping) instance.skipToEnd();
      return looping.length;
    });
    await page.waitForFunction(() =>
      [...document.querySelectorAll('[data-qa="dt-motion-text"]')].every(
        (element) =>
          !element.classList.contains('d-motion-text--looped') ||
          !element.classList.contains('d-motion-text--animating'),
      ),
    );
  }
  if (id === 'components-progress-bar--jumpy-upload') {
    // This finite demo updates JS state; finishing CSS transitions cannot stop it.
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100', {
      timeout: 15_000,
    });
    await expect(
      page.getByText('steps: 0 → 3 → 4 → 31 → 33 → 68 → 69 → 70 → 100', {
        exact: true,
      }),
    ).toBeVisible();
  }
  return {
    motionText,
    progress: id === 'components-progress-bar--jumpy-upload' ? 'complete' : null,
  };
}

/** Require consecutive identical paints without thresholds, masks or baseline writes. */
export async function currentScreenshot(
  page: Page,
  css: string,
  timeoutMs = 5_000,
  viewportOnly = false,
) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0)
    throw new Error('Invalid screenshot timeout');
  const start = performance.now();
  let previous: Buffer | undefined,
    attempts = 0;
  let lastClip: Awaited<ReturnType<typeof percyClip>> | undefined;
  let lastAssets: Awaited<ReturnType<typeof inspectPercyAssets>> | undefined;
  const gifs: Awaited<ReturnType<typeof freezePercyGifs>> = [];
  while (performance.now() - start < timeoutMs) {
    try {
      // Animation completion can reveal images/fonts after the initial asset pass.
      const assets = await inspectPercyAssets(page);
      gifs.push(...(await freezePercyGifs(page)));
      const clip = viewportOnly
        ? { x: 0, y: 0, width: 1280, height: 1024 }
        : await percyClip(page);
      const png = await page.screenshot({
        ...(viewportOnly ? {} : { clip, fullPage: true }),
        animations: 'disabled',
        caret: 'hide',
        style: css,
        timeout: Math.max(1, timeoutMs - (performance.now() - start)),
      });
      attempts++;
      // Finishing an animation can change layout during screenshot preparation.
      // Re-measure after that paint, and never accept a clipped/mismatched image.
      if (png.readUInt32BE(20) === clip.height && previous?.equals(png))
        return { png, clip, assets, gifs, attempts, stable: true };
      previous = png;
      lastClip = clip;
      lastAssets = assets;
    } catch (error) {
      if (!previous || !lastClip) throw error;
      return {
        png: previous,
        clip: lastClip,
        assets: lastAssets,
        gifs,
        attempts,
        stable: false,
        error: String(error),
      };
    }
  }
  if (!previous || !lastClip) throw new Error('No capturable screenshot');
  return { png: previous, clip: lastClip, assets: lastAssets, gifs, attempts, stable: false };
}

/** Keep the reviewed raster targets on consistent compositor layers. */
export async function prepareCurrentPaint(page: Page, id: string) {
  const target:
    | {
        selector: string;
        count: number;
        filter: string;
        masked: boolean;
        willChange: string;
        raster?: boolean;
        icons?: string[];
      }
    | undefined = {
    'components-avatar-group--custom-avatar': {
      selector: '#storybook-root .d-avatar--deactivated .d-avatar__canvas',
      count: 1,
      filter: 'saturate(0)',
      masked: false,
      willChange: 'filter',
    },
    'components-hovercard--default': {
      selector: '#storybook-root [data-qa="dt-avatar"]',
      count: 1,
      filter: 'none',
      masked: true,
      willChange: 'filter',
    },
    'components-hovercard--with-input': {
      selector: '#storybook-root [data-qa="dt-avatar"]',
      count: 1,
      filter: 'none',
      masked: true,
      willChange: 'filter',
    },
    'components-emoji-text-wrapper--variants': {
      selector:
        '#storybook-root button.d-btn--primary.d-btn--critical:has([data-qa="emoji-text-wrapper"])',
      count: 1,
      filter: 'none',
      masked: false,
      willChange: 'transform',
      raster: true,
    },
    'components-tabs--overflow-menu-clipped': {
      selector: '#storybook-root [data-qa="dt-tab-overflow"] .d-tablist__more-chevron',
      count: 3,
      filter: 'none',
      masked: false,
      willChange: 'transform',
      raster: true,
      icons: ['Chevron Down', 'Chevron Down', 'Chevron Right'],
    },
  }[id];
  if (!target) return [];
  const { selector } = target;
  const elements = page.locator(selector);
  await expect(elements, 'Review changed compositing targets').toHaveCount(target.count);
  const inspect = () =>
    elements.evaluateAll((nodes) =>
      nodes.map((element) => {
        const style = getComputedStyle(element);
        const rect = (node: Element) => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return { x, y, width, height };
        };
        const trigger = element.closest('[data-qa="dt-tab-overflow"]');
        return {
          filter: style.filter,
          maskImage: style.maskImage,
          contentMask: element.querySelector('.d-avatar__canvas')
            ? getComputedStyle(element.querySelector('.d-avatar__canvas')!).maskImage
            : null,
          willChange: style.willChange,
          transform: style.transform,
          borderRadius: style.borderRadius,
          backgroundColor: style.backgroundColor,
          color: style.color,
          rect: rect(element),
          children: [...element.querySelectorAll('*')].map(rect),
          content: element.innerHTML,
          icon: element.getAttribute('data-name'),
          expanded: trigger?.getAttribute('aria-expanded') ?? null,
          focused:
            element === document.activeElement ||
            element.closest('button') === document.activeElement,
        };
      }),
    );
  const before = await inspect();
  for (const item of before) {
    expect(
      item.filter,
      target.raster ? 'Review changed raster filter' : 'Review changed avatar filter',
    ).toBe(target.filter);
    if (target.masked) {
      expect(typeof item.contentMask, 'Review changed avatar mask').toBe('string');
      expect(item.contentMask, 'Review changed avatar mask').not.toBe('none');
    }
    expect(item.willChange, 'Review changed source compositing').toBe('auto');
    if (target.raster) expect(item.transform, 'Review changed raster transform').toBe('none');
    if (target.icons) expect(item.expanded, 'Review changed Tabs menu state').toBe('false');
  }
  if (target.icons)
    expect(
      before.map((item) => item.icon),
      'Review changed Tabs chevrons',
    ).toEqual(target.icons);
  await elements.evaluateAll((nodes, value) => {
    for (const node of nodes) (node as HTMLElement | SVGElement).style.willChange = value;
  }, target.willChange);
  const after = await inspect();
  // Layer hints cannot move targets/descendants, replace content or change focus/state/styles.
  expect(after).toEqual(before.map((item) => ({ ...item, willChange: target.willChange })));
  return after.map((item) => ({ selector, ...item }));
}
