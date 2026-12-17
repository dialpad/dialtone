// Internal to DtTabGroup's overflow="menu": one More menu row for a hidden tab. A DtListItem that calls the tab's own
// slot functions (slot parity, through the overflow core's overflowRowSlots), or the group's #overflowItem slot for its
// content.
import { h } from 'vue';
import { DtListItem } from '../../ListItem';
import { overflowRowSlots } from '@/common/composables/overflowRow';

export function rowId (tabId) {
  return `dt-tab-overflow-row-${tabId}`;
}

// A tab as it renders, wherever it shows: a passed-through aria-controls or aria-disabled wins over the tab's props,
// as it does for the row (DtTabGroup reads the rendered tab).
const attr = (tab, name, camel) => tab.$attrs[name] ?? tab.$attrs[camel];

/** The panel a tab controls. */
export function tabPanelId (tab) {
  const controls = attr(tab, 'aria-controls', 'ariaControls');
  return typeof controls === 'string' ? controls.replace(/^dt-panel-/, '') : tab.panelId;
}

/** What the group's `selected` names a tab by: its panel, or in a navigation group, which has no panels, its id. */
export function tabKey (tab, navigation) {
  return navigation ? tab.id : tabPanelId(tab);
}

/**
 * A tab's accessible name as it renders: its aria-label (ariaLabel), else the deprecated label. '' for a tab named by
 * its text, including one whose aria-label is empty (which clears the name on the tab too).
 */
export function tabName (tab) {
  return tab.resolvedAriaLabel;
}

/** Whether a tab is disabled. */
export function tabDisabled (tab) {
  return Boolean(tab.isDisabled) || String(attr(tab, 'aria-disabled', 'ariaDisabled')) === 'true';
}

/** The record #overflow's hiddenTabs and #overflowItem's tab give consumers: plain data, no component instance. */
export function tabRecord (tab) {
  return { id: tab.id, panelId: tabPanelId(tab), label: tabName(tab), disabled: tabDisabled(tab) };
}

export default {
  name: 'DtTabOverflowMenuRow',

  props: {
    // The registered DtTab instance this row stands for.
    tab: { type: Object, required: true },
    // menuitem, or menuitemradio when only More shows.
    role: { type: String, default: 'menuitem' },
    checked: { type: Boolean, default: false },
    // In a navigation group: true for the current page's row, false for the others; unset otherwise.
    current: { type: Boolean, default: undefined },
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
    const slots = this.itemSlot
      ? { default: () => h('span', { class: this.itemClass }, this.itemSlot({ tab: tabRecord(tab) })) }
      // The deprecated #icon stands in for #startIcon, as DtTab does. An icon-only tab's label is its row text.
      : overflowRowSlots({ ...tabSlots, startIcon: tabSlots.startIcon || tabSlots.icon }, {
          name: tabName(tab), regionClass: 'd-tablist__menu-region',
        });

    // DtButton's rule for a destination: `to`, else a non-empty `href`. A link's referrer policy goes with it.
    const destination = attrs.to
      ? { to: attrs.to, replace: attrs.replace, referrerpolicy: attr(tab, 'referrerpolicy', 'referrerPolicy') }
      : (attrs.href
          ? { href: attrs.href, target: attrs.target, rel: attrs.rel, referrerpolicy: attr(tab, 'referrerpolicy', 'referrerPolicy') }
          : {});

    return h(DtListItem, {
      id: rowId(tab.id),
      role: this.role,
      navigationType: 'arrow-keys',
      disabled: tabDisabled(tab),
      // The check: a choice's (menuitemradio, aria-checked), or in a navigation group the current page's, shown only.
      selected: this.checked && (this.role === 'menuitemradio' || this.current === true),
      'aria-label': tabName(tab) || undefined,
      'data-qa': 'dt-tab-overflow-item',
      'data-tab-id': tab.id,
      ...destination,
      // Set, it replaces DtListItem's own aria-current, a router link's exact match: the group decides the current page,
      // unless the tab is given its own aria-current, as in the row.
      ...(this.current !== undefined && {
        'aria-current': attr(tab, 'aria-current', 'ariaCurrent') ?? (this.current ? 'page' : undefined),
      }),
      onClick: event => this.$emit('select', event),
    }, slots);
  },
};
