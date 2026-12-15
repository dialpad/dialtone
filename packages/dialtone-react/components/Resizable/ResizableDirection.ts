/**
 * True when a row group runs right to left (dir="rtl" on the group or an
 * ancestor): the first panel is then on the right and pointer x runs against
 * the inline axis. Column groups are always laid out top to bottom (the
 * stylesheet pins their direction), so they are never reversed.
 */
export function isRowReversed (element: Element | null | undefined, layoutDirection: string): boolean {
  if (layoutDirection !== 'row' || !element || typeof getComputedStyle === 'undefined') return false;
  return getComputedStyle(element).direction === 'rtl';
}
