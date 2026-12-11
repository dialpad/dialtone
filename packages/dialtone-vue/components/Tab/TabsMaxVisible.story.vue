<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <!-- A row with room for more: the cap decides, and the selected tab, far down, takes the last place. -->
    <dt-tab-group
      label="Workspace views"
      data-qa="tabs-max-visible-row"
      :max-visible="$attrs.maxVisible"
      :size="$attrs.size"
      :selected="selected.row"
      @change="event => { selected.row = event.selected; $attrs.onChange?.(event); }"
    >
      <template #tabs>
        <dt-tab
          v-for="tab in tabs"
          :id="`r-${tab.id}`"
          :key="tab.id"
          :panel-id="`r-${tab.panelId}`"
        >
          {{ tab.label }}
        </dt-tab>
      </template>
      <dt-tabs-story-panels
        :tabs="tabs"
        prefix="r-"
      />
    </dt-tab-group>

    <!-- A column with no set height: only the cap decides where More goes. -->
    <dt-tab-group
      orientation="vertical"
      label="Settings sections"
      data-qa="tabs-max-visible-column"
      :max-visible="$attrs.maxVisible"
      :size="$attrs.size"
      :selected="selected.column"
      @change="event => { selected.column = event.selected; $attrs.onChange?.(event); }"
    >
      <template #tabs>
        <dt-tab
          v-for="tab in tabs"
          :id="`c-${tab.id}`"
          :key="tab.id"
          :panel-id="`c-${tab.panelId}`"
        >
          {{ tab.label }}
        </dt-tab>
      </template>
      <dt-tabs-story-panels
        :tabs="tabs"
        prefix="c-"
      />
    </dt-tab-group>
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab } from './';
import { DtStack } from '../Stack';
import DtTabsStoryPanels from './TabsStoryPanels.story.vue';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 12 });

export default {
  name: 'DtTabsMaxVisible',
  components: { DtTabGroup, DtTab, DtStack, DtTabsStoryPanels },
  data () {
    const far = selectedPanelId(tabs, 'far down');
    return { tabs, selected: { row: `r-${far}`, column: `c-${far}` } };
  },
};
</script>
