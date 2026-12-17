<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <dt-stack
      v-for="example in examples"
      :key="example.name"
      gap="100"
      :data-qa="`segmented-max-visible-${example.name}`"
    >
      <dt-text
        as="p"
        variant="body-sm"
        tone="tertiary"
      >
        {{ example.description }}
      </dt-text>
      <dt-box
        :inline-size="example.inlineSize"
        :block-size="example.blockSize"
      >
        <dt-segmented-control
          v-model="selected[example.name]"
          :max-visible="$attrs.maxVisible"
          :orientation="example.orientation"
          :size="$attrs.size"
          :spread="$attrs.spread"
          :activation-mode="$attrs.activationMode"
          :disabled="$attrs.disabled"
          aria-label="Contacts filter"
        >
          <dt-segmented-control-item
            v-for="item in items"
            :key="item.value"
            :value="item.value"
          >
            {{ item.label }}
          </dt-segmented-control-item>
        </dt-segmented-control>
      </dt-box>
    </dt-stack>
  </dt-stack>
</template>

<script>
import DtSegmentedControl from './SegmentedControl.vue';
import DtSegmentedControlItem from './SegmentedControlItem.vue';
import { DtStack } from '@/components/Stack';
import { DtBox } from '@/components/Box';
import { DtText } from '@/components/Text';

export default {
  name: 'DtSegmentedControlMaxVisible',
  components: { DtSegmentedControl, DtSegmentedControlItem, DtStack, DtBox, DtText },

  data () {
    return {
      items: [
        { value: 'all', label: 'All' },
        { value: 'favorites', label: 'Favorites' },
        { value: 'recent', label: 'Recent' },
        { value: 'groups', label: 'Groups' },
        { value: 'shared', label: 'Shared with me' },
        { value: 'archived', label: 'Archived' },
        { value: 'blocked', label: 'Blocked' },
        { value: 'spam', label: 'Spam' },
      ],

      examples: [
        {
          name: 'row',
          orientation: 'horizontal',
          description: 'A row as wide as the page: the cap decides, or the width when it\'s narrower. The selected item, ' +
            'far down, takes the last place.',
        },
        {
          name: 'column',
          orientation: 'vertical',
          inlineSize: '300',
          description: 'A column with no set height: the cap decides.',
        },
        {
          name: 'column-short',
          orientation: 'vertical',
          inlineSize: '300',
          blockSize: '250',
          description: 'A column with a set height too short for the cap: the smaller of the cap and what fits.',
        },
      ],

      selected: { row: 'blocked', column: 'blocked', 'column-short': 'all' },
    };
  },
};
</script>
