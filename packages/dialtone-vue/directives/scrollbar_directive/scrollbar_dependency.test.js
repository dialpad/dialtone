import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The self-viewport scrollbar (v-dt-scrollbar's `viewport: 'self'`, DtPopover's and DtDropdown's `scrollbar` prop)
// works around OverlayScrollbars 2.10 internals:
// - its bar wheel listener reads `deltaMode`, cancels the wheel, scrolls pixel wheels itself and adds
//   `os-scrollbar-wheel` (passWheelThrough);
// - bars inside the viewport get an inline `transform: translate(x, y)` from its scroll handler, and the thumb moves
//   by `--os-scroll-percent` (pinBars);
// - it keeps image `load` listeners after destroy unless `update.elementEvents` is null;
// - it re-appends the element's children on init (not on destroy, for an element that is its own viewport),
//   restoring focus through document.activeElement (keepingFocus in components/Popover/popover_scrollbar.js);
// - its stylesheet positions `.os-scrollbar` absolutely and hides the native scrollbar on
//   `data-overlayscrollbars-initialize` (hasScrollbarStylesheet, DtPopover's initialize attribute).
// DtInput's textarea (createTextareaScrollbar) also relies on:
// - `scrollbars.slot` putting the bars outside an element that is its own viewport, without moving that element;
// - the class names scrollbar.less and input.less read: `os-scrollbar-visible` (there is something to scroll),
//   `os-scrollbar-interaction` (the pointer is on the bar or dragging it), `os-scrollbar-cornerless`,
//   `os-scrollbar-rtl`, and `overflowYScroll` and `noContent` in `data-overlayscrollbars-viewport`;
// - `overflowXHidden` and `overflowYHidden` in that attribute, rewritten to the library's `overflowXVisible` and
//   `overflowYVisible` after each of its `updated` events (unlockScrolling);
// - a press on a bar stopping the document's next click, once (releaseNextClick).
// Before moving off 2.10.0: get the unit tests and DtDropdown's Scrollbar Check stories that pin these green, and
// rerun the Chromium jump (frame-by-frame) and classic-gutter checks. For DtInput, which no story checks, hover an
// overflowing textarea and drag its scrollbar out of the field in Chromium, Firefox and WebKit.
describe('OverlayScrollbars version the self-viewport scrollbar relies on', () => {
  it.each([
    ['dialtone-vue', resolve(__dirname, '../../package.json')],
    ['the repository root', resolve(__dirname, '../../../../package.json')],
  ])('should be pinned at exactly 2.10.0 in %s', (_, path) => {
    const pkg = JSON.parse(readFileSync(path, 'utf8'));
    const version = pkg.dependencies?.overlayscrollbars ?? pkg.devDependencies?.overlayscrollbars;

    expect(version).toBe('2.10.0');
  });
});
