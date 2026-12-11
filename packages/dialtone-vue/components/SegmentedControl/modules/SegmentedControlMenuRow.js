// Internal to DtSegmentedControl's overflow="menu": one More menu row for a segment that doesn't fit. A DtListItem
// (menuitemradio) that shows the segment as it renders, through the segment's own slot functions: its icons and badges,
// and its text, or for an icon-only segment its aria-label.
import { h } from 'vue';
import { DtListItem } from '../../ListItem';
import { overflowRowSlots } from '@/common/composables/overflowRow';

/** A segment's aria-label: its ariaLabel prop, else the deprecated label. */
export function itemName (item) {
  return item.ariaLabel ?? item.label;
}

export default {
  name: 'DtSegmentedControlMenuRow',

  props: {
    // The registered DtSegmentedControlItem instance this row stands for.
    item: { type: Object, required: true },
    rowId: { type: String, required: true },
    disabled: { type: Boolean, default: false },
  },

  emits: ['select'],

  render () {
    const { item } = this;
    return h(DtListItem, {
      id: this.rowId,
      role: 'menuitemradio',
      navigationType: 'arrow-keys',
      disabled: this.disabled,
      'aria-label': itemName(item) || undefined,
      'data-qa': 'dt-segmented-control-overflow-item',
      'data-value': item.value,
      onClick: event => this.$emit('select', event),
    }, overflowRowSlots(item.$slots, {
      name: itemName(item) ?? '',
      regionClass: 'd-segmented-control__menu-region',
    }));
  },
};
