<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      size sets the bar's thickness. The minimum dot, the gap before 100% and the indeterminate
      segment all scale with it.
    </dt-text>

    <dt-stack
      v-for="size in sizes"
      :key="size.value"
      gap="200"
    >
      <h4>size {{ size.value }} ({{ size.px }})</h4>
      <dt-stack
        v-for="row in rows"
        :key="row.label"
        direction="row"
        gap="300"
        align="center"
      >
        <span class="d-code--sm d-wmn-100">{{ row.label }}</span>
        <dt-progress-bar
          :size="size.value"
          :progress="row.progress"
          :indeterminate="row.indeterminate"
          :aria-label="`size ${size.value}, ${row.label}`"
        />
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';

const sizes = [
  { value: 200, px: '2px' },
  { value: 300, px: '4px, default' },
  { value: 400, px: '8px' },
  { value: 450, px: '12px' },
  { value: 500, px: '16px' },
];
const rows = [
  { label: '40%', progress: 40 },
  { label: '1%', progress: 1 },
  { label: '99%', progress: 99 },
  { label: 'indeterminate', indeterminate: true },
];
</script>
