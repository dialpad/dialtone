<template>
  <dt-stack
    gap="300"
  >
    <dt-meter
      :value="6"
      :max="9"
      :segments="9"
      size="400"
      aria-label="Microphone level"
    />
    <dt-meter
      :value="1"
      :segments="5"
      size="400"
      aria-label="Level just above the minimum"
    />
    <dt-meter
      :value="99"
      :segments="5"
      size="400"
      aria-label="Level just below the maximum"
    />
  </dt-stack>
</template>

<script setup>
import { DtMeter } from './';
import { DtStack } from '@/components/Stack';
</script>
