<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <!-- Thirty tabs in a box too narrow for any of them: only More shows (collapsed), with a late tab selected. -->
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
        :style="boxStyle"
        :data-qa="`tabs-hidden-${example.name}`"
      >
        <dt-tab-group
          overflow="menu"
          aria-label="Channels"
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
// A late tab, so its row is far below the first when the menu opens.
const selectedTab = tabs[tabs.length - 3];

const EXAMPLES = [
  { name: 'body-scrollbar', description: 'Body, Dialtone scrollbar (default).', menuProps: {} },
  { name: 'body-native', description: 'Body, native scrollbar.', menuProps: { scrollbar: false } },
  { name: 'parent-scrollbar', description: 'Parent, Dialtone scrollbar.', menuProps: { appendTo: 'parent' } },
  { name: 'parent-native', description: 'Parent, native scrollbar.', menuProps: { appendTo: 'parent', scrollbar: false } },
];

export default {
  name: 'DtTabsMenuAllHidden',
  components: { DtTabGroup, DtTab, DtBox, DtStack, DtText, DtTabsStoryPanels },
  data () {
    return {
      tabs,
      examples: EXAMPLES,
      // Narrower than More and the selected tab together, so no tab shows (DtBox's sizes are fixed stops).
      boxStyle: { inlineSize: '120px' },
      selected: Object.fromEntries(EXAMPLES.map(example => [example.name, `${example.name}-${selectedTab.panelId}`])),
    };
  },
};
</script>
