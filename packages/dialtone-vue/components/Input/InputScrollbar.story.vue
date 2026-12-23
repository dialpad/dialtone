<template>
  <dt-input
    v-model="value"
    type="textarea"
    :label="$attrs.label"
    :size="$attrs.size"
    :disabled="$attrs.disabled"
    :resizable="$attrs.resizable"
    :auto-grow="$attrs.autoGrow"
    :max-rows="$attrs.maxRows"
  />
</template>

<script>
import DtInput from './Input.vue';

export default {
  name: 'InputScrollbar',

  components: { DtInput },

  inheritAttrs: false,

  data () {
    return {
      value: Array.from({ length: 12 }, (_, index) => `Line ${index + 1}`).join('\n'),
    };
  },
};
</script>
