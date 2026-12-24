import { test, expect } from '@dialpad/test-goblin/e2e';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fixtureAssets } from '../lib/assets.js';
import {
  openPercyStory,
  checkPercyState,
  percyClip,
  inspectPercyAssets,
  inspectPercyRoot,
  observePercyRequests,
} from '../lib/percy-story.js';
import {
  readReferenceExport,
  referenceRoot,
  parityOutput,
} from '../lib/percy-reference.mjs';

const manifest = readReferenceExport();
for (const reference of manifest.stories) {
  test(reference.id, async ({ page, browser }, testInfo) => {
    const requests = observePercyRequests(page);
    const externalFailures = await fixtureAssets(page, undefined, 'percy');
    const story = await openPercyStory(page, reference);
    let stateError: unknown;
    try {
      await checkPercyState(page, reference.stateCheck);
    } catch (error) {
      stateError = error;
    }
    const assets = await inspectPercyAssets(page);
    const root = await inspectPercyRoot(page);
    const clip = await percyClip(page);
    // Capture a candidate even when readiness/assets or comparison subsequently fail.
    const actual = await page.screenshot({
      clip,
      fullPage: true,
      animations: 'allow',
      caret: 'hide',
      style: manifest.capture.percyCSS,
    });
    await testInfo.attach('actual', { body: actual, contentType: 'image/png' });
    await testInfo.attach('capture-state', {
      contentType: 'application/json',
      body: Buffer.from(
        JSON.stringify(
          {
            ...story,
            clip,
            stateCheck: reference.stateCheck,
            assets,
            root,
            requests,
            externalFailures,
            browserVersion: browser.version(),
            effectiveState: await page.evaluate(async (id) => {
              const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
              const context = preview.getStoryContext(
                await preview.loadStory({ storyId: id }),
              );
              return {
                reducedMotion: matchMedia('(prefers-reduced-motion: reduce)')
                  .matches,
                args: JSON.parse(
                  JSON.stringify(
                    Object.fromEntries(
                      Object.keys(context.parameters.percy?.args ?? {}).map(
                        (key) => [key, context.args[key]],
                      ),
                    ),
                  ),
                ),
                bodyFont: getComputedStyle(document.body).fontFamily,
                codeFont: document.querySelector('code')
                  ? getComputedStyle(document.querySelector('code')!).fontFamily
                  : null,
                visiblePopovers: [
                  ...document.querySelectorAll('[data-qa="dt-popover"]'),
                ].filter(
                  (element) =>
                    element.getClientRects().length &&
                    getComputedStyle(element).visibility !== 'hidden',
                ).length,
              };
            }, reference.id),
          },
          null,
          2,
        ),
      ),
    });
    if (stateError) throw stateError;
    expect(root.attached, 'Story root must be attached').toBe(true);
    expect(
      root.visibleElements > 0 || root.visibleText,
      'Story root must contain rendered content',
    ).toBe(true);
    expect(assets.broken).toEqual([]);
    expect(assets.fonts).toEqual([]);
    expect(externalFailures).toEqual([]);
    expect(actual.readUInt32BE(16)).toBe(1280);
    expect(actual.readUInt32BE(20)).toBe(clip.height);
    // Snapshot updates, even via a bypassed CLI, can only reach this disposable copy.
    const expected = readFileSync(path.join(referenceRoot, reference.file));
    mkdirSync(path.join(parityOutput, 'expected'), { recursive: true });
    writeFileSync(
      path.join(parityOutput, 'expected', `${reference.id}.png`),
      expected,
    );
    expect(actual).toMatchSnapshot(`${reference.id}.png`, {
      threshold: 0.2,
      maxDiffPixels: 0,
    });
  });
}
