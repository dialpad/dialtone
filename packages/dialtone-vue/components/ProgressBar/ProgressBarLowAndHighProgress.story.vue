<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      Any value above 0 shows at least a round dot, as wide as the bar is thick. Any value below 100
      leaves a thickness-wide gap of track at the end, so the bar only looks finished at exactly 100.
      aria-valuenow still reports the real value.
    </dt-text>
    <dt-stack
      v-for="size in sizes"
      :key="size.label"
      gap="300"
    >
      <h4>{{ size.label }}</h4>
      <dt-stack
        v-for="end in ends"
        :key="end.label"
        gap="200"
      >
        <dt-text
          kind="label"
          size="100"
        >
          {{ end.label }}
        </dt-text>
        <dt-stack
          v-for="v in end.values"
          :key="v"
          direction="row"
          gap="300"
          align="center"
        >
          <span class="d-code--sm d-wmn-100">{{ v }}%</span>
          <dt-progress-bar
            :progress="v"
            :size="size.value"
            kind="brand"
            :aria-label="`${v}% complete`"
          />
        </dt-stack>
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';

const ends = [
  { label: 'Low end', values: [0, 0.5, 1, 2, 3, 5, 10] },
  { label: 'High end', values: [90, 95, 97, 98, 99, 99.5, 100] },
];
const sizes = [
  { label: 'size 300, default (4px)', value: 300 },
  { label: 'size 400 (8px)', value: 400 },
];
</script>
