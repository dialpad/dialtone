// Play functions for DtDropdown's Scrollbar Check stories: browser checks for the Dialtone scrollbar that jsdom
// can't make (layout, OverlayScrollbars' real listeners). The Storybook test runner plays them in CI.
import { expect, waitFor } from 'storybook/test';

const toggleMenu = (canvasElement, mode) => canvasElement.ownerDocument
  .querySelector(`[data-qa="dropdown-scrollbar-check-${mode}-button"]`).click();

const menuContent = (canvasElement, mode) => canvasElement.ownerDocument
  .querySelector(`[data-qa="dropdown-scrollbar-check-${mode}-content"]`);

const openMenu = (canvasElement, mode) => {
  toggleMenu(canvasElement, mode);
  return waitFor(() => {
    const content = menuContent(canvasElement, mode);
    expect(content?.checkVisibility()).toBe(true);
    // The scrollbar is created just after the menu fades in.
    if (mode === 'scrollbar') expect(content.hasAttribute('data-overlayscrollbars')).toBe(true);
    return content;
  }, { timeout: 3000 });
};

// Waits out the fade, so the page is back to its starting state for the next step and the a11y check.
const closeMenu = (canvasElement, mode) => {
  toggleMenu(canvasElement, mode);
  return waitFor(() => expect(menuContent(canvasElement, mode)?.checkVisibility()).toBeFalsy(), { timeout: 3000 });
};

const nextFrame = view => new Promise(resolve => view.requestAnimationFrame(resolve));

// A wheel over the bar is left to the browser, as over native content: not cancelled, not scrolled by
// OverlayScrollbars, and seen unchanged by listeners above.
export async function wheelCheck ({ canvasElement }) {
  const doc = canvasElement.ownerDocument;
  const content = await openMenu(canvasElement, 'scrollbar');
  const seen = [];
  const onWheel = event => seen.push({ deltaMode: event.deltaMode, defaultPrevented: event.defaultPrevented });
  doc.addEventListener('wheel', onWheel);
  try {
    content.querySelector('.os-scrollbar-vertical .os-scrollbar-track')
      .dispatchEvent(new WheelEvent('wheel', { deltaY: 100, deltaMode: 0, bubbles: true, cancelable: true }));
    await nextFrame(doc.defaultView);
    expect(seen).toEqual([{ deltaMode: 0, defaultPrevented: false }]);
    // A dispatched wheel doesn't scroll by itself, so any scroll here is OverlayScrollbars' own.
    expect(content.scrollTop).toBe(0);
  } finally {
    doc.removeEventListener('wheel', onWheel);
    await closeMenu(canvasElement, 'scrollbar');
  }
}

// Cut from 100 items to 10 after scrolling to the end, the menu's offset is clamped as a native menu's is.
export async function shrinkCheck ({ canvasElement }) {
  const view = canvasElement.ownerDocument.defaultView;
  const scrollTopAfterShrink = async (mode) => {
    const content = await openMenu(canvasElement, mode);
    content.scrollTop = content.scrollHeight;
    // A frame for the bars to follow the scroll, as they have by the time someone filters the list.
    await nextFrame(view);
    content.querySelector(`[data-qa="dropdown-scrollbar-check-${mode}-shrink"]`).click();
    await waitFor(() => expect(content.querySelectorAll('[role="menuitem"]')).toHaveLength(11));
    await nextFrame(view);
    const { scrollTop } = content;
    await closeMenu(canvasElement, mode);
    return scrollTop;
  };
  const native = await scrollTopAfterShrink('native');

  expect(await scrollTopAfterShrink('scrollbar')).toBe(native);
}
