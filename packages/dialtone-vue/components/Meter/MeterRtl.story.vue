<template>
  <dt-stack
    dir="rtl"
    gap="300"
  >
    <dt-meter
      :value="40"
      size="400"
      aria-label="Storage used"
    />
    <dt-meter
      :value="40"
      :segments="10"
      size="400"
      aria-label="Storage used"
    />
  </dt-stack>
</template>

<script setup>
import { DtMeter } from './';
import { DtStack } from '@/components/Stack';
</script>
