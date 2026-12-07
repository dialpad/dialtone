<template>
  <div
    class="d-d-flex d-h-500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
    data-qa="tabs-menu-vertical"
  >
    <dt-tab-group
      overflow="menu"
      orientation="vertical"
      label="Settings sections"
      :size="$attrs.size"
      :selected="selected"
      @change="event => { selected = event.selected; $attrs.onChange?.(event); }"
    >
      <template #tabs>
        <dt-tab
          v-for="tab in tabs"
          :id="`v-${tab.id}`"
          :key="tab.id"
          :panel-id="`v-${tab.panelId}`"
        >
          {{ tab.label }}
        </dt-tab>
      </template>
      <dt-tab-panel
        v-for="tab in tabs"
        :id="`v-${tab.panelId}`"
        :key="tab.id"
        :tab-id="`v-${tab.id}`"
      >
        <p class="d-pis-200">
          {{ tab.label }}
        </p>
      </dt-tab-panel>
    </dt-tab-group>
  </div>
</template>

<script>
import { DtTabGroup, DtTab, DtTabPanel } from './';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 12 });

export default {
  name: 'DtTabsMenuVertical',
  components: { DtTabGroup, DtTab, DtTabPanel },
  data () {
    return { tabs, selected: `v-${selectedPanelId(tabs, 'far down')}` };
  },
};
</script>
