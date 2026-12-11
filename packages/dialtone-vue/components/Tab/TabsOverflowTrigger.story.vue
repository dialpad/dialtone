<template>
  <!-- The hidden tabs' unread total as a badge of the tabs' own type; the hidden count is in the name only. The badge
       and the chevron share #trailing, where a tab keeps its own count badge, so More keeps a tab's height and padding,
       with the same 8px after the chevron as after a tab's badge. -->
  <dt-tab-overflow
    v-if="recipe === 'combined'"
    :aria-label="combinedName"
    trailing-class="d-pie-100"
  >
    More
    <template #trailing="{ iconSize }">
      <dt-badge
        v-if="unread"
        kind="count"
        aria-hidden="true"
        :text="String(unread)"
      />
      <dt-icon
        :name="chevron"
        :size="iconSize"
      />
    </template>
  </dt-tab-overflow>

  <!-- Icon only: the label names it, with the count, and the tooltip shows that name to sighted readers. The tooltip
    opens above More, or below when there's no room: never to a side, over the tabs. -->
  <dt-tab-overflow
    v-else-if="recipe === 'kebab'"
    v-dt-tooltip="{ message: kebabName, placement: 'top', fallbackPlacements: ['bottom'] }"
    :aria-label="kebabName"
  >
    <template #startIcon="{ iconSize }">
      <dt-icon
        name="more-vertical"
        :size="iconSize"
      />
    </template>
  </dt-tab-overflow>
</template>

<script>
import { DtTabOverflow } from './';
import { DtBadge } from '../Badge';
import { DtIcon } from '../Icon';

// The overflow stories' More trigger recipes, for DtTabGroup's #overflow slot.
export default {
  name: 'DtTabsOverflowTrigger',
  components: { DtTabOverflow, DtBadge, DtIcon },
  props: {
    // 'combined' or 'kebab'.
    recipe: { type: String, required: true },
    // #overflow's count and hiddenTabs.
    count: { type: Number, required: true },
    hiddenTabs: { type: Array, default: () => [] },
    // The story's own tab data, where the unread counts live: `{ id, count }` for each.
    tabs: { type: Array, default: () => [] },
    // The story prefixes its tab ids: strips it to find the tab's data.
    prefix: { type: String, default: '' },
    // The group's selected panel id and label: when More shows alone, its name starts with the selected tab.
    selected: { type: String, default: '' },
    groupLabel: { type: String, default: '' },
    vertical: { type: Boolean, default: false },
    rtl: { type: Boolean, default: false },
  },

  computed: {
    // The hidden tabs' unread total, from the story's own data.
    unread () {
      const ids = new Set(this.hiddenTabs.map(tab => tab.id.slice(this.prefix.length)));
      return this.tabs.filter(tab => ids.has(tab.id)).reduce((sum, tab) => sum + Number(tab.count || 0), 0);
    },

    // When More shows alone, the hidden tabs include the selected one: its label, from the story's own data.
    selectedLabel () {
      const hidden = this.hiddenTabs.find(tab => tab.panelId === this.selected);
      if (!hidden) return '';
      return this.tabs.find(tab => tab.id === hidden.id.slice(this.prefix.length))?.label ?? '';
    },

    // With no unread, the trigger's own name ("More, 6 hidden tabs", or the selected tab's when More shows alone)
    // says it all. Otherwise it follows that name, with the unread total.
    combinedName () {
      if (!this.unread) return undefined;
      if (this.selectedLabel) return `${this.selectedLabel}, ${this.groupLabel}, ${this.count} tabs, ${this.unread} unread`;
      return `More, ${this.count} hidden tabs, ${this.unread} unread`;
    },

    kebabName () {
      if (this.selectedLabel) return `${this.selectedLabel}, ${this.groupLabel}, ${this.count} tabs`;
      return `More tabs, ${this.count} hidden`;
    },

    // Down in a row; toward the inline end in a column, where the menu opens.
    chevron () {
      if (!this.vertical) return 'chevron-down';
      return this.rtl ? 'chevron-left' : 'chevron-right';
    },
  },
};
</script>
