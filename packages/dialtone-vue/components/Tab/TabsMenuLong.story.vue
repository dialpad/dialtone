<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <!--
      Space before the groups too, so the page can scroll with More mid-viewport: the play checks that opening More
      doesn't move it.
    -->
    <dt-box
      v-if="allHidden"
      aria-hidden="true"
      :style="allHiddenSpacerStyle"
    />
    <!--
      Thirty tabs in a narrow group: the More menu holds more rows than fit its max height, so it scrolls. With
      `allHidden` the box is too narrow for any tab, so only More shows, with a late tab selected.
    -->
    <dt-stack
      v-for="example in examples"
      :key="example.name"
      gap="100"
    >
      <dt-text
        as="p"
        variant="body-sm"
        tone="tertiary"
      >
        {{ example.description }}
      </dt-text>
      <dt-box
        :inline-size="allHidden || example.orientation ? undefined : '400'"
        :block-size="example.orientation ? '500' : undefined"
        :style="allHidden ? allHiddenBoxStyle : undefined"
        :data-qa="`${allHidden ? 'tabs-hidden' : 'tabs-long'}-${example.name}`"
      >
        <dt-tab-group
          overflow="menu"
          aria-label="Channels"
          :orientation="example.orientation"
          :class="{ 'd-h100p': example.orientation === 'vertical' }"
          :size="$attrs.size"
          :selected="selected[example.name]"
          :overflow-menu-props="example.menuProps"
          @change="event => { selected[example.name] = event.selected; $attrs.onChange?.(event); }"
        >
          <template #tabs>
            <dt-tab
              v-for="tab in tabs"
              :id="`${example.name}-${tab.id}`"
              :key="tab.id"
              :panel-id="`${example.name}-${tab.panelId}`"
            >
              {{ tab.label }}
            </dt-tab>
          </template>
          <dt-tabs-story-panels
            :tabs="tabs"
            :prefix="`${example.name}-`"
          />
        </dt-tab-group>
      </dt-box>
    </dt-stack>
    <!-- Space after the groups, so the page scrolls. -->
    <dt-box
      v-if="allHidden"
      aria-hidden="true"
      :style="allHiddenSpacerStyle"
    />
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab } from './';
import { DtBox } from '../Box';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import DtTabsStoryPanels from './TabsStoryPanels.story.vue';
import { buildTabs } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 30 });

const EXAMPLES = [
  { name: 'scrollbar', description: 'Default: the menu shows the Dialtone scrollbar.', menuProps: {} },
  { name: 'native', description: 'overflow-menu-props scrollbar false: the menu keeps the native scrollbar.', menuProps: { scrollbar: false } },
  { name: 'parent', description: 'overflow-menu-props appendTo "parent": the menu stays in More\'s wrapper, with the Dialtone scrollbar.', menuProps: { appendTo: 'parent' } },
  { name: 'column', description: 'A column: More at the bottom, the menu beside it, with the Dialtone scrollbar.', menuProps: {}, orientation: 'vertical' },
];

// Every tab in More: the same placements and scrollbars, with a late tab selected so its row is far below the first.
const ALL_HIDDEN_EXAMPLES = [
  { name: 'body-scrollbar', description: 'Body, Dialtone scrollbar (default).', menuProps: {} },
  { name: 'body-native', description: 'Body, native scrollbar.', menuProps: { scrollbar: false } },
  { name: 'parent-scrollbar', description: 'Parent, Dialtone scrollbar.', menuProps: { appendTo: 'parent' } },
  { name: 'parent-native', description: 'Parent, native scrollbar.', menuProps: { appendTo: 'parent', scrollbar: false } },
];
const lateTab = tabs[tabs.length - 3];

export default {
  name: 'DtTabsMenuLong',
  components: { DtTabGroup, DtTab, DtBox, DtStack, DtText, DtTabsStoryPanels },
  data () {
    return {
      tabs,
      // Narrower than More and the selected tab together, so no tab shows (DtBox's sizes are fixed stops).
      allHiddenBoxStyle: { inlineSize: '120px' },
      allHiddenSpacerStyle: { blockSize: '1500px' },
      selected: Object.fromEntries([
        ...EXAMPLES.map(example => [example.name, `${example.name}-${tabs[0].panelId}`]),
        ...ALL_HIDDEN_EXAMPLES.map(example => [example.name, `${example.name}-${lateTab.panelId}`]),
      ]),
    };
  },

  computed: {
    allHidden () {
      return Boolean(this.$attrs.allHidden);
    },

    examples () {
      return this.allHidden ? ALL_HIDDEN_EXAMPLES : EXAMPLES;
    },
  },
};
</script>
