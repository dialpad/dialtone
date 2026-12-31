<template>
  <dt-stack
    gap="300"
  >
    <dt-stack
      v-for="size in Object.keys(METER_SIZES)"
      :key="size"
      gap="50"
    >
      <dt-text variant="code-sm">
        {{ size }}
      </dt-text>
      <dt-meter
        :value="60"
        :size="size"
        :aria-label="`Size ${size} solid meter`"
      />
      <dt-meter
        :value="60"
        :segments="5"
        :size="size"
        :aria-label="`Size ${size} segmented meter`"
      />
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { DtMeter } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { METER_SIZES } from './MeterConstants';
</script>
