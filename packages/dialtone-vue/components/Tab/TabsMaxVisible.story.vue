<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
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
      <dt-tab-group
        :orientation="example.orientation"
        :aria-label="example.label"
        :data-qa="`tabs-max-visible-${example.name}`"
        :max-visible="$attrs.maxVisible"
        :size="$attrs.size"
        :selected="selected[example.name]"
        @change="event => { selected[example.name] = event.selected; $attrs.onChange?.(event); }"
      >
        <template #tabs>
          <dt-tab
            v-for="tab in tabs"
            :id="`${example.prefix}${tab.id}`"
            :key="tab.id"
            :panel-id="`${example.prefix}${tab.panelId}`"
          >
            {{ tab.label }}
          </dt-tab>
        </template>
        <dt-tabs-story-panels
          :tabs="tabs"
          :prefix="example.prefix"
        />
      </dt-tab-group>
    </dt-stack>
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab } from './';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import DtTabsStoryPanels from './TabsStoryPanels.story.vue';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 12 });
const examples = [
  {
    name: 'row',
    orientation: 'horizontal',
    label: 'Workspace views',
    prefix: 'r-',
    description: 'Set the maximum number of horizontal tabs displayed with the maxVisible prop.',
  },
  {
    name: 'column',
    orientation: 'vertical',
    label: 'Settings sections',
    prefix: 'c-',
    description: 'Set the maximum number of vertical tabs displayed with the maxVisible prop.',
  },
];

export default {
  name: 'DtTabsMaxVisible',
  components: { DtTabGroup, DtTab, DtStack, DtText, DtTabsStoryPanels },
  data () {
    const far = selectedPanelId(tabs, 'far down');
    return {
      tabs,
      examples,
      selected: Object.fromEntries(examples.map(example => [example.name, `${example.prefix}${far}`])),
    };
  },
};
</script>
