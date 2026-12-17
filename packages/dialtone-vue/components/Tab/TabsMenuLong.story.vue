<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <!-- Thirty tabs in a narrow group: the More menu holds more rows than fit its max height, so it scrolls. -->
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
        :inline-size="example.orientation ? undefined : '400'"
        :block-size="example.orientation ? '500' : undefined"
        :data-qa="`tabs-long-${example.name}`"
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

export default {
  name: 'DtTabsMenuLong',
  components: { DtTabGroup, DtTab, DtBox, DtStack, DtText, DtTabsStoryPanels },
  data () {
    return {
      tabs,
      examples: EXAMPLES,
      selected: Object.fromEntries(EXAMPLES.map(example => [example.name, `${example.name}-${tabs[0].panelId}`])),
    };
  },
};
</script>
