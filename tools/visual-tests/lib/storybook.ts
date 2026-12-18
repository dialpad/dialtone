import { expect, type Page } from '@playwright/test';
import { storyUrl } from '@dialpad/test-goblin/e2e/visual';

export interface VisualStory {
  id: string;
  title: string;
  name: string;
  importPath: string;
  percyName: string;
  percy: Record<string, any>;
}

export async function openStory(
  page: Page,
  id: string,
  args: Record<string, any> = {},
  globals: Record<string, any> = {},
) {
  await page.goto(storyUrl(id, { args, globals }));
  await page.waitForFunction((storyId) => {
    const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
    return preview?.currentRender?.id === storyId && preview.currentRender.phase === 'finished';
  }, id);
  const selectedArgs = async () =>
    page.evaluate(
      async ({ storyId, keys }) => {
        const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
        const context = preview.getStoryContext(await preview.loadStory({ storyId }));
        return Object.fromEntries(keys.map((key) => [key, context.args[key]]));
      },
      { storyId: id, keys: Object.keys(args) },
    );
  // Storybook drops URL args absent from inferred arg types. Avoid remounting stories
  // whose initial state already matches, because that can close native dialogs.
  if (JSON.stringify(await selectedArgs()) !== JSON.stringify(args)) {
    await page.evaluate(
      async ({ storyId, updatedArgs }) => {
        await (globalThis as any).__STORYBOOK_PREVIEW__.onUpdateArgs({ storyId, updatedArgs });
      },
      { storyId: id, updatedArgs: args },
    );
    await page.waitForFunction((storyId) => {
      const render = (globalThis as any).__STORYBOOK_PREVIEW__?.currentRender;
      return render?.id === storyId && render.phase === 'finished';
    }, id);
  }
  await expect.poll(selectedArgs).toEqual(args);
  await expect(page.locator('#storybook-root')).toBeAttached();
  await expect(page.locator('#storybook-root')).not.toContainText('Error loading story');
}

export async function loadStory(page: Page, id: string): Promise<VisualStory> {
  return page.evaluate(async (storyId) => {
    const preview = (globalThis as any).__STORYBOOK_PREVIEW__;
    await preview.ready();
    const story = await preview.loadStory({ storyId });
    return JSON.parse(
      JSON.stringify({
        id: story.id,
        title: story.title ?? story.kind,
        name: story.name,
        percyName: `${story.kind}: ${story.name}`,
        importPath: story.parameters.fileName,
        percy: story.parameters.percy ?? {},
      }),
    );
  }, id);
}
