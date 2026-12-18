// Internal: a segment's aria-label, for the item itself, its More menu row and the control's unnamed-item warning. Its
// own module so the item doesn't import the menu row's renderer. (Vue's also falls back to the deprecated label, which
// isn't ported.)
export function itemName (item: { ariaLabel?: string }) {
  return item.ariaLabel;
}
