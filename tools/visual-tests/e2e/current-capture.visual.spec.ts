import { test, expect } from '@dialpad/test-goblin/e2e';
import { mkdirSync, writeFileSync } from 'node:fs';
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
import { assertCurrentHealth, invalidEmojiConsole } from '../lib/current-health.mjs';

const inventory = readCurrentInventory();
const directory = currentRunDirectory(
  process.env.VISUAL_CURRENT_WORKERS,
  process.env.VISUAL_CURRENT_REPETITION,
);
for (const entry of currentSelection(inventory)) {
  test(entry.id, async ({ page, browser, allowConsole }, testInfo) => {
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
    if (entry.id === 'components-emoji--custom-emoji') allowConsole([invalidEmojiConsole]);
    const requests = observePercyRequests(page);
    let external: string[] = [];
    await time('fixturesMs', async () => {
      external = await fixtureAssets(page, undefined, 'percy');
    });
    const story = await time('navigationMs', () => openCurrentStory(page, entry));
    await time('stateMs', () => checkPercyState(page, entry.stateCheck));
    await time('initialAssetsMs', () => inspectPercyAssets(page));
    const gifs = await time('gifsMs', () => freezePercyGifs(page));
    const motion = await time('motionMs', () => prepareCurrentMotion(page, entry.id));
    const compositing = await time('compositingMs', () => prepareCurrentPaint(page, entry.id));
    const settling = await time('settlingMs', () => settlePercyCapture(page));
    const preparedAssets = await time('assetsMs', () => inspectPercyAssets(page));
    const screenshot = await time('screenshotMs', () =>
      currentScreenshot(page, inventory.percyCSS),
    );
    const clip = screenshot?.clip;
    const assets = screenshot?.assets ?? preparedAssets;
    const root = await time('rootMs', () => inspectPercyRoot(page));
    const actual = screenshot?.png;
    if (screenshot && !screenshot.stable)
      errors.push(`Current capture pixels did not settle after ${screenshot.attempts} paints`);
    let expectedInvalidEmoji = false;
    if (entry.id === 'components-emoji--custom-emoji') {
      await time('invalidEmojiMs', async () => {
        await expect(page.locator('[data-qa="dt-emoji-image"]')).toHaveAttribute(
          'aria-label',
          'Invalid Emoji',
        );
        expectedInvalidEmoji = true;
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
          args: Object.keys(entry.percy.args ?? {}),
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
      expectedInvalidEmoji,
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
    expect(state.png?.width).toBe(1280);
    expect(state.png?.height).toBe(clip?.height);
  });
}
