<template>
  <dt-stack
    v-if="isCollapsed"
    direction="row"
    gap="50"
    align="center"
    justify="space-between"
  >
    <dt-text
      kind="label"
      :size="100"
      tone="secondary"
      class="d-c-default d-d-block"
    >
      <slot name="label" />
    </dt-text>
    <dt-stack
      align="center"
      justify="center"
      class="d-w-50 d-mie-25"
    >
      <dt-button
        v-dt-tooltip="`Add`"
        :aria-label="addAriaLabel"
        importance="clear"
        :size="100"
        kind="muted"
        :disabled="addDisabled"
        @click="emit('add')"
      >
        <template #startIcon="{ iconSize }">
          <dt-icon-plus :size="iconSize" />
        </template>
      </dt-button>
    </dt-stack>
  </dt-stack>
  <template v-else>
    <slot name="expanded-label" />
    <dt-stack
      direction="row"
      gap="50"
      :align="align"
    >
      <div :class="fieldClass">
        <slot />
      </div>
      <dt-stack
        align="center"
        justify="center"
        class="d-w-50 d-mie-25"
      >
        <dt-button
          v-dt-tooltip="`Remove`"
          :aria-label="removeAriaLabel"
          importance="clear"
          :size="100"
          kind="muted"
          :disabled="removeDisabled"
          @click="emit('clear')"
        >
          <template #startIcon="{ iconSize }">
            <dt-icon-minus :size="iconSize" />
          </template>
        </dt-button>
      </dt-stack>
    </dt-stack>
  </template>
</template>

<script setup>
import { DtButton, DtStack, DtText } from '@dialpad/dialtone-vue';
import { DtIconMinus, DtIconPlus } from '@dialpad/dialtone-icons/vue';
import { computed } from 'vue';

const props = defineProps({
  label: {
    type: String,
    default: '',
  },
  empty: {
    type: Boolean,
    required: true,
  },
  expanded: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  required: {
    type: Boolean,
    default: false,
  },
  clearable: {
    type: Boolean,
    default: true,
  },
  align: {
    type: String,
    default: 'start',
  },
  fieldClass: {
    type: String,
    default: 'd-fl1',
  },
});

const emit = defineEmits(['add', 'clear']);

const baseDisabled = computed(() => !props.clearable || props.required || props.disabled);

const addDisabled = computed(() => baseDisabled.value || !props.empty);

const removeDisabled = computed(() => baseDisabled.value || props.empty);

const labelContext = computed(() => props.label ? ` for ${props.label}` : '');

const addAriaLabel = computed(() => `Add value${labelContext.value}`);

const removeAriaLabel = computed(() => `Remove value${labelContext.value}`);

const isCollapsed = computed(() => {
  return props.empty && !props.expanded && !props.required && (props.clearable || props.disabled);
});
</script>

<script>
export default {
  name: 'DtcControlClearableShell',
};
</script>
