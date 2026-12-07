<template>
  <dt-stack gap="500">
    <div
      class="d-w100p d-wmx-800"
      data-qa="tabs-scroll-horizontal"
    >
      <dt-tab-group
        overflow="scroll"
        label="Workspace views"
        :size="$attrs.size"
        :spread="$attrs.spread"
        :selected="horizontalSelected"
        @change="event => { horizontalSelected = event.selected; $attrs.onChange?.(event); }"
      >
        <template #tabs>
          <dt-tab
            v-for="tab in tabs"
            :id="`h-${tab.id}`"
            :key="tab.id"
            :panel-id="`h-${tab.panelId}`"
          >
            {{ tab.label }}
          </dt-tab>
        </template>
        <dt-tab-panel
          v-for="tab in tabs"
          :id="`h-${tab.panelId}`"
          :key="tab.id"
          :tab-id="`h-${tab.id}`"
        >
          <p class="d-pbs-100">
            {{ tab.label }}
          </p>
        </dt-tab-panel>
      </dt-tab-group>
    </div>

    <div
      class="d-d-flex d-h-500"
      data-qa="tabs-scroll-vertical"
    >
      <dt-tab-group
        overflow="scroll"
        orientation="vertical"
        label="Settings sections"
        :size="$attrs.size"
        :selected="verticalSelected"
        @change="event => { verticalSelected = event.selected; $attrs.onChange?.(event); }"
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
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab, DtTabPanel } from './';
import { DtStack } from '../Stack';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 10 });

export default {
  name: 'DtTabsScroll',
  components: { DtTabGroup, DtTab, DtTabPanel, DtStack },
  data () {
    return {
      tabs,
      horizontalSelected: `h-${selectedPanelId(tabs, 'far down')}`,
      verticalSelected: `v-${selectedPanelId(tabs, 'far down')}`,
    };
  },
};
</script>
