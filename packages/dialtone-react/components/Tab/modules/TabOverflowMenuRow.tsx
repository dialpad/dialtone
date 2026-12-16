import type { ReactNode, SyntheticEvent } from 'react';
import { cx, type ClassValue } from '../../../common/cx';
import { hasContent, renderSlot, type SlotProp } from '../../../common/slots';
import { DtListItem } from '../../ListItem';
import type { TabRecord } from '../TabGroupContext';

// Internal to DtTabGroup's overflow="menu": one More menu row for a hidden tab. A DtListItem that renders the tab's
// own slots (slot parity), or the group's #overflowItem slot for its content.

// One icon size in every row, whatever the group's size: rows match DtListItem's own check and its text.
const ROW_ICON_SIZE = '200';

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

export function rowId (tabId: string): string {
  return `dt-tab-overflow-row-${tabId}`;
}

/** The panel a tab controls. A passed-through aria-controls wins over the tab's props, as it does in the row. */
export function tabPanelId (tab: TabRecord): string {
  const controls = tab.attrs['aria-controls'];
  return typeof controls === 'string' ? controls.replace(/^dt-panel-/, '') : tab.panelId;
}

/**
 * A tab's accessible name as it renders: a passed-through aria-label, else its label prop. '' for a tab named by its
 * text, including one whose passed-through aria-label is empty (which clears the name on the tab too).
 */
export function tabName (tab: TabRecord): string {
  return (tab.attrs['aria-label'] as string | undefined) ?? tab.label;
}

/** Whether a tab is disabled. */
export function tabDisabled (tab: TabRecord): boolean {
  return Boolean(tab.isDisabled) || String(tab.attrs['aria-disabled']) === 'true';
}

/** The record #overflow's hiddenTabs and #overflowItem's tab give consumers: plain data, no component instance. */
export interface TabInfo {
  id: string;
  panelId: string;
  label: string;
  disabled: boolean;
}

export function tabRecord (tab: TabRecord): TabInfo {
  return { id: tab.id, panelId: tabPanelId(tab), label: tab.label, disabled: tabDisabled(tab) };
}

// One wrapper per row region, so several slots in a region sit in a line, in DtButton's order.
const region = (nodes: ReactNode[]) => <span className="d-tablist__menu-region">{nodes}</span>;

export interface DtTabOverflowMenuRowProps {
  /** The registered DtTab this row stands for. */
  tab: TabRecord;
  /** menuitem, or menuitemradio when only More shows. */
  role?: 'menuitem' | 'menuitemradio';
  checked?: boolean;
  /** The group's #overflowItem slot, when given. */
  itemSlot?: ((scope: { tab: TabInfo }) => ReactNode) | null;
  /** Classes for #overflowItem's content. */
  itemClass?: ClassValue;
  onSelect: (event: SyntheticEvent<HTMLElement>) => void;
}

export function DtTabOverflowMenuRow ({
  tab, role = 'menuitem', checked = false, itemSlot = null, itemClass = '', onSelect,
}: DtTabOverflowMenuRowProps) {
  const { attrs, slots } = tab;
  const iconSize = ROW_ICON_SIZE;
  let start: ReactNode = undefined;
  let end: ReactNode = undefined;
  let content: ReactNode;

  if (itemSlot) {
    content = <span className={cx(itemClass)}>{itemSlot({ tab: tabRecord(tab) })}</span>;
  } else {
    const iconScope = { iconSize };
    // DtButton's order: leading, start icon, block-start icon; end icon, block-end icon, trailing.
    const startNodes = [
      slots.leading, renderSlot(slots.startIcon as SlotProp<typeof iconScope>, iconScope),
      renderSlot(slots.blockStartIcon as SlotProp<typeof iconScope>, iconScope),
    ].filter(hasContent);
    const endNodes = [
      renderSlot(slots.endIcon as SlotProp<typeof iconScope>, iconScope),
      renderSlot(slots.blockEndIcon as SlotProp<typeof iconScope>, iconScope), slots.trailing,
    ].filter(hasContent);
    // An icon-only tab's label is its row text.
    content = hasContent(slots.children) ? slots.children : tabName(tab);
    if (startNodes.length) start = region(startNodes);
    if (endNodes.length) end = region(endNodes);
  }

  // DtButton's rule for a destination: `to`, else a non-empty `href`. A link's referrer policy goes with it.
  const referrerPolicy = (attrs.referrerPolicy ?? attrs.referrerpolicy) as string | undefined;
  const destination = attrs.to
    ? { to: attrs.to as never, replace: attrs.replace as boolean | undefined, referrerPolicy }
    : (attrs.href
        ? {
            href: attrs.href as string,
            target: attrs.target as string | undefined,
            rel: attrs.rel as string | undefined,
            referrerPolicy,
          }
        : {});

  return (
    <DtListItem
      id={rowId(tab.id)}
      role={role}
      navigationType="arrow-keys"
      disabled={tabDisabled(tab)}
      selected={role === 'menuitemradio' && checked}
      aria-label={tabName(tab) || undefined}
      data-qa="dt-tab-overflow-item"
      data-tab-id={tab.id}
      {...destination}
      onClick={onSelect}
      start={start}
      end={end}
    >
      {content}
    </DtListItem>
  );
}
