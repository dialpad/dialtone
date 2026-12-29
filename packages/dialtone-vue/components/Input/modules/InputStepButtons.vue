<!-- One group of DtInput's minus and plus buttons. Internal. -->
<template>
  <span
    :class="['d-input__step', sizeClass]"
    role="presentation"
    :data-qa="`dt-input-step-${edge}`"
    @pointerdown.capture="controller.pointerDown($event)"
    @mousedown.capture="controller.mouseDown($event)"
    @click.prevent
    @contextmenu.prevent="controller.contextMenu()"
    @focusout="$emit('focusout', $event)"
  >
    <dt-button
      v-for="button in buttons"
      :id="button.id"
      :key="button.direction"
      class="d-input__step-button"
      type="button"
      tabindex="-1"
      importance="clear"
      kind="muted"
      :size="size"
      :disabled="disabled || button.disabled"
      :aria-label="button.label"
      :aria-labelledby="button.labelledby"
      @pointerdown="controller.start(button.direction, $event)"
      @mousedown="controller.start(button.direction, $event)"
      @click="controller.click(button.direction, $event)"
    >
      <template #startIcon>
        <component
          :is="button.icon"
          :size="iconSize"
        />
      </template>
    </dt-button>
  </span>
</template>

<script setup lang="ts">
// @ts-nocheck
import { computed, markRaw } from 'vue';
import { DtButton } from '@/components/Button';
import { DtIconMinus, DtIconPlus } from '@dialpad/dialtone-icons/vue';
import { DialtoneLocalization } from '@/localization';

const BUTTONS = {
  [-1]: { icon: markRaw(DtIconMinus), key: 'DIALTONE_INPUT_STEP_DECREASE', limit: 'atMin', suffix: 'decrease' },
  1: { icon: markRaw(DtIconPlus), key: 'DIALTONE_INPUT_STEP_INCREASE', limit: 'atMax', suffix: 'increase' },
};

defineOptions({ name: 'DtInputStepButtons' });

const props = defineProps({
  edge: { type: String, required: true },
  // -1 for minus, 1 for plus, in the order shown
  directions: { type: Array, required: true },
  controller: { type: Object, required: true },
  state: { type: Object, required: true },
  disabled: { type: Boolean, default: false },
  size: { type: [String, Number], required: true },
  sizeClass: { type: String, default: '' },
  iconSize: { type: String, required: true },
  // The field's name as text, or the ids of the elements that name it
  fieldName: { type: String, default: '' },
  fieldLabelledby: { type: String, default: '' },
  idPrefix: { type: String, required: true },
});

defineEmits(['focusout']);

const i18n = new DialtoneLocalization();

const buttons = computed(() => props.directions.map((direction) => {
  const { icon, key, limit, suffix } = BUTTONS[direction];
  const id = props.fieldLabelledby ? `${props.idPrefix}-${suffix}` : undefined;
  const name = props.fieldName || props.state.externalName;
  const label = name && !props.fieldLabelledby
    ? i18n.$t(`${key}_FIELD`, { label: name })
    : i18n.$t(key);
  return {
    direction,
    icon,
    id,
    label,
    labelledby: id ? `${id} ${props.fieldLabelledby}` : undefined,
    disabled: props.state.readOnly || props.state[limit],
  };
}));
</script>
