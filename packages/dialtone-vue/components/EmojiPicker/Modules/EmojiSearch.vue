<template>
  <div
    class="d-emoji-picker__search d-emoji-picker__alignment"
    data-qa="dt-emoji-picker-search"
  >
    <dt-input
      id="searchInput"
      ref="searchInput"
      :placeholder="searchPlaceholderLabel"
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      @keydown.up="$emit('focus-tabset')"
      @keydown.down.prevent="$emit('focus-emoji-selector')"
      @keydown.enter="$emit('select-first-emoji')"
    >
      <template #startIcon>
        <dt-icon-search
          size="200"
        />
      </template>
      <template
        v-if="modelValue.length > 0"
        #endIcon
      >
        <dt-button
          importance="clear"
          :size="100"
          class="d-emoji-picker__search-x-button"
          circle
          kind="muted"
          @click="clearSearch"
        >
          <template #startIcon>
            <dt-icon-close
              size="200"
            />
          </template>
        </dt-button>
      </template>
    </dt-input>
  </div>
</template>

<script setup>
import { DtIconSearch, DtIconClose } from '@dialpad/dialtone-icons/vue';
import { DtInput } from '@/components/Input';
import { DtButton } from '@/components/Button';
import { onMounted, ref } from 'vue';

defineProps({
  searchPlaceholderLabel: {
    type: String,
    required: true,
  },
  modelValue: {
    type: String,
    default: '',
  },
});

const emits = defineEmits(['update:modelValue', 'focus-emoji-selector', 'focus-tabset', 'select-first-emoji']);

const searchInput = ref(null);

function clearSearch () {
  emits('update:modelValue', '');
  focusSearchInput();
}

function focusSearchInput () {
  searchInput.value.focus();
}
onMounted(() => {
  focusSearchInput();
});

defineExpose({
  focusSearchInput,
});
</script>
