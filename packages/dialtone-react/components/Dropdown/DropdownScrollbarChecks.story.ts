// Play functions for DtDropdown's Scrollbar Check stories: browser checks for the Dialtone scrollbar that a
// simulated DOM can't make (layout, OverlayScrollbars' real listeners). The Storybook test runner plays them in CI.
// DropdownScrollbarChecks.story.js, as TypeScript.
import { expect, waitFor } from 'storybook/test';

type Mode = 'scrollbar' | 'native';
interface PlayContext { canvasElement: HTMLElement }

const toggleMenu = (canvasElement: HTMLElement, mode: Mode) => canvasElement.ownerDocument
  .querySelector<HTMLElement>(`[data-qa="dropdown-scrollbar-check-${mode}-button"]`)!.click();

const menuContent = (canvasElement: HTMLElement, mode: Mode) => canvasElement.ownerDocument
  .querySelector<HTMLElement>(`[data-qa="dropdown-scrollbar-check-${mode}-content"]`);

const openMenu = (canvasElement: HTMLElement, mode: Mode) => {
  toggleMenu(canvasElement, mode);
  return waitFor(() => {
    const content = menuContent(canvasElement, mode);
    expect(content?.checkVisibility()).toBe(true);
    // The scrollbar is created just after the menu fades in.
    if (mode === 'scrollbar') expect(content!.hasAttribute('data-overlayscrollbars')).toBe(true);
    return content!;
  }, { timeout: 3000 });
};

// Waits out the fade, so the page is back to its starting state for the next step and the a11y check.
const closeMenu = (canvasElement: HTMLElement, mode: Mode) => {
  toggleMenu(canvasElement, mode);
  return waitFor(() => expect(menuContent(canvasElement, mode)?.checkVisibility()).toBeFalsy(), { timeout: 3000 });
};

const nextFrame = (view: Window) => new Promise(resolve => view.requestAnimationFrame(resolve));

// A wheel over the bar is left to the browser, as over native content: not cancelled, not scrolled by
// OverlayScrollbars, and seen unchanged by listeners above.
export async function wheelCheck ({ canvasElement }: PlayContext) {
  const doc = canvasElement.ownerDocument;
  const content = await openMenu(canvasElement, 'scrollbar');
  const seen: Array<{ deltaMode: number; defaultPrevented: boolean }> = [];
  const onWheel = (event: WheelEvent) => seen.push({
    deltaMode: event.deltaMode,
    defaultPrevented: event.defaultPrevented,
  });
  doc.addEventListener('wheel', onWheel);
  try {
    content.querySelector('.os-scrollbar-vertical .os-scrollbar-track')!
      .dispatchEvent(new WheelEvent('wheel', { deltaY: 100, deltaMode: 0, bubbles: true, cancelable: true }));
    await nextFrame(doc.defaultView!);
    expect(seen).toEqual([{ deltaMode: 0, defaultPrevented: false }]);
    // A dispatched wheel doesn't scroll by itself, so any scroll here is OverlayScrollbars' own.
    expect(content.scrollTop).toBe(0);
  } finally {
    doc.removeEventListener('wheel', onWheel);
    await closeMenu(canvasElement, 'scrollbar');
  }
}

// Cut from 200 items to 20 after scrolling to the end, the menu still shows rows and its offset is clamped as a
// native menu's is.
export async function shrinkCheck ({ canvasElement }: PlayContext) {
  const view = canvasElement.ownerDocument.defaultView!;
  const afterShrink = async (mode: Mode) => {
    const content = await openMenu(canvasElement, mode);
    content.scrollTop = content.scrollHeight;
    // A filter comes at least a frame after the scroll that reached the end: by then the bars have followed it.
    await nextFrame(view);
    content.querySelector<HTMLElement>(`[data-qa="dropdown-scrollbar-check-${mode}-shrink"]`)!.click();
    await waitFor(() => expect(content.querySelectorAll('[role="menuitem"]')).toHaveLength(21));
    await nextFrame(view);
    const box = content.getBoundingClientRect();
    const result = {
      scrollTop: content.scrollTop,
      maxScrollTop: content.scrollHeight - content.clientHeight,
      rowInView: [...content.querySelectorAll('[role="menuitem"]')].some((row) => {
        const rect = row.getBoundingClientRect();
        return rect.bottom > box.top && rect.top < box.bottom;
      }),
    };
    await closeMenu(canvasElement, mode);
    return result;
  };
  const native = await afterShrink('native');
  const scrollbar = await afterShrink('scrollbar');

  expect(scrollbar.rowInView).toBe(true);
  // The same rows in the same box: the native menu's range is the content's own (the bars can stretch the
  // scrollbar menu's scrollHeight past it).
  expect(scrollbar.scrollTop).toBeLessThanOrEqual(native.maxScrollTop);
  expect(scrollbar.scrollTop).toBe(native.scrollTop);
}

// An app that runs OverlayScrollbars on body (as Dialtone's docs site does) gets `d-scrollbar-disabled` on html while
// a modal menu locks the page: the page's bars hide, including those of a useScrollbar nested in another one's
// viewport, and the menu's own stay.
export async function modalLockCheck ({ canvasElement }: PlayContext) {
  const doc = canvasElement.ownerDocument;
  const html = doc.documentElement;
  const view = doc.defaultView!;
  const pageBars = () => [...doc.querySelectorAll('[data-qa="dropdown-scrollbar-check-page"] .os-scrollbar')];
  const shown = (bar: Element) => view.getComputedStyle(bar).display !== 'none';
  // The outer scrollbar's bars and the nested one's.
  await waitFor(() => expect(pageBars()).toHaveLength(4));

  expect(pageBars().every(shown)).toBe(true);

  // What OverlayScrollbars on body puts on html.
  html.setAttribute('data-overlayscrollbars', '');
  try {
    const content = await openMenu(canvasElement, 'scrollbar');
    const bar = content.querySelector('.os-scrollbar-vertical')!;

    expect(html.classList.contains('d-scrollbar-disabled')).toBe(true);
    expect(pageBars().filter(shown)).toEqual([]);
    expect(shown(bar)).toBe(true);
    expect(bar.querySelector('.os-scrollbar-handle')!.getBoundingClientRect().height).toBeGreaterThan(0);
  } finally {
    await closeMenu(canvasElement, 'scrollbar');
    html.removeAttribute('data-overlayscrollbars');
  }
  // The lock is released when the menu's leave transition has finished.
  await waitFor(() => expect(html.classList.contains('d-scrollbar-disabled')).toBe(false));

  expect(pageBars().every(shown)).toBe(true);
}

// The bars sit inside the menu, so an elastic overscroll past its ends, in either direction, would carry them: a
// menu with the Dialtone scrollbar doesn't bounce, and one without it is unchanged.
export async function overscrollCheck ({ canvasElement }: PlayContext) {
  const overscroll = async (mode: Mode) => {
    const content = await openMenu(canvasElement, mode);
    const style = canvasElement.ownerDocument.defaultView!.getComputedStyle(content);
    const value = [style.overscrollBehaviorBlock, style.overscrollBehaviorInline];
    await closeMenu(canvasElement, mode);
    return value;
  };

  expect(await overscroll('scrollbar')).toEqual(['none', 'none']);
  expect(await overscroll('native')).toEqual(['auto', 'auto']);
}
