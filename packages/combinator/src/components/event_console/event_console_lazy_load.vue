<template>
  <span>
    <span v-if="!show">
      <slot name="prefix" />
      <dt-button
        class="dtc-theme__button dtc-theme__interactive d-p-50"
        :size="200"
        importance="clear"
        @click="toggle"
      >
        <template #startIcon="{ iconSize }">
          <dt-icon-chevron-right
            :size="iconSize"
          />
        </template>
      </dt-button>
      <slot name="suffix" />
    </span>
    <span v-else>
      <dt-button
        class="dtc-theme__button dtc-theme__interactive d-p-0"
        :size="500"
        importance="clear"
        @click="toggle"
      >
        <template #startIcon="{ iconSize }">
          <dt-icon-chevron-down
            :size="iconSize"
          />
        </template>
      </dt-button>
    </span>
    <dt-lazy-show :show="show">
      <slot />
    </dt-lazy-show>
  </span>
</template>

<script setup>
import { DtButton, DtLazyShow } from '@dialpad/dialtone-vue';
import { DtIconChevronDown, DtIconChevronRight } from '@dialpad/dialtone-icons/vue';

import { ref } from 'vue';

const emit = defineEmits(['toggle']);

const show = ref(false);

function toggle () {
  show.value = !show.value;
  emit('toggle', show.value);
}
</script>

<script>
/**
 * The lazy load provides generic functionality to not render content until the expand button is pressed.
 */
export default {
  name: 'DtcEventConsoleLazyLoad',
};
</script>
