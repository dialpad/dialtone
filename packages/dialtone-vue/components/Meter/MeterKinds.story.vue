<template>
  <dt-stack
    gap="300"
  >
    <dt-stack
      v-for="kind in Object.keys(METER_KINDS)"
      :key="kind"
      gap="50"
    >
      <dt-text variant="code-sm">
        {{ kind }}
      </dt-text>
      <dt-meter
        :value="75"
        :kind="kind"
        size="300"
        :aria-label="`${kind} solid meter`"
      />
      <dt-meter
        :value="75"
        :segments="8"
        :kind="kind"
        size="300"
        :aria-label="`${kind} segmented meter`"
      />
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { DtMeter } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { METER_KINDS } from './MeterConstants';
</script>
