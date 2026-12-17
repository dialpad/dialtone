import type { ReactNode } from 'react';
import { hasContent, renderSlot, type SlotProp } from '../slots';

// Internal to the overflow core (DtTabGroup's and DtSegmentedControl's overflow="menu"): what a More menu row shows
// for an item it stands for, by rendering the item's own slots (slot parity), plus small text helpers for the row and
// More's names.

/**
 * The text a node shows, without anything marked aria-hidden inside it (a visible count), in one normalized run.
 * Element boundaries count as spaces, so a label and a badge don't run together.
 */
export function readVisibleText (node: Node | null | undefined): string {
  const parts: (string | null)[] = [];
  const walk = (el: Node | null | undefined) => el?.childNodes.forEach(child => {
    if (child.nodeType === Node.TEXT_NODE) parts.push(child.textContent);
    else if (child.nodeType === Node.ELEMENT_NODE && (child as Element).getAttribute('aria-hidden') !== 'true') {
      walk(child);
    }
  });
  walk(node);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

// Fluent wraps each placeholder in bidi isolation marks; More's names are one plain run.
export function plainMessage (message: string): string {
  return message.replace(/[⁨⁩]/g, '');
}

/** An icon slot: content, or a function of `{ iconSize }` (DtButton's icon slot scope). */
type IconSlot = ReactNode | ((scope: never) => ReactNode);

/** The item's slots (Vue's `$slots`), as props: an icon slot gets `{ iconSize }`. */
export interface OverflowRowItemSlots {
  children?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  startIcon?: IconSlot;
  endIcon?: IconSlot;
  blockStartIcon?: IconSlot;
  blockEndIcon?: IconSlot;
}

/** DtListItem's content and its `start` and `end` regions, for a menu row. */
export interface OverflowRowSlots {
  children: ReactNode;
  start?: ReactNode;
  end?: ReactNode;
}

/**
 * DtListItem slots for a menu row that shows an item as the item renders it: its start content (leading, start icon,
 * block-start icon) and end content (end icon, block-end icon, trailing), in DtButton's order, each region in one
 * wrapper so several slots sit in a line. The item's text is the row's text; an icon-only item's name stands in.
 * iconSize: one size in every row, whatever the group's size, so rows match DtListItem's own check and its text.
 */
export function overflowRowSlots (
  slots: OverflowRowItemSlots,
  { name, iconSize = '200', regionClass }: { name: string; iconSize?: string; regionClass: string },
): OverflowRowSlots {
  const icon = (slot: IconSlot) => renderSlot(slot as SlotProp<{ iconSize: string }>, { iconSize });
  const region = (nodes: ReactNode[]) => <span className={regionClass}>{nodes}</span>;
  const start = [slots.leading, icon(slots.startIcon), icon(slots.blockStartIcon)].filter(hasContent);
  const end = [icon(slots.endIcon), icon(slots.blockEndIcon), slots.trailing].filter(hasContent);
  const rowSlots: OverflowRowSlots = { children: hasContent(slots.children) ? slots.children : name };
  if (start.length) rowSlots.start = region(start);
  if (end.length) rowSlots.end = region(end);
  return rowSlots;
}
