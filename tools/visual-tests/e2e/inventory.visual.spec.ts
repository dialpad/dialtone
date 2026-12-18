import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { test, expect } from '@dialpad/test-goblin/e2e';
import { storyUrl } from '@dialpad/test-goblin/e2e/visual';
import { classifyStory, reconcileCoverage, expectedCaptureNames } from '../lib/coverage.mjs';
import { buildProvenance } from '../lib/provenance.mjs';
import { isCI } from '../lib/environment.mjs';
import { loadStory, type VisualStory } from '../lib/storybook.js';

test('reconcile resolved Storybook coverage', async ({ page, baseURL }) => {
  const index = await (await page.request.get(new URL('/index.json', baseURL).href)).json();
  const ids = Object.values(index.entries)
    .filter((entry: any) => entry.type === 'story')
    .map((entry: any) => entry.id)
    .sort();
  const pilot = JSON.parse(readFileSync('pilot.json', 'utf8')).map((entry: any) => entry.id);
  await page.goto(storyUrl(pilot[0]));
  await page.waitForFunction(() => (globalThis as any).__STORYBOOK_PREVIEW__?.ready);
  const extracted: VisualStory[] = await page.evaluate(async () => {
    const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
    await preview.ready();
    return JSON.parse(
      JSON.stringify(
        Object.values(await preview.extract()).map((story: any) => ({
          id: story.id,
          name: story.name,
          title: story.title ?? story.kind,
          kind: story.kind,
          percyName: `${story.kind}: ${story.name}`,
          importPath: story.parameters.fileName,
          percy: story.parameters.percy ?? {},
        })),
      ),
    );
  });
  mkdirSync('test-output', { recursive: true });
  writeFileSync('test-output/percy-extracted.json', JSON.stringify(extracted, null, 2) + '\n');
  const stories = [];
  for (const id of ids) stories.push(classifyStory(await loadStory(page, id), pilot));
  expect(extracted.map((story) => classifyStory(story, pilot)).sort((a, b) => a.id.localeCompare(b.id))).toEqual(
    stories,
  );
  expect(
    stories
      .filter((story) => story.decision !== 'excluded')
      .map((story) => story.name)
      .sort(),
  ).toEqual(expectedCaptureNames());
  const provenance = buildProvenance();
  mkdirSync('test-output', { recursive: true });
  writeFileSync('test-output/discovered-coverage.json', JSON.stringify({ ...provenance, stories }, null, 2) + '\n');
  if (process.env.VISUAL_UPDATE_INVENTORY === '1') {
    if (isCI()) throw new Error('Update the inventory locally and review its diff');
    writeFileSync('coverage.json', JSON.stringify({ ...provenance, stories }, null, 2) + '\n');
  }
  const expected = JSON.parse(readFileSync('coverage.json', 'utf8'));
  expect(reconcileCoverage(expected.stories, stories)).toEqual([]);
  expect(
    stories
      .filter((story) => story.decision === 'pilot')
      .map((story) => story.id)
      .sort(),
  ).toEqual([...pilot].sort());
});
