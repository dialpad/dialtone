<template>
  <dtc-control-iterable
    :value="value"
    :disabled="disabled"
    :generate-item="generateItem"
    @update:value="e => emit(VALUE_UPDATE_EVENT, e)"
  >
    <template #default>
      <slot />
    </template>
    <template #prefix>
      [
    </template>
    <template #item="{ item, update }">
      <div
        data-qa="dtc-control-array-item"
      >
        <dtc-control-dynamic
          :value="serializeControlValue(item)"
          :disabled="disabled"
          @update:value="e => update(deserializeControlValue(e))"
        />
      </div>
    </template>
    <template #suffix>
      ]
    </template>
  </dtc-control-iterable>
</template>

<script setup>
import { toRaw } from 'vue';
import DtcControlIterable from './control_iterable.vue';
import DtcControlDynamic from './control_dynamic.vue';
import { VALUE_UPDATE_EVENT } from '@/src/lib/constants';
import { serializeControlValue, deserializeControlValue } from '@/src/lib/control';

const props = defineProps({
  value: {
    type: Array,
    default: () => ([]),
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  /**
   * The entry Add appends, from the bank member's `newItem`. Without it, Add appends an empty entry.
   */
  newItem: {
    type: null,
    default: undefined,
  },
});

const emit = defineEmits([VALUE_UPDATE_EVENT]);

function generateItem () {
  return structuredClone(toRaw(props.newItem));
}
</script>

<script>
/**
 * Control that is used to provide functionality to manipulate arrays.
 */
export default {
  name: 'DtcControlArray',
};
</script>
