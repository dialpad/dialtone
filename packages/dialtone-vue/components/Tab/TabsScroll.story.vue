<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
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

    <!-- In a flex row beside a button, as in a page header: the row shrinks and scrolls. -->
    <dt-stack
      direction="row"
      gap="300"
      class="d-ai-flex-start d-wmx-800"
      data-qa="tabs-scroll-flex-row"
    >
      <dt-tab-group
        overflow="scroll"
        label="Report views"
        :size="$attrs.size"
        :selected="flexSelected"
        @change="event => { flexSelected = event.selected; $attrs.onChange?.(event); }"
      >
        <template #tabs>
          <dt-tab
            v-for="tab in tabs"
            :id="`f-${tab.id}`"
            :key="tab.id"
            :panel-id="`f-${tab.panelId}`"
          >
            {{ tab.label }}
          </dt-tab>
        </template>
        <dt-tab-panel
          v-for="tab in tabs"
          :id="`f-${tab.panelId}`"
          :key="tab.id"
          :tab-id="`f-${tab.id}`"
        >
          <p class="d-pbs-100">
            {{ tab.label }}
          </p>
        </dt-tab-panel>
      </dt-tab-group>
      <dt-button importance="outlined">
        Share
      </dt-button>
    </dt-stack>

    <!-- A column beside a panel of long text: the column keeps its width. -->
    <div
      class="d-d-flex d-h-500 d-wmx-800"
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
            {{ tab.label }}: {{ longText }}
          </p>
        </dt-tab-panel>
      </dt-tab-group>
    </div>
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab, DtTabPanel } from './';
import { DtStack } from '../Stack';
import { DtButton } from '../Button';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 10 });
const farDown = selectedPanelId(tabs, 'far down');

export default {
  name: 'DtTabsScroll',
  components: { DtTabGroup, DtTab, DtTabPanel, DtStack, DtButton },
  data () {
    return {
      tabs,
      horizontalSelected: `h-${farDown}`,
      flexSelected: `f-${farDown}`,
      verticalSelected: `v-${farDown}`,
      longText: 'Every setting in this section applies to the whole workspace. Changes take effect for every member ' +
        'the next time they open the app, and the activity log records who made each change and when.',
    };
  },
};
</script>
