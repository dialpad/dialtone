<template>
  <dt-stack
    gap="400"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <dt-tab-group
      navigation
      aria-label="Workspace"
      data-qa="tabs-navigation"
      :selected="currentTabId"
      :overflow="$attrs.overflow"
      :max-visible="$attrs.maxVisible"
      :size="$attrs.size"
    >
      <template #tabs>
        <dt-tab
          v-for="tab in tabs"
          :id="tab.id"
          :key="tab.id"
          :to="`/views/${tab.id}`"
        >
          {{ tab.label }}
        </dt-tab>
      </template>
    </dt-tab-group>
    <!-- The routed page renders outside the group: a navigation group has no panels. -->
    <dt-text
      as="p"
      data-qa="tabs-navigation-page"
    >
      {{ currentLabel }} page
    </dt-text>
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab } from './';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { buildTabs } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 10 });

export default {
  name: 'DtTabsNavigation',
  components: { DtTabGroup, DtTab, DtStack, DtText },
  data () {
    return { tabs };
  },

  computed: {
    // The route decides the current tab: /views/<tab id>.
    currentTabId () {
      return this.$route.path.split('/')[2] ?? '';
    },

    currentLabel () {
      return this.tabs.find(tab => tab.id === this.currentTabId)?.label ?? 'No';
    },
  },
};
</script>
