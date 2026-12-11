<template>
  <dt-stack
    gap="500"
    :dir="$attrs.rtl ? 'rtl' : undefined"
  >
    <dt-stack
      v-for="example in rows"
      :key="example.name"
      gap="100"
      :data-qa="`segmented-overflow-${example.name}`"
    >
      <dt-text
        as="p"
        variant="body-sm"
        tone="tertiary"
      >
        {{ example.description }}
      </dt-text>
      <dt-box :inline-size="example.inlineSize">
        <dt-segmented-control
          v-model="selected[example.name]"
          overflow="menu"
          :size="$attrs.size"
          :spread="$attrs.spread"
          :activation-mode="$attrs.activationMode"
          :disabled="$attrs.disabled"
          :overflow-tooltip="$attrs.overflowTooltip || undefined"
          aria-label="Contacts filter"
        >
          <dt-segmented-control-item
            v-for="item in items"
            :key="item.value"
            :value="item.value"
            :aria-label="example.iconOnly ? item.label : undefined"
          >
            <template
              v-if="example.iconOnly"
              #startIcon="{ iconSize }"
            >
              <dt-icon
                :name="item.icon"
                :size="iconSize"
              />
            </template>
            <template v-if="!example.iconOnly">
              {{ item.label }}
            </template>
          </dt-segmented-control-item>
        </dt-segmented-control>
      </dt-box>
    </dt-stack>

    <dt-stack
      gap="100"
      data-qa="segmented-overflow-column"
    >
      <dt-text
        as="p"
        variant="body-sm"
        tone="tertiary"
      >
        A column 160px tall: the items that fit, then More.
      </dt-text>
      <dt-box
        block-size="250"
        inline-size="300"
      >
        <dt-segmented-control
          v-model="selected.column"
          overflow="menu"
          orientation="vertical"
          :size="$attrs.size"
          :activation-mode="$attrs.activationMode"
          :disabled="$attrs.disabled"
          aria-label="Contacts filter"
        >
          <dt-segmented-control-item
            v-for="item in columnItems"
            :key="item.value"
            :value="item.value"
          >
            {{ item.label }}
          </dt-segmented-control-item>
        </dt-segmented-control>
      </dt-box>
    </dt-stack>

    <dt-stack
      gap="100"
      data-qa="segmented-overflow-resizable"
    >
      <dt-text
        as="p"
        variant="body-sm"
        tone="tertiary"
      >
        Drag the box's corner to try other widths.
      </dt-text>
      <div class="d-p8 d-ba d-bc-subtle d-bar4 segmented-overflow-story__resizable">
        <dt-segmented-control
          v-model="selected.resizable"
          overflow="menu"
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
      </div>
    </dt-stack>
  </dt-stack>
</template>

<script>
import DtSegmentedControl from './SegmentedControl.vue';
import DtSegmentedControlItem from './SegmentedControlItem.vue';
import { DtStack } from '@/components/Stack';
import { DtBox } from '@/components/Box';
import { DtText } from '@/components/Text';
import { DtIcon } from '@/components/Icon';

export default {
  name: 'DtSegmentedControlOverflow',
  components: { DtSegmentedControl, DtSegmentedControlItem, DtStack, DtBox, DtText, DtIcon },

  data () {
    return {
      items: [
        { value: 'all', label: 'All', icon: 'users' },
        { value: 'favorites', label: 'Favorites', icon: 'star' },
        { value: 'recent', label: 'Recent', icon: 'clock' },
        { value: 'groups', label: 'Groups', icon: 'users' },
        { value: 'shared', label: 'Shared with me', icon: 'share' },
        { value: 'archived', label: 'Archived', icon: 'archive' },
      ],

      // A longer list for the column.
      columnItems: [
        { value: 'all', label: 'All' },
        { value: 'favorites', label: 'Favorites' },
        { value: 'recent', label: 'Recent' },
        { value: 'groups', label: 'Groups' },
        { value: 'shared', label: 'Shared with me' },
        { value: 'archived', label: 'Archived' },
        { value: 'blocked', label: 'Blocked' },
        { value: 'unknown', label: 'Unknown callers' },
        { value: 'spam', label: 'Spam' },
      ],

      rows: [
        { name: 'row', inlineSize: '500', description: 'A row 320px wide: the items that fit, then More.' },
        {
          name: 'icon-only',
          inlineSize: '200',
          iconOnly: true,
          description: 'Icon-only items, 128px wide: each menu row shows its icon and label.',
        },
      ],

      selected: { row: 'all', 'icon-only': 'all', column: 'all', resizable: 'shared' },
    };
  },
};
</script>

<style>
.segmented-overflow-story__resizable {
  min-inline-size: var(--dt-layout-150);
  max-inline-size: 100%;
  inline-size: var(--dt-layout-700);
  /* resize needs an overflow other than visible: without it there's no corner to drag. */
  overflow: hidden;
  resize: horizontal;
}
</style>
