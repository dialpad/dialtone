<template>
  <!-- The hidden count as text, with the hidden tabs' unread total as a badge of the tabs' own type. The badge and the
       chevron share #trailing, where a tab keeps its own count badge, so More keeps a tab's height and padding. -->
  <dt-tab-overflow
    v-if="recipe === 'combined'"
    :label="combinedName"
  >
    More <dt-text
      as="span"
      tone="tertiary"
      aria-hidden="true"
    >
      {{ count > 9 ? '9+' : count }}
    </dt-text>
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

  <!-- Icon only: the label names it, with the count, and the tooltip shows that name to sighted readers. -->
  <dt-tab-overflow
    v-else-if="recipe === 'kebab'"
    v-dt-tooltip="kebabName"
    :label="kebabName"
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
import { DtText } from '../Text';

// The overflow stories' More trigger recipes, for DtTabGroup's #overflow slot.
export default {
  name: 'DtTabsOverflowTrigger',
  components: { DtTabOverflow, DtBadge, DtIcon, DtText },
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
    vertical: { type: Boolean, default: false },
    rtl: { type: Boolean, default: false },
  },

  computed: {
    // The hidden tabs' unread total, from the story's own data.
    unread () {
      const ids = new Set(this.hiddenTabs.map(tab => tab.id.slice(this.prefix.length)));
      return this.tabs.filter(tab => ids.has(tab.id)).reduce((sum, tab) => sum + Number(tab.count || 0), 0);
    },

    // With no unread, the trigger's own name ("More, 6 hidden tabs") says it all.
    combinedName () {
      return this.unread ? `More, ${this.count} hidden tabs, ${this.unread} unread` : undefined;
    },

    kebabName () {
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
