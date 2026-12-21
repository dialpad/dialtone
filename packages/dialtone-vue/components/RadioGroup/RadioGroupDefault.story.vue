<template>
  <dt-radio-group
    :id="$attrs.id"
    :name="$attrs.name"
    :legend="$attrs.legend"
    :model-value="$attrs.modelValue"
    :disabled="$attrs.disabled"
    :required="$attrs.required"
    :messages="$attrs.messages"
    :show-messages="$attrs.showMessages"
    :legend-class="$attrs.legendClass"
    :messages-class="$attrs.messagesClass"
    :legend-child-props="$attrs.legendChildProps"
    :messages-child-props="$attrs.messagesChildProps"
    @update:model-value="$attrs['onUpdate:modelValue']"
  >
    <slot>
      <dt-radio
        v-for="option in $attrs.options"
        :key="option.value"
        :value="option.value"
      >
        <span>{{ option.label }}</span>
      </dt-radio>
    </slot>
    <template
      v-if="$attrs.legendSlot"
      #legend
    >
      <span v-html="$attrs.legendSlot" />
    </template>
  </dt-radio-group>
</template>

<script>
import { DtRadio } from '../Radio';
import DtRadioGroup from './RadioGroup.vue';

export default {
  name: 'RadioGroupDefault',
  components: { DtRadio, DtRadioGroup },
};
</script>
