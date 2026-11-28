<template>
  <dt-stack gap="500">
    <dt-stack gap="200">
      <h4>Value</h4>
      <dt-stack
        v-for="v in [0, 25, 50, 75, 100]"
        :key="v"
        direction="row"
        gap="300"
        align="center"
      >
        <span class="d-code--sm d-wmn-100">{{ v }}%</span>
        <dt-progress-bar
          :progress="v"
          :aria-label="`${v}% complete`"
        />
      </dt-stack>
    </dt-stack>
    <dt-stack gap="200">
      <h4>Kind</h4>
      <dt-stack
        v-for="kind in kinds"
        :key="kind"
        direction="row"
        gap="300"
        align="center"
      >
        <span class="d-code--sm d-wmn-100">{{ kind }}</span>
        <dt-progress-bar
          :kind="kind"
          :progress="66"
          :aria-label="`kind ${kind}`"
        />
        <span
          v-if="kind === 'ai'"
          class="d-code--sm"
        >66%</span>
      </dt-stack>
    </dt-stack>
    <dt-stack gap="200">
      <h4>Kind, indeterminate</h4>
      <dt-stack
        v-for="kind in kinds"
        :key="kind"
        direction="row"
        gap="300"
        align="center"
      >
        <span class="d-code--sm d-wmn-100">{{ kind }}</span>
        <dt-progress-bar
          :kind="kind"
          indeterminate
          :aria-label="`kind ${kind}, loading`"
        />
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
import { PROGRESS_BAR_KINDS } from './ProgressBarConstants';

const kinds = Object.keys(PROGRESS_BAR_KINDS);
</script>
