// Internal to DtTabGroup's overflow="menu": one More menu row for a hidden tab. A DtListItem that calls the tab's own
// slot functions (slot parity), or the group's #overflowItem slot for its content.
import { h } from 'vue';
import { DtListItem } from '../../ListItem';
import { hasSlotContent } from '@/common/utils';

// One icon size in every row, whatever the group's size: rows match DtListItem's own check and its text.
const ROW_ICON_SIZE = '200';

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

export function rowId (tabId) {
  return `dt-tab-overflow-row-${tabId}`;
}

/** The record #overflow's hiddenTabs and #overflowItem's tab give consumers: plain data, no component instance. */
export function tabRecord (tab) {
  return { id: tab.id, panelId: tab.panelId, label: tab.label, disabled: tab.isDisabled };
}

// Whether rendered slot nodes have real content: a v-if'd slot renders only a comment.
const hasContent = nodes => hasSlotContent(() => nodes ?? []);

// One wrapper per row region, so several slots in a region sit in a line, in DtButton's order.
function region (nodes) {
  return h('span', { class: 'd-tablist__menu-region' }, nodes);
}

export default {
  name: 'DtTabOverflowMenuRow',

  props: {
    // The registered DtTab instance this row stands for.
    tab: { type: Object, required: true },
    // menuitem, or menuitemradio when only More shows.
    role: { type: String, default: 'menuitem' },
    checked: { type: Boolean, default: false },
    // The group's #overflowItem slot, when given.
    itemSlot: { type: Function, default: null },
    // Classes for #overflowItem's content.
    itemClass: { type: [String, Array, Object], default: '' },
  },

  emits: ['select'],

  render () {
    const tab = this.tab;
    const tabSlots = tab.$slots;
    const attrs = tab.$attrs;
    const iconSize = ROW_ICON_SIZE;
    let slots;

    if (this.itemSlot) {
      slots = { default: () => h('span', { class: this.itemClass }, this.itemSlot({ tab: tabRecord(tab) })) };
    } else {
      // The deprecated #icon stands in for #startIcon, as DtTab does.
      const startIcon = tabSlots.startIcon || tabSlots.icon;
      // DtButton's order: leading, start icon, block-start icon; end icon, block-end icon, trailing.
      const start = [tabSlots.leading?.(), startIcon?.({ iconSize }), tabSlots.blockStartIcon?.({ iconSize })]
        .filter(hasContent);
      const end = [tabSlots.endIcon?.({ iconSize }), tabSlots.blockEndIcon?.({ iconSize }), tabSlots.trailing?.()]
        .filter(hasContent);
      // An icon-only tab's label is its row text.
      const label = hasSlotContent(tabSlots.default) ? tabSlots.default() : tab.label;
      slots = { default: () => label };
      if (start.length) slots.start = () => region(start);
      if (end.length) slots.end = () => region(end);
    }

    // DtButton's rule for a destination: `to`, else a non-empty `href`.
    const destination = attrs.to
      ? { to: attrs.to, replace: attrs.replace }
      : (attrs.href ? { href: attrs.href, target: attrs.target, rel: attrs.rel } : {});

    return h(DtListItem, {
      id: rowId(tab.id),
      role: this.role,
      navigationType: 'arrow-keys',
      disabled: tab.isDisabled,
      selected: this.role === 'menuitemradio' && this.checked,
      'aria-label': tab.label || undefined,
      'data-qa': 'dt-tab-overflow-item',
      'data-tab-id': tab.id,
      ...destination,
      onClick: event => this.$emit('select', event),
    }, slots);
  },
};
