<template>
  <dt-stack
    gap="400"
    class="d-wmx-800"
  >
    <dt-text>
      Simulates an upload that reports in large, irregular jumps at irregular intervals, to judge
      the 200ms linear transition between values.
    </dt-text>
    <dt-stack gap="100">
      <dt-stack
        direction="row"
        gap="200"
        align="center"
      >
        <dt-text
          id="jumpy-label"
          class="d-fl-grow1"
        >
          site-recording.mov
        </dt-text>
        <dt-text
          tone="tertiary"
          numeric
        >
          {{ progress }}%
        </dt-text>
      </dt-stack>
      <dt-progress-bar
        :value="progress"
        aria-labelledby="jumpy-label"
      />
    </dt-stack>
    <dt-stack
      direction="row"
      gap="300"
      align="center"
    >
      <dt-button
        size="100"
        kind="muted"
        importance="outlined"
        @click="start"
      >
        Restart
      </dt-button>
      <dt-text
        kind="code"
        size="100"
      >
        steps: {{ steps.join(' → ') }}
      </dt-text>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtButton } from '@/components/Button';

// Fixed sequence so the story is repeatable: [value, delay before it in ms]
const SEQUENCE = [[3, 300], [4, 900], [31, 150], [33, 1200], [68, 250], [69, 700], [70, 1500], [100, 200]];

const progress = ref(0);
const steps = ref([0]);
let timer;

function run (i) {
  if (i >= SEQUENCE.length) return;
  const [value, delay] = SEQUENCE[i];
  timer = setTimeout(() => {
    progress.value = value;
    steps.value = [...steps.value, value];
    run(i + 1);
  }, delay);
}

function start () {
  clearTimeout(timer);
  progress.value = 0;
  steps.value = [0];
  run(0);
}

onMounted(start);
onBeforeUnmount(() => clearTimeout(timer));
</script>
