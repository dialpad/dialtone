import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The self-viewport scrollbar (v-dt-scrollbar's `viewport: 'self'`, DtPopover's and DtDropdown's `scrollbar` prop)
// works around OverlayScrollbars 2.10 internals:
// - its bar wheel listener reads `deltaMode`, cancels the wheel, scrolls pixel wheels itself and adds
//   `os-scrollbar-wheel` (passWheelThrough);
// - bars inside the viewport get an inline `transform: translate(x, y)` from its scroll handler, and the thumb moves
//   by `--os-scroll-percent` (pinBars);
// - it keeps image `load` listeners after destroy unless `update.elementEvents` is null;
// - it re-appends the element's children on init (not on destroy, for an element that is its own viewport),
//   restoring focus through document.activeElement (keepingFocus in components/Popover/popover_scrollbar.ts);
// - its stylesheet positions `.os-scrollbar` absolutely and hides the native scrollbar on
//   `data-overlayscrollbars-initialize` (hasScrollbarStylesheet, DtPopover's initialize attribute).
// Before moving off 2.10.0: get the unit tests and DtDropdown's Scrollbar Check stories that pin these green, and
// rerun the Chromium jump (frame-by-frame) and classic-gutter checks.
const versionIn = (relativePath: string) => {
  const pkg = JSON.parse(readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8'));
  return pkg.dependencies?.overlayscrollbars ?? pkg.devDependencies?.overlayscrollbars;
};

describe('OverlayScrollbars version the self-viewport scrollbar relies on', () => {
  it.each([
    ['dialtone-vue', '../../../dialtone-vue/package.json'],
    ['the repository root', '../../../../package.json'],
  ])('should be pinned at exactly 2.10.0 in %s', (_, path) => {
    expect(versionIn(path)).toBe('2.10.0');
  });

  // React-only: the package that ships this port pins the same version.
  it('should be pinned at exactly 2.10.0 in dialtone-react', () => {
    expect(versionIn('../../package.json')).toBe('2.10.0');
  });
});
