<template>
  <dt-stack gap="400">
    <dt-stack direction="row" gap="300">
      <dt-button importance="outlined" @click="emit('sync')">Sync with Google Calendar</dt-button>
      <dt-button importance="outlined" @click="emit('export')">Export CSV</dt-button>
      <dt-button importance="outlined" @click="emit('import')">Import Holidays</dt-button>
    </dt-stack>
    <dt-stack as="ul" gap="200">
      <dt-stack
        v-for="holiday in holidays"
        :key="holiday.id"
        as="li"
        direction="row"
        gap="300"
        align="center"
      >
        <dt-stack gap="100">
          <dt-text as="p" variant="body-md">{{ holiday.name }}</dt-text>
          <dt-text as="p" variant="body-sm" tone="secondary">{{ holiday.date }}</dt-text>
        </dt-stack>
        <dt-button importance="clear" kind="critical" @click="deleteHoliday(holiday)">Delete</dt-button>
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { DtButton, DtStack, DtText } from '@dialpad/dialtone-vue';

const props = defineProps({
  holidays: { type: Array, default: () => [] },
});

const emit = defineEmits(['sync', 'export', 'import', 'update:holidays']);

function deleteHoliday (holiday) {
  emit('update:holidays', props.holidays.filter((h) => h.id !== holiday.id));
}
</script>
