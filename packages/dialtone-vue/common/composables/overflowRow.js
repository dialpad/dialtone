// Internal to the overflow core (DtTabGroup's and DtSegmentedControl's overflow="menu"): what a More menu row shows
// for an item it stands for, by calling the item's own slot functions (slot parity), plus small text helpers for the
// row and More's names.
import { h } from 'vue';
import { hasSlotContent } from '@/common/utils';

/**
 * The text a node shows, without anything marked aria-hidden inside it (a visible count), in one normalized run.
 * Element boundaries count as spaces, so a label and a badge don't run together.
 */
export function readVisibleText (node) {
  const parts = [];
  const walk = el => el?.childNodes.forEach(child => {
    if (child.nodeType === Node.TEXT_NODE) parts.push(child.textContent);
    else if (child.nodeType === Node.ELEMENT_NODE && child.getAttribute('aria-hidden') !== 'true') walk(child);
  });
  walk(node);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

// Fluent wraps each placeholder in bidi isolation marks; More's names are one plain run.
export function plainMessage (message) {
  return message.replace(/[⁨⁩]/g, '');
}

// Whether rendered slot nodes have real content: a v-if'd slot renders only a comment.
const hasContent = nodes => hasSlotContent(() => nodes ?? []);

/**
 * DtListItem slots for a menu row that shows an item as the item renders it: its start content (leading, start icon,
 * block-start icon) and end content (end icon, block-end icon, trailing), in DtButton's order, each region in one
 * wrapper so several slots sit in a line. The item's text is the row's text; an icon-only item's name stands in.
 * @param {object} slots The item's slot functions.
 * @param {{ name: string, iconSize?: string, regionClass: string }} options iconSize: one size in every row, whatever
 *   the group's size, so rows match DtListItem's own check and its text.
 * @returns {{ default: Function, start?: Function, end?: Function }}
 */
export function overflowRowSlots (slots, { name, iconSize = '200', regionClass }) {
  const region = nodes => h('span', { class: regionClass }, nodes);
  const start = [slots.leading?.(), slots.startIcon?.({ iconSize }), slots.blockStartIcon?.({ iconSize })]
    .filter(hasContent);
  const end = [slots.endIcon?.({ iconSize }), slots.blockEndIcon?.({ iconSize }), slots.trailing?.()]
    .filter(hasContent);
  const nodes = slots.default?.();
  const label = hasContent(nodes) ? nodes : name;
  const rowSlots = { default: () => label };
  if (start.length) rowSlots.start = () => region(start);
  if (end.length) rowSlots.end = () => region(end);
  return rowSlots;
}
