<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      The fill grows from the inline-start edge (aka right in RTL). The sweep enters and leaves
      both ends cleanly. The ai gradient starts at the inline-start edge in both directions.
    </dt-text>

    <dt-stack gap="200">
      <h4>Inherited dir="rtl"</h4>
      <dt-stack
        dir="rtl"
        gap="200"
      >
        <dt-progress-bar
          :progress="40"
          aria-label="RTL determinate"
        />
        <dt-stack
          direction="row"
          gap="300"
          align="center"
        >
          <dt-progress-bar
            :progress="60"
            kind="ai"
            aria-label="RTL ai"
          />
          <span class="d-code--sm">60%</span>
        </dt-stack>
        <dt-progress-bar
          :key="`rtl-${restartKey}`"
          indeterminate
          kind="brand"
          aria-label="RTL indeterminate"
        />
      </dt-stack>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Nested: dir="ltr" inside dir="rtl"</h4>
      <div dir="rtl">
        <div dir="ltr">
          <dt-progress-bar
            :key="`nested-${restartKey}`"
            indeterminate
            kind="brand"
            aria-label="Nested LTR indeterminate"
          />
        </div>
      </div>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Live dir change while animating (current: {{ liveDir }})</h4>
      <dt-stack
        :dir="liveDir"
        gap="200"
      >
        <dt-progress-bar
          :key="`live-${restartKey}`"
          indeterminate
          kind="brand"
          aria-label="Live dir indeterminate"
        />
        <dt-stack
          direction="row"
          gap="300"
          align="center"
        >
          <dt-progress-bar
            :progress="40"
            kind="ai"
            aria-label="Live dir ai"
          />
          <span class="d-code--sm">40%</span>
        </dt-stack>
      </dt-stack>
    </dt-stack>

    <dt-stack
      direction="row"
      gap="300"
    >
      <dt-button
        size="200"
        importance="outlined"
        @click="liveDir = liveDir === 'rtl' ? 'ltr' : 'rtl'"
      >
        Flip dir
      </dt-button>
      <dt-button
        size="200"
        importance="outlined"
        @click="restartKey++"
      >
        Restart sweeps
      </dt-button>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { ref } from 'vue';
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtButton } from '@/components/Button';

const liveDir = ref('rtl');
const restartKey = ref(0);
</script>
