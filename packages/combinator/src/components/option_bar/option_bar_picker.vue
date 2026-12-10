<template>
  <dt-dropdown
    navigation-type="arrow-keys"
    placement="bottom-start"
    content-width="anchor"
    max-height="var(--dt-layout-550)"
    :scrollbar="true"
    class="dtc-option-bar-picker"
  >
    <!-- The menu is as wide as the button, up to 352px tall (the layout token nearest 360px), with the Dialtone
         scrollbar. -->
    <template #anchor="{ attrs }">
      <!-- d-wmn0 lets the value truncate; Dialtone has no current min-inline-size utility for a label class. -->
      <dt-button
        v-dt-tooltip="label"
        v-bind="attrs"
        importance="outlined"
        kind="muted"
        :size="size"
        class="d-w100p"
        label-class="d-wmn0 d-jc-start"
      >
        <!-- A bookmark in place of the visible label, which stays as hidden text: "Preset, default". -->
        <template #startIcon="{ iconSize }">
          <dt-icon-bookmark
            :size="iconSize"
            class="d-fc-tertiary"
          />
        </template>
        <span class="d-vi-visible-sr">{{ label }}, </span>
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
        role="menuitemradio"
        type="custom"
        navigation-type="arrow-keys"
        :selected="option.value === selected"
        :title="option.label"
        @click="
          emit('select', option.value);
          close();
        "
      >
        <!--
          A custom row, as in the instance menu, so the name can shrink: one line ending in an ellipsis, the
          row's title showing all of it. The default row's layout can't shrink below its text; this one keeps
          its size, padding, gap and line height.
        -->
        <dt-box
          min-block-size="50"
          min-inline-size="0"
          padding-block="50"
          padding-inline="100"
          class="d-d-flex d-ai-center d-g-100"
        >
          <dt-text
            truncate
            density="300"
            class="d-fl1 d-wmn0"
          >
            {{ option.label }}
          </dt-text>
          <dt-icon-check
            size="200"
            :class="['d-fl-shrink0', option.value === selected ? 'd-o100' : 'd-o0']"
          />
        </dt-box>
      </dt-list-item>
    </template>
  </dt-dropdown>
</template>

<script setup>
import { DtBox, DtButton, DtDropdown, DtListItem, DtText } from '@dialpad/dialtone-vue';
import DtIconBookmark from '@dialpad/dialtone-icons/vue/bookmark';
import DtIconCheck from '@dialpad/dialtone-icons/vue/check';
import DtIconChevronsUpDown from '@dialpad/dialtone-icons/vue/chevrons-up-down';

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
 * A dropdown button that picks one value from a list: the preset, in the rail or (for a blueprint) the header.
 */
export default {
  name: 'DtcOptionBarPicker',
};
</script>
