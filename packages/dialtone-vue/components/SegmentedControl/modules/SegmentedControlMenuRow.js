// Internal to DtSegmentedControl's overflow="menu": one More menu row for a segment that doesn't fit. A DtListItem
// (menuitemradio) that shows the segment as it renders, through the segment's own slot functions: its icons and badges,
// and its text, or for an icon-only segment its label.
import { h } from 'vue';
import { DtListItem } from '../../ListItem';
import { overflowRowSlots } from '@/common/composables/overflowRow';

// One icon size in every row, whatever the control's size, as in DtTabGroup's More menu.
const ROW_ICON_SIZE = '200';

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
      'aria-label': item.label || undefined,
      'data-qa': 'dt-segmented-control-overflow-item',
      'data-value': item.value,
      onClick: event => this.$emit('select', event),
    }, overflowRowSlots(item.$slots, {
      name: item.label ?? '',
      iconSize: ROW_ICON_SIZE,
      regionClass: 'd-segmented-control__menu-region',
    }));
  },
};
