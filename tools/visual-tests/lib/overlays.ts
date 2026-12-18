import { expect, type Locator, type Page } from '@playwright/test';
import { settle } from '@dialpad/test-goblin/e2e/visual';

export interface OverlayCapture {
  name: string;
  anchor: string;
  kind: 'popover' | 'tooltip';
  parentAnchor?: string;
  clickToOpen?: boolean;
}

async function contentId(anchor: Locator, kind: OverlayCapture['kind']) {
  const attribute = kind === 'popover' ? 'aria-controls' : 'aria-describedby';
  // The legacy nested Dropdown template binds expanded state but not controls.
  // Resolve its popup through the documented Tippy reference API in that case.
  const resolvedId = async () =>
    (await anchor.getAttribute(attribute)) ||
    (kind === 'popover'
      ? await anchor.evaluate((element) => {
          const reference = element.closest('[data-qa="dt-popover-anchor"]')?.firstElementChild as
            | (HTMLElement & { _tippy?: { popper: HTMLElement } })
            | undefined;
          return reference?._tippy?.popper.querySelector<HTMLElement>('[data-qa="dt-popover"]')?.id;
        })
      : undefined);
  await expect.poll(resolvedId).toMatch(/\S+/);
  const ids = (await resolvedId())!.trim().split(/\s+/);
  expect(ids, `${attribute} must identify one overlay`).toHaveLength(1);
  return ids[0];
}

export async function isolateOverlay(page: Page, capture: OverlayCapture) {
  const anchor = page.getByRole('button', { name: capture.anchor, exact: true, includeHidden: true });
  await expect(anchor).toHaveCount(1);
  await anchor.scrollIntoViewIfNeeded();
  if (capture.clickToOpen && !(await anchor.getAttribute('aria-describedby'))) await anchor.click();
  const targetId = await contentId(anchor, capture.kind);
  const keptIds = [targetId];
  if (capture.parentAnchor) {
    const parent = page.getByRole('button', { name: capture.parentAnchor, exact: true, includeHidden: true });
    keptIds.push(await contentId(parent, 'popover'));
  }

  // Tippy v6 documents _tippy on both reference and popper elements. Dismiss only
  // siblings through hide/unmount; never force the selected overlay open or alter its rendered styles.
  // A fresh page for each capture restores the story's original controlled state.
  await page.evaluate((ids) => {
    type Popper = HTMLElement & { _tippy?: { hide(): void; unmount(): void } };
    const kept = ids.map((id) => {
      const root = document.getElementById(id)?.closest<Popper>('[data-tippy-root]');
      if (!root?._tippy) throw new Error(`Missing Tippy instance for ${id}`);
      return root;
    });
    for (const root of document.querySelectorAll<Popper>('[data-tippy-root]')) {
      if (!root._tippy) throw new Error('Unsupported overlay without a Tippy instance');
      if (!kept.includes(root)) {
        root._tippy.hide();
        // Headless Popover rendering delegates DOM removal to its caller.
        root._tippy.unmount();
      }
    }
  }, keptIds);

  await settle(page, { loadingSelector: false });
  // Center the active anchor after sibling cleanup. Merely being visible is not
  // enough: a nested popup can otherwise extend beyond the screenshot viewport.
  await anchor.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'nearest' }));
  await settle(page, { loadingSelector: false });
  for (const id of keptIds) {
    const overlay = page.locator(`[id=${JSON.stringify(id)}]`);
    await expect(overlay).toBeVisible();
    await expect(overlay).toBeInViewport({ ratio: 1 });
    await expect.poll(async () => {
      const box = await overlay.boundingBox();
      const viewport = page.viewportSize()!;
      return !!box && Math.floor(box.x) >= 0 && Math.floor(box.y) >= 0 &&
        Math.ceil(box.x + box.width) <= viewport.width && Math.ceil(box.y + box.height) <= viewport.height;
    }, { message: `${capture.name} must fit entirely inside the screenshot` }).toBe(true);
    await expect(overlay).not.toHaveText(/^\s*$/);
  }
  await expect(page.locator('[data-tippy-root]:visible')).toHaveCount(keptIds.length);
  await expect(anchor).toBeInViewport({ ratio: 1 });
}
