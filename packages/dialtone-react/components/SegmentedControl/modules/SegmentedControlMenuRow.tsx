import type { SyntheticEvent } from 'react';
import { overflowRowSlots } from '../../../common/overflow-row';
import { DtListItem } from '../../ListItem';
import type { SegmentedControlItemRecord } from '../SegmentedControlConstants';

// Internal to DtSegmentedControl's overflow="menu": one More menu row for a segment that doesn't fit. A DtListItem
// (menuitemradio) that shows the segment as it renders, through the segment's own slots: its icons and badges, and its
// text, or for an icon-only segment its label.

export interface DtSegmentedControlMenuRowProps {
  /** The registered DtSegmentedControlItem this row stands for. */
  item: SegmentedControlItemRecord;
  rowId: string;
  disabled?: boolean;
  onSelect: (event: SyntheticEvent<HTMLElement>) => void;
}

export function DtSegmentedControlMenuRow ({
  item, rowId, disabled = false, onSelect,
}: DtSegmentedControlMenuRowProps) {
  const { children, start, end } = overflowRowSlots(item.slots, {
    name: item.label ?? '',
    regionClass: 'd-segmented-control__menu-region',
  });
  return (
    <DtListItem
      id={rowId}
      role="menuitemradio"
      navigationType="arrow-keys"
      disabled={disabled}
      aria-label={item.label || undefined}
      data-qa="dt-segmented-control-overflow-item"
      data-value={item.value}
      onClick={onSelect}
      start={start}
      end={end}
    >
      {children}
    </DtListItem>
  );
}
