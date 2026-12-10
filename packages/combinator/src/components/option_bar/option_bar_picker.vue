<template>
  <dt-dropdown
    navigation-type="arrow-keys"
    placement="bottom-start"
    content-class="d-wmn-500"
    class="dtc-option-bar-picker"
  >
    <template #anchor="{ attrs }">
      <dt-button
        v-bind="attrs"
        importance="outlined"
        kind="muted"
        :size="size"
        class="d-w100p"
        label-class="d-wmn0 d-jc-start"
        leading-class="d-pis-150 d-mie-n25"
      >
        <template #leading>
          <dt-text
            kind="label"
            strength="semibold"
            class="d-fs-inherit"
          >
            {{ label }}:
          </dt-text>
        </template>
        <dt-text
          truncate
          strength="normal"
          class="d-fs-inherit"
        >
          {{ value }}
        </dt-text>
        <template #endIcon="{ iconSize }">
          <dt-icon-chevrons-up-down
            class="d-fc-muted"
            :size="iconSize"
          />
        </template>
      </dt-button>
    </template>
    <template #list="{ close }">
      <dt-list-item
        v-for="option in options"
        :key="option.value"
        role="menuitem"
        navigation-type="arrow-keys"
        @click="
          emit('select', option.value);
          close();
        "
      >
        {{ option.label }}
        <template #end>
          <dt-icon-check
            size="200"
            :class="option.value === selected ? 'd-o100' : 'd-o0'"
          />
        </template>
      </dt-list-item>
    </template>
  </dt-dropdown>
</template>

<script setup>
import { DtButton, DtDropdown, DtListItem, DtText } from '@dialpad/dialtone-vue';
import DtIconChevronsUpDown from '@dialpad/dialtone-icons/vue/chevrons-up-down';
import DtIconCheck from '@dialpad/dialtone-icons/vue/check';

defineProps({
  /**
   * Names what the picker chooses, shown before the current value.
   */
  label: {
    type: String,
    required: true,
  },
  /**
   * Text for the current choice.
   */
  value: {
    type: String,
    required: true,
  },
  /**
   * Choices as `{ value, label }`.
   */
  options: {
    type: Array,
    required: true,
  },
  /**
   * Value of the checked choice.
   */
  selected: {
    type: [String, Number],
    default: undefined,
  },
  size: {
    type: String,
    default: '300',
  },
});

const emit = defineEmits(['select']);
</script>

<script>
/**
 * A dropdown button that picks one value from a list: a preset, or the child instance a part tab edits.
 */
export default {
  name: 'DtcOptionBarPicker',
};
</script>
