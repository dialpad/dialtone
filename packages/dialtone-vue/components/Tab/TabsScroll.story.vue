<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <!-- At most 512px (--dt-layout-800), so the row scrolls. -->
    <dt-box
      max-inline-size="800"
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
        <dt-tabs-story-panels
          :tabs="tabs"
          prefix="h-"
        />
      </dt-tab-group>
    </dt-box>

    <!-- In a flex row beside a button, as in a page header: the row shrinks and scrolls. -->
    <dt-box
      max-inline-size="800"
      data-qa="tabs-scroll-flex-row"
    >
      <dt-stack
        direction="row"
        gap="300"
        align="start"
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
          <dt-tabs-story-panels
            :tabs="tabs"
            prefix="f-"
          />
        </dt-tab-group>
        <dt-button importance="outlined">
          Share
        </dt-button>
      </dt-stack>
    </dt-box>

    <!-- A column beside a full-width panel, 320px high (--dt-layout-500): the column keeps its width. -->
    <dt-box
      block-size="500"
      max-inline-size="800"
      data-qa="tabs-scroll-vertical"
    >
      <!-- The group fills the box's height: neither DtBox nor DtStack sizes a child, so this is the one utility. -->
      <dt-tab-group
        class="d-h100p"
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
        <dt-tabs-story-panels
          :tabs="tabs"
          prefix="v-"
        />
      </dt-tab-group>
    </dt-box>
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab } from './';
import { DtBox } from '../Box';
import DtTabsStoryPanels from './TabsStoryPanels.story.vue';
import { DtStack } from '../Stack';
import { DtButton } from '../Button';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 10 });
const farDown = selectedPanelId(tabs, 'far down');

export default {
  name: 'DtTabsScroll',
  components: { DtTabGroup, DtTab, DtBox, DtStack, DtButton, DtTabsStoryPanels },
  data () {
    return {
      tabs,
      horizontalSelected: `h-${farDown}`,
      flexSelected: `f-${farDown}`,
      verticalSelected: `v-${farDown}`,
    };
  },
};
</script>
