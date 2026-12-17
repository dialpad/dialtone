import type { ReactNode, SyntheticEvent } from 'react';
import { cx, type ClassValue } from '../../../common/cx';
import { overflowRowSlots, type OverflowRowSlots } from '../../../common/overflow-row';
import { DtListItem } from '../../ListItem';
import type { TabRecord } from '../TabGroupContext';

// Internal to DtTabGroup's overflow="menu": one More menu row for a hidden tab. A DtListItem that renders the tab's
// own slots (slot parity, through the overflow core's overflowRowSlots), or the group's #overflowItem slot for its
// content.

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
  const { attrs } = tab;
  const { children: content, start, end }: OverflowRowSlots = itemSlot
    ? { children: <span className={cx(itemClass)}>{itemSlot({ tab: tabRecord(tab) })}</span> }
    // An icon-only tab's label is its row text.
    : overflowRowSlots(tab.slots, {
        name: tabName(tab), regionClass: 'd-tablist__menu-region',
      });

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
