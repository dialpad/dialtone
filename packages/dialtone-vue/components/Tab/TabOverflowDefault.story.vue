<template>
  <!-- DtTabOverflow renders only in a group with overflow="menu": 384px (--dt-layout-600) leaves tabs hidden. -->
  <dt-box
    inline-size="600"
    data-qa="tab-overflow-story"
  >
    <dt-tab-group
      overflow="menu"
      aria-label="Workspace views"
      :selected="selected"
      @change="event => { selected = event.selected; }"
    >
      <template #tabs>
        <dt-tab
          v-for="tab in tabs"
          :id="`overflow-${tab.id}`"
          :key="tab.id"
          :panel-id="`overflow-${tab.panelId}`"
        >
          {{ tab.label }}
        </dt-tab>
      </template>
      <template #overflow>
        <dt-tab-overflow
          :aria-label="$attrs.ariaLabel"
          :label-class="$attrs.labelClass"
          :start-icon-class="$attrs.startIconClass"
          :end-icon-class="$attrs.endIconClass"
          :block-start-icon-class="$attrs.blockStartIconClass"
          :block-end-icon-class="$attrs.blockEndIconClass"
          :leading-class="$attrs.leadingClass"
          :trailing-class="$attrs.trailingClass"
        >
          <template
            v-if="$attrs.default"
            #default
          >
            <span v-html="$attrs.default" />
          </template>
          <template
            v-for="slot in ICON_SLOTS.filter(name => $attrs[name])"
            :key="slot"
            #[slot]="{ iconSize }"
          >
            <dt-icon
              :name="$attrs[slot]"
              :size="iconSize"
            />
          </template>
          <template
            v-if="$attrs.leading"
            #leading
          >
            <span v-html="$attrs.leading" />
          </template>
          <template
            v-if="$attrs.trailing"
            #trailing
          >
            <span v-html="$attrs.trailing" />
          </template>
        </dt-tab-overflow>
      </template>
      <dt-tabs-story-panels
        :tabs="tabs"
        prefix="overflow-"
      />
    </dt-tab-group>
  </dt-box>
</template>

<script>
import { DtTabGroup, DtTab, DtTabOverflow } from './';
import { DtBox } from '../Box';
import { DtIcon } from '../Icon';
import DtTabsStoryPanels from './TabsStoryPanels.story.vue';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

const tabs = buildTabs({ count: 10 });

export default {
  name: 'DtTabOverflowDefault',
  components: { DtTabGroup, DtTab, DtTabOverflow, DtBox, DtIcon, DtTabsStoryPanels },
  // The args are read through $attrs; none of them belongs on the box.
  inheritAttrs: false,
  data () {
    return {
      tabs,
      selected: `overflow-${selectedPanelId(tabs, 'far down')}`,
      ICON_SLOTS: ['startIcon', 'endIcon', 'blockStartIcon', 'blockEndIcon'],
    };
  },
};
</script>
