<template>
  <!-- A fixed height (--dt-layout-500): More shows because the tabs don't fit in it. -->
  <dt-box
    block-size="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
    data-qa="tabs-menu-vertical"
  >
    <!-- The group fills the box's height: neither DtBox nor DtStack sizes a child, so this is the one utility. -->
    <dt-tab-group
      class="d-h100p"
      overflow="menu"
      orientation="vertical"
      aria-label="Settings sections"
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
      <dt-tabs-story-panels
        :tabs="tabs"
        prefix="v-"
      />
    </dt-tab-group>
  </dt-box>
</template>

<script>
import { DtTabGroup, DtTab } from './';
import { DtBox } from '../Box';
import DtTabsStoryPanels from './TabsStoryPanels.story.vue';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 12 });

export default {
  name: 'DtTabsMenuVertical',
  components: { DtTabGroup, DtTab, DtBox, DtTabsStoryPanels },
  data () {
    return { tabs, selected: `v-${selectedPanelId(tabs, 'far down')}` };
  },
};
</script>
