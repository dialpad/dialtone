// Internal: a segment's aria-label, for the item itself, its More menu row and the control's unnamed-item warning.
// Its own module so the item doesn't import the menu row's renderer.

/** A segment's aria-label: its ariaLabel prop, else the deprecated label. */
export function itemName (item) {
  return item.ariaLabel ?? item.label;
}
