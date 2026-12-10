<template>
  <dtc-renderer-target
    :key="sliderBoundsKey"
    ref="target"
    :component="component"
    :bindings="options.bindings.get()"
    :events="info.events"
    :disabled-members="disabledMembers"
    :preview-identity="info.metadata?.previewIdentity"
    :before-preview-remount="info.metadata?.beforePreviewRemount"
    :reset-generation="resetGeneration"
    :inert-links="info.metadata?.inertLinks"
    @event="(event, value) => emit('event', event, value)"
  >
    <template
      v-for="(slot, name) in renderedSlots"
      :key="name"
      #[name]="slotBindings"
    >
      <dtc-node
        :generation="slotGeneration"
        :template="slot"
        :library="library"
        :scope="slotBindings"
        :scope-name="info.slots?.find(member => member.name === name)?.scopeName"
      />
    </template>
  </dtc-renderer-target>
</template>

<script setup>
import { computed, useTemplateRef } from 'vue';
import { SETTINGS_UPDATE_EVENT } from '@/src/lib/constants';
import DtcRendererTarget from '@/src/components/renderer/renderer_target.vue';
import DtcNode from '@/src/components/tools/node.vue';
import { nonEmptySlots } from '@/src/lib/utils';
import { getSliderBoundProps } from '@/src/lib/slider_control';

const props = defineProps({
  /**
   * Component to render.
   */
  component: {
    type: Object,
    required: true,
  },
  /**
   * Info data object.
   */
  info: {
    type: Object,
    required: true,
  },
  /**
   * Options data object.
   */
  options: {
    type: Object,
    required: true,
  },
  /**
   * Settings data object.
   */
  settings: {
    type: Object,
    required: true,
  },
  library: {
    type: Object,
    required: true,
  },
  /**
   * Set of member names that are currently disabled.
   */
  disabledMembers: {
    type: Set,
    default: () => new Set(),
  },
  resetGeneration: {
    type: Number,
    default: 0,
  },
  /**
   * Passed to each slot's DtcNode, which rebuilds its slot content when it changes. It changes when
   * an option-bar edit changes a prop or attribute value, and on each preset selection. Other
   * re-renders patch the slot content.
   */
  slotGeneration: {
    type: Number,
    default: 0,
  },
});

const emit = defineEmits([
  SETTINGS_UPDATE_EVENT,
  'event',
]);

// Bound changes can alter a target's internal selection without emitting a
// prop update. Recreate that preview from canonical options when bounds change.
const sliderBoundsKey = computed(() => JSON.stringify(getSliderBoundProps(props.info.props ?? [])
  .map(prop => props.options.props?.[prop])));

/**
 * Filtered slots that contain content.
 *
 * @type {ComputedRef<object>}
 */
const renderedSlots = computed(() => nonEmptySlots(props.options.slots));

const target = useTemplateRef('target');
defineExpose({ renderedVNode: () => target.value?.renderedVNode() });

</script>

<script>
/**
 * The renderer is responsible for displaying the target component in its current state.
 */
export default {
  name: 'DtcRenderer',
};
</script>
