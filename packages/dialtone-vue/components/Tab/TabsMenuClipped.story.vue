<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <!-- Each group sits in a box that clips its content (overflow hidden), shorter than the menu. -->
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
        inline-size="600"
        block-size="300"
        overflow="hidden"
        border-width="100"
        border-color="default"
        :data-qa="`tabs-clip-${example.name}`"
      >
        <dt-tab-group
          overflow="menu"
          :orientation="example.orientation"
          :class="{ 'd-h100p': example.orientation === 'vertical' }"
          :aria-label="example.label"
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
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 10 });
const farDown = selectedPanelId(tabs, 'far down');

// The same group in a box that clips: by default the menu renders in the body and shows whole, in a row and in a
// column; kept in More's wrapper (appendTo 'parent'), the box cuts it off. The column fills the box's height: neither
// DtBox nor DtStack sizes a child, so d-h100p is the one utility.
const EXAMPLES = [
  { name: 'body', label: 'Workspace views', description: 'Default: the menu renders in the body and shows whole.', menuProps: {} },
  { name: 'parent', label: 'Workspace views', description: 'overflow-menu-props appendTo "parent": the menu stays in More\'s wrapper, so the box clips it.', menuProps: { appendTo: 'parent' } },
  { name: 'column', label: 'Settings sections', description: 'A column, by default: the menu opens beside it, whole.', menuProps: {}, orientation: 'vertical' },
];

export default {
  name: 'DtTabsMenuClipped',
  components: { DtTabGroup, DtTab, DtBox, DtStack, DtText, DtTabsStoryPanels },
  data () {
    return {
      tabs,
      examples: EXAMPLES,
      selected: Object.fromEntries(EXAMPLES.map(example => [example.name, `${example.name}-${farDown}`])),
    };
  },
};
</script>
