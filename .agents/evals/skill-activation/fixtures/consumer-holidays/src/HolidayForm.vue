<template>
  <dt-stack as="form" gap="400" @submit.prevent="save">
    <dt-input v-model="name" label="Holiday name" />
    <dt-input v-model="date" label="Date" type="date" />
    <dt-stack direction="row" gap="300">
      <dt-button type="submit">Save</dt-button>
      <dt-button importance="clear" @click="emit('cancel')">Cancel</dt-button>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { ref } from 'vue';
import { DtButton, DtInput, DtStack } from '@dialpad/dialtone-vue';

const emit = defineEmits(['save', 'cancel']);

const name = ref('');
const date = ref('');

function save () {
  emit('save', { name: name.value, date: date.value });
}
</script>
