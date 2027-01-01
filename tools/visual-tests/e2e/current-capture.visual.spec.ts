import { test, expect } from '@dialpad/test-goblin/e2e';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  readCurrentInventory,
  currentSelection,
  currentRunDirectory,
  sha256,
} from '../lib/current-capture.mjs';
import { fixtureAssets } from '../lib/assets.js';
import {
  freezePercyGifs,
  settlePercyCapture,
  inspectPercyTypography,
} from '../lib/percy-capture.js';
import {
  checkPercyState,
  inspectPercyAssets,
  inspectPercyRoot,
  observePercyRequests,
} from '../lib/percy-story.js';

import {
  openCurrentStory,
  prepareCurrentMotion,
  prepareCurrentPaint,
  currentScreenshot,
} from '../lib/current-readiness.js';
import { assertCurrentHealth } from '../lib/current-health.mjs';
import {
  currentFixtureNames,
  assertCurrentViewPixels,
} from '../lib/current-fixture-policy.mjs';
import {
  fixtureCurrentEmoji,
  prepareCurrentLayout,
  screenshotCurrentTooltips,
} from '../lib/current-fixtures.js';

const inventory = readCurrentInventory();
const directory = currentRunDirectory(
  process.env.VISUAL_CURRENT_WORKERS,
  process.env.VISUAL_CURRENT_REPETITION,
);
for (const entry of currentSelection(inventory)) {
  test(entry.id, async ({ page, browser }, testInfo) => {
    const started = performance.now();
    const timings: Record<string, number> = {};
    const errors: string[] = [];
    const time = async <T>(name: string, work: () => Promise<T>): Promise<T | undefined> => {
      const start = performance.now();
      try {
        return await work();
      } catch (error) {
        errors.push(`${name}: ${String(error)}`);
      } finally {
        timings[name] = performance.now() - start;
      }
    };
    if (entry.id === 'components-tooltip--variants') test.setTimeout(180_000);
    const requests = observePercyRequests(page);
    let external: string[] = [];
    await time('fixturesMs', async () => {
      external = await fixtureAssets(page, undefined, 'percy');
    });
    const customEmoji =
      entry.id === 'components-emoji--custom-emoji'
        ? await time('customEmojiFixtureMs', () =>
            fixtureCurrentEmoji(
              page,
              JSON.parse(
                readFileSync(
                  path.join(
                    process.env.VISUAL_CURRENT_SOURCE_ROOT!,
                    'packages/dialtone-vue/common/custom-emoji.json',
                  ),
                  'utf8',
                ),
              ),
            ),
          )
        : undefined;
    const story = await time('navigationMs', () =>
      openCurrentStory(page, entry),
    );
    await time('stateMs', () => checkPercyState(page, entry.stateCheck));
    await time('layoutMs', () => prepareCurrentLayout(page, entry.id));
    await time('initialAssetsMs', () => inspectPercyAssets(page));
    const gifs = await time('gifsMs', () => freezePercyGifs(page));
    const motion = await time('motionMs', () => prepareCurrentMotion(page, entry.id));
    const compositing = await time('compositingMs', () => prepareCurrentPaint(page, entry.id));
    const settling = await time('settlingMs', () => settlePercyCapture(page));
    const preparedAssets = await time('assetsMs', () =>
      inspectPercyAssets(page),
    );
    const screenshot = await time('screenshotMs', async () =>
      entry.id === 'components-tooltip--variants'
        ? await screenshotCurrentTooltips(page, inventory.percyCSS)
        : await currentScreenshot(page, inventory.percyCSS),
    );
    const clip = screenshot?.clip;
    const assets = screenshot?.assets ?? preparedAssets;
    const root = await time('rootMs', () => inspectPercyRoot(page));
    const actual = screenshot?.png;
    if (screenshot && !screenshot.stable)
      errors.push(
        `Current capture pixels did not settle after ${screenshot.attempts} paints`,
      );
    if (customEmoji) {
      await time('customEmojiMs', async () => {
        const image = page.locator('[data-qa="dt-emoji-image"]');
        await expect(image).toBeVisible();
        await expect(image).toHaveAttribute('aria-label', 'blinkingguy');
        await expect(image).toHaveAttribute('src', customEmoji.image);
        expect(
          await image.evaluate(
            (img: HTMLImageElement) =>
              img.complete &&
              img.naturalWidth === 32 &&
              img.naturalHeight === 32,
          ),
        ).toBe(true);
      });
    }
    const typography = await time('typographyMs', () => inspectPercyTypography(page));
    const effectiveState = await time('effectiveStateMs', () =>
      page.evaluate(
        async ({ id, args, globals }) => {
          const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
          const context = preview.getStoryContext(await preview.loadStory({ storyId: id }));
          return JSON.parse(
            JSON.stringify({
              args: Object.fromEntries(args.map((key) => [key, context.args[key]])),
              globals: Object.fromEntries(globals.map((key) => [key, context.globals[key]])),
            }),
          );
        },
        {
          id: entry.id,
          args: [
            ...new Set([
              ...Object.keys(entry.percy.args ?? {}),
              ...(entry.id === 'components-emoji--custom-emoji'
                ? ['code']
                : entry.id === 'components-resizable--right-to-left'
                  ? ['direction']
                  : []),
            ]),
          ],
          globals: Object.keys(entry.percy.globals ?? {}),
        },
      ),
    );
    const candidates = path.join(directory, 'candidates');
    mkdirSync(candidates, { recursive: true });
    const file = path.join(candidates, entry.id + '.png');
    if (actual) {
      writeFileSync(file, actual);
      await testInfo.attach('actual', { path: file, contentType: 'image/png' });
    }
    timings.totalMs = performance.now() - started;
    const state = {
      id: entry.id,
      name: entry.name,
      source: inventory.source,
      policy: inventory.policy,
      workerIndex: testInfo.workerIndex,
      parallelIndex: testInfo.parallelIndex,
      workers: Number(process.env.VISUAL_CURRENT_WORKERS),
      repetition: Number(process.env.VISUAL_CURRENT_REPETITION),
      story,
      effectiveState,
      clip,
      gifs: [...(gifs ?? []), ...(screenshot?.gifs ?? [])],
      settling,
      motion,
      compositing,
      pixelStability: screenshot
        ? { matched: screenshot.stable, attempts: screenshot.attempts }
        : null,
      captureFixtures: currentFixtureNames(entry.id),
      customEmoji,
      views: screenshot && 'views' in screenshot ? screenshot.views : undefined,
      assets,
      root,
      typography,
      requests,
      externalFailures: external,
      errors,
      timings,
      browserVersion: browser.version(),
      png: actual
        ? {
            sha256: sha256(actual),
            width: actual.readUInt32BE(16),
            height: actual.readUInt32BE(20),
          }
        : null,
    };
    const metadata = path.join(candidates, entry.id + '.json');
    writeFileSync(metadata, JSON.stringify(state, null, 2) + '\n');
    await testInfo.attach('capture-state', {
      path: metadata,
      contentType: 'application/json',
    });
    expect(errors, 'Capture preparation errors are blocking').toEqual([]);
    expect(
      effectiveState,
      'Effective state must be retained for cross-run comparison',
    ).toBeDefined();
    assertCurrentHealth(state);
    if (actual) assertCurrentViewPixels(actual, state);
    expect(state.png?.width).toBe(1280);
    expect(state.png?.height).toBe(clip?.height);
  });
}
