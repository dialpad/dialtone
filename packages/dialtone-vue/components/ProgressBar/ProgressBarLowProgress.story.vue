<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      Any value above 0 renders at least as wide as the bar is thick, so 1–3% shows as a round dot.
      aria-valuenow still reports the real value.
    </dt-text>
    <dt-stack
      v-for="thickness in thicknesses"
      :key="thickness.label"
      gap="200"
      :style="thickness.style"
    >
      <h4>{{ thickness.label }}</h4>
      <dt-stack
        v-for="v in values"
        :key="v"
        direction="row"
        gap="300"
        align="center"
      >
        <span class="d-code--sm d-wmn-100">{{ v }}%</span>
        <dt-progress-bar
          :progress="v"
          kind="brand"
          :aria-label="`${v}% complete`"
        />
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';

const values = [0, 0.5, 1, 2, 3, 5, 10];
const thicknesses = [
  { label: 'Default (4px)', style: undefined },
  { label: '--progress-bar-thickness: var(--dt-size-border-400) (8px)', style: '--progress-bar-thickness: var(--dt-size-border-400)' },
];
</script>
