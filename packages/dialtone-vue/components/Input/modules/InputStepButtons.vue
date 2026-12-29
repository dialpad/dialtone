<!-- One group of DtInput's minus and plus buttons. Internal. -->
<template>
  <span
    class="d-input__step"
    role="presentation"
    :data-qa="`dt-input-step-${edge}`"
    @pointerdown="controller.pointerDown($event, disabled)"
    @mousedown.prevent
    @click.prevent
    @contextmenu.prevent="controller.end()"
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

<script>
import { markRaw } from 'vue';
import { DtButton } from '@/components/Button';
import { DtIconMinus, DtIconPlus } from '@dialpad/dialtone-icons/vue';
import { DialtoneLocalization } from '@/localization';

const BUTTONS = {
  [-1]: { icon: markRaw(DtIconMinus), key: 'DIALTONE_INPUT_STEP_DECREASE', limit: 'atMin', suffix: 'decrease' },
  1: { icon: markRaw(DtIconPlus), key: 'DIALTONE_INPUT_STEP_INCREASE', limit: 'atMax', suffix: 'increase' },
};

export default {
  name: 'DtInputStepButtons',

  components: { DtButton },

  props: {
    edge: { type: String, required: true },
    // -1 for minus, 1 for plus, in the order shown
    directions: { type: Array, required: true },
    controller: { type: Object, required: true },
    state: { type: Object, required: true },
    disabled: { type: Boolean, default: false },
    size: { type: [String, Number], required: true },
    iconSize: { type: String, required: true },
    // The field's name as text, or the ids of the elements that name it
    fieldName: { type: String, default: '' },
    fieldLabelledby: { type: String, default: '' },
    idPrefix: { type: String, required: true },
  },

  emits: ['focusout'],

  data () {
    return { i18n: new DialtoneLocalization() };
  },

  computed: {
    buttons () {
      return this.directions.map((direction) => {
        const { icon, key, limit, suffix } = BUTTONS[direction];
        const id = this.fieldLabelledby ? `${this.idPrefix}-${suffix}` : undefined;
        const label = this.fieldName && !this.fieldLabelledby
          ? this.i18n.$t(`${key}_FIELD`, { label: this.fieldName })
          : this.i18n.$t(key);
        return {
          direction,
          icon,
          id,
          label,
          labelledby: id ? `${id} ${this.fieldLabelledby}` : undefined,
          disabled: this.state.readOnly || this.state[limit],
        };
      });
    },
  },
};
</script>
