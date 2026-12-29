<template>
  <dt-stack gap="400">
    <dt-stack gap="100">
      <dt-input
        v-model="value"
        type="number"
        :step-buttons="$attrs.stepButtons"
        :size="$attrs.size"
        :label="$attrs.label"
        :show-label="$attrs.showLabel"
        :disabled="$attrs.disabled"
        :readonly="$attrs.readonly"
        :min="$attrs.min"
        :max="$attrs.max"
        :step="$attrs.step"
        @change="changes++"
      />
      <dt-text
        variant="body-sm"
        tone="tertiary"
      >
        v-model: "{{ value }}", change fired {{ changes }} times
      </dt-text>
    </dt-stack>

    <dt-input
      v-for="size in sizes"
      :key="size"
      model-value="3"
      type="number"
      :step-buttons="$attrs.stepButtons"
      :size="size"
      :label="`Size ${size}`"
    />

    <dt-input
      model-value="3"
      type="number"
      :step-buttons="$attrs.stepButtons"
      label="With icons of your own"
    >
      <template #startIcon="{ iconSize }">
        <dt-icon
          name="user"
          :size="iconSize"
        />
      </template>
      <template #endIcon="{ iconSize }">
        <dt-icon
          name="lock"
          :size="iconSize"
        />
      </template>
    </dt-input>
  </dt-stack>
</template>

<script>
import DtInput from './Input.vue';
import { DtIcon } from '@/components/Icon';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';

export default {
  name: 'InputStepButtonsStory',

  components: { DtInput, DtIcon, DtStack, DtText },

  inheritAttrs: false,

  data () {
    return {
      value: '3',
      changes: 0,
      sizes: [100, 200, 300, 400, 500],
    };
  },
};
</script>
