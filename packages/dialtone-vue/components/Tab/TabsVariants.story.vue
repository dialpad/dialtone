<template>
  <dt-stack gap="100">
    <div
      v-for="(variant, i) in variantsTabs"
      :key="i"
    >
      <p class="d-fw-bold d-mbe-100">
        {{ variant.description }}
      </p>
      <dt-tab-group
        v-bind="variant.propsToBind"
        class="d-mbe-100"
      >
        <template #tabs>
          <dt-tab
            :id="`${i}1`"
            :panel-id="`${i}2`"
            selected
          >
            First
          </dt-tab>
          <dt-tab
            :id="`${i}3`"
            :panel-id="`${i}4`"
          >
            Second
          </dt-tab>
          <dt-tab
            :id="`${i}5`"
            :panel-id="`${i}6`"
            aria-label="Third Label"
          >
            Third
          </dt-tab>
        </template>

        <dt-tabs-story-panels
          :tabs="panels"
          :prefix="`${i}`"
        />
      </dt-tab-group>
    </div>
  </dt-stack>
</template>

<script>
import DtTabGroup from './TabGroup.vue';
import DtTab from './Tab.vue';
import { DtStack } from '@/components/Stack';
import DtTabsStoryPanels from './TabsStoryPanels.story.vue';

export default {
  name: 'DtTabsVariants',
  components: { DtTabGroup, DtTab, DtStack, DtTabsStoryPanels },
  data () {
    return {
      panels: [
        { id: '1', panelId: '2', label: 'First' },
        { id: '3', panelId: '4', label: 'Second' },
        { id: '5', panelId: '6', label: 'Third' },
      ],

      variantsTabs: [
        {
          description: 'Default tabs',
          propsToBind: {},
        },
        {
          description: 'Small size tabs',
          propsToBind: {
            size: 'sm',
          },
        },
        {
          description: 'Borderless tabs',
          propsToBind: {
            borderless: true,
          },
        },
        {
          description: 'Disabled tabs',
          propsToBind: {
            disabled: true,
          },
        },
        {
          description: 'Spread grow tabs',
          propsToBind: {
            spread: 'grow',
          },
        },
        {
          description: 'Spread equal tabs',
          propsToBind: {
            spread: 'equal',
          },
        },
      ],
    };
  },
};
</script>
