<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <!-- Each example has a fixed width: More shows because the tabs don't fit in it. -->
    <dt-box
      v-for="example in examples"
      :key="example.name"
      :inline-size="example.inlineSize"
      :data-qa="`tabs-menu-${example.name}`"
    >
      <dt-stack gap="100">
        <dt-text
          as="p"
          variant="body-sm"
          tone="tertiary"
        >
          {{ example.description }}
        </dt-text>
        <dt-tab-group
          overflow="menu"
          :label="example.label"
          :size="$attrs.size"
          :spread="example.spread"
          :selected="selected[example.name]"
          @change="event => { selected[example.name] = event.selected; $attrs.onChange?.(event); }"
        >
          <template #tabs>
            <dt-tab
              v-for="tab in tabs"
              :id="`${example.name}-${tab.id}`"
              :key="tab.id"
              :panel-id="`${example.name}-${tab.panelId}`"
              :href="example.links ? tab.href : undefined"
            >
              <template
                v-if="example.icons"
                #startIcon="{ iconSize }"
              >
                <dt-icon
                  :name="tab.icon"
                  :size="iconSize"
                />
              </template>
              {{ tab.label }}
              <template
                v-if="example.counts && tab.count"
                #trailing
              >
                <!-- 8px between the badge and the tab's end: DtButton's trailing region has no end padding. -->
                <dt-box
                  as="span"
                  padding-inline-end="100"
                >
                  <dt-badge
                    kind="count"
                    :text="tab.count"
                  />
                </dt-box>
              </template>
            </dt-tab>
          </template>
          <template
            v-if="example.trigger"
            #overflow="{ count, hiddenTabs }"
          >
            <dt-tabs-overflow-trigger
              :recipe="example.trigger"
              :count="count"
              :hidden-tabs="hiddenTabs"
              :tabs="tabs"
              :prefix="`${example.name}-`"
            />
          </template>
          <dt-tabs-story-panels
            :tabs="tabs"
            :prefix="`${example.name}-`"
          />
        </dt-tab-group>
      </dt-stack>
    </dt-box>
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab } from './';
import { DtBox } from '../Box';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { DtIcon } from '../Icon';
import { DtBadge } from '../Badge';
import DtTabsOverflowTrigger from './TabsOverflowTrigger.story.vue';
import DtTabsStoryPanels from './TabsStoryPanels.story.vue';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 10, linkTabs: true, icons: true, counts: true });
const farDown = selectedPanelId(tabs, 'far down');

// 384px (--dt-layout-600) fits a few tabs beside More. The collapsed example's 128px (--dt-layout-200) fits More
// with the selected tab's label, and no tab beside it.
const EXAMPLES = [
  { name: 'default', label: 'Workspace views', description: 'The default More, with the selected tab pinned last.', inlineSize: '600' },
  {
    name: 'combined',
    label: 'Inbox views',
    description: 'The hidden count as text, and the hidden tabs\' unread total as a badge.',
    inlineSize: '600',
    trigger: 'combined',
    counts: true,
  },
  { name: 'kebab', label: 'Call views', description: 'An icon-only trigger, named with the count.', inlineSize: '600', trigger: 'kebab' },
  { name: 'icons', label: 'Report views', description: 'A start icon in each tab.', inlineSize: '600', icons: true },
  { name: 'links', label: 'Site sections', description: 'Link tabs: their rows are links.', inlineSize: '600', links: true, spread: 'grow' },
  // Only in the story that asks for it (Overflow Menu Collapsed Open).
  { name: 'collapsed', label: 'Settings sections', description: 'Too narrow for any tab beside More.', inlineSize: '200', alone: true },
];

export default {
  name: 'DtTabsMenu',
  components: { DtTabGroup, DtTab, DtBox, DtStack, DtText, DtIcon, DtBadge, DtTabsOverflowTrigger, DtTabsStoryPanels },
  data () {
    return {
      tabs,
      // A story can show one example (the `example` arg); otherwise every example but the ones kept for their own story.
      examples: this.$attrs.example
        ? EXAMPLES.filter(example => example.name === this.$attrs.example)
        : EXAMPLES.filter(example => !example.alone),

      selected: Object.fromEntries(EXAMPLES.map(example => [example.name, `${example.name}-${farDown}`])),
    };
  },
};
</script>
