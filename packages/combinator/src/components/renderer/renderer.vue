<template>
  <dtc-renderer-target
    :key="sliderBoundsKey"
    :component="component"
    :bindings="options.bindings.get()"
    :events="info.events"
    :disabled-members="disabledMembers"
    :preview-identity="info.metadata?.previewIdentity"
    :before-preview-remount="info.metadata?.beforePreviewRemount"
    :reset-generation="resetGeneration"
    @event="(event, value) => emit('event', event, value)"
  >
    <template
      v-for="{ name, template, snapshot } in renderedSlots"
      :key="name"
      #[name]="slotBindings"
    >
      <dtc-node
        v-bind="snapshot ?? slotProps(name)"
        :template="template"
        :library="library"
        :scope="slotBindings"
      />
    </template>
  </dtc-renderer-target>
</template>

<script setup>
import { computed, watch } from 'vue';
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

function slotProps (name) {
  return {
    generation: props.slotGeneration,
    scopeName: props.info.slots?.find(member => member.name === name)?.scopeName,
  };
}

// A mode switch replaces the target and its DtcNodes. Keep each slot's last valid render
// for that edit session only. Snapshot the generation here so the outgoing group doesn't
// rebuild its cards just before unmounting.
const histories = new Map();
watch(() => props.info.metadata?.retainSlotsOnRemount && props.options.slots, (slots, previous) => {
  if (slots !== previous) histories.clear();
  for (const [name, value] of Object.entries(slots || {})) {
    if (!value) histories.delete(name);
    else if (!histories.has(name)) histories.set(name, {});
  }
}, { immediate: true, deep: true });

const renderedSlots = computed(() => Object.entries(nonEmptySlots(props.options.slots)).map(([name, template]) => ({
  name,
  template,
  snapshot: props.info.metadata?.retainSlotsOnRemount
    ? { ...slotProps(name), history: histories.get(name) }
    : undefined,
})));

</script>

<script>
/**
 * The renderer is responsible for displaying the target component in its current state.
 */
export default {
  name: 'DtcRenderer',
};
</script>
