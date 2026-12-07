<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <div
      v-for="example in examples"
      :key="example.name"
      :class="example.containerClass"
      :data-qa="`tabs-menu-${example.name}`"
    >
      <p class="d-fc-tertiary d-fs-100 d-pbe-100">
        {{ example.description }}
      </p>
      <dt-tab-group
        overflow="menu"
        :label="example.label"
        :size="$attrs.size"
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
            {{ tab.label }}
            <template
              v-if="example.counts && tab.count"
              #trailing
            >
              <dt-badge
                kind="count"
                :text="tab.count"
              />
            </template>
          </dt-tab>
        </template>
        <template
          v-if="example.trigger === 'count'"
          #overflow="{ count }"
        >
          <dt-tab-overflow>
            More <span
              class="d-fc-tertiary"
              aria-hidden="true"
            >{{ count > 9 ? '9+' : count }}</span>
            <template #endIcon="{ iconSize }">
              <dt-icon
                name="chevron-down"
                :size="iconSize"
              />
            </template>
          </dt-tab-overflow>
        </template>
        <template
          v-else-if="example.trigger === 'kebab'"
          #overflow="{ count }"
        >
          <dt-tab-overflow :label="`More tabs, ${count} hidden`">
            <template #startIcon="{ iconSize }">
              <dt-icon
                name="more-horizontal"
                :size="iconSize"
              />
            </template>
          </dt-tab-overflow>
        </template>
        <template
          v-else-if="example.trigger === 'unread'"
          #overflow="{ count, hiddenTabs }"
        >
          <dt-tab-overflow :label="unreadName(count, hiddenTabs)">
            More
            <template
              v-if="unread(hiddenTabs)"
              #trailing
            >
              <dt-badge
                kind="count"
                type="bulletin"
                aria-hidden="true"
                :text="String(unread(hiddenTabs))"
              />
            </template>
            <template #endIcon="{ iconSize }">
              <dt-icon
                name="chevron-down"
                :size="iconSize"
              />
            </template>
          </dt-tab-overflow>
        </template>
        <dt-tab-panel
          v-for="tab in tabs"
          :id="`${example.name}-${tab.panelId}`"
          :key="tab.id"
          :tab-id="`${example.name}-${tab.id}`"
        >
          <p class="d-pbs-100">
            {{ tab.label }}
          </p>
        </dt-tab-panel>
      </dt-tab-group>
    </div>
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab, DtTabPanel, DtTabOverflow } from './';
import { DtStack } from '../Stack';
import { DtIcon } from '../Icon';
import { DtBadge } from '../Badge';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 10, linkTabs: true, counts: true });
const farDown = selectedPanelId(tabs, 'far down');

// Each example's container sets the row's width: More shows only when the tabs don't fit.
const EXAMPLES = [
  { name: 'default', label: 'Workspace views', description: 'The default More, with the selected tab pinned last.', containerClass: 'd-wmx-600' },
  { name: 'count', label: 'Report views', description: 'The hidden count as text.', containerClass: 'd-wmx-600', trigger: 'count' },
  { name: 'kebab', label: 'Call views', description: 'An icon-only trigger, named with the count.', containerClass: 'd-wmx-500', trigger: 'kebab' },
  { name: 'unread', label: 'Inbox views', description: 'The hidden tabs\' unread total on More.', containerClass: 'd-wmx-600', trigger: 'unread', counts: true },
  { name: 'links', label: 'Site sections', description: 'Link tabs: their rows are links.', containerClass: 'd-wmx-600', links: true },
  { name: 'collapsed', label: 'Settings sections', description: 'Too narrow for any tab beside More.', containerClass: 'd-wmx-100' },
];

export default {
  name: 'DtTabsMenu',
  components: { DtTabGroup, DtTab, DtTabPanel, DtTabOverflow, DtStack, DtIcon, DtBadge },
  data () {
    return {
      tabs,
      examples: EXAMPLES,
      selected: Object.fromEntries(EXAMPLES.map(example => [example.name, `${example.name}-${farDown}`])),
    };
  },

  methods: {
    // The unread total of the hidden tabs, from the story's own data.
    unread (hiddenTabs) {
      const ids = new Set(hiddenTabs.map(tab => tab.id.split('-').slice(1).join('-')));
      return this.tabs.filter(tab => ids.has(tab.id)).reduce((sum, tab) => sum + Number(tab.count || 0), 0);
    },

    unreadName (count, hiddenTabs) {
      const unread = this.unread(hiddenTabs);
      return unread ? `More, ${count} hidden tabs, ${unread} unread` : undefined;
    },
  },
};
</script>
