<template>
  <div class="profile-card">
    <dt-text as="h3" variant="headline-sm">{{ name }}</dt-text>
    <dt-text as="p" variant="body-sm" tone="secondary">{{ role }}</dt-text>
    <dt-button importance="outlined">Message</dt-button>
  </div>
</template>

<script setup>
import { DtButton, DtText } from '@dialpad/dialtone-vue';

defineProps({
  name: { type: String, required: true },
  role: { type: String, default: '' },
});
</script>

<style scoped>
.profile-card {
  padding: 13px 9px 17px 22px;
  border: var(--dt-size-border-100) solid var(--dt-color-border-default);
  border-radius: var(--dt-size-radius-300);
  background: var(--dt-color-surface-primary);
}
</style>
