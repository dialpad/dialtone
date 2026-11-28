<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      By default the indeterminate animation (sweep, or pulse under reduced motion) keeps
      going for as long as the bar is shown. With auto-stop both stop after about 5s on a
      centred segment. For the real reduced-motion media query, use
      Chrome DevTools → Rendering → Emulate CSS prefers-reduced-motion; the right column simulates it.
    </dt-text>

    <dt-stack
      direction="row"
      gap="500"
    >
      <dt-stack
        v-for="column in columns"
        :key="column.label"
        gap="400"
        :class="['d-w50p', column.class]"
      >
        <h4>{{ column.label }}</h4>
        <dt-stack
          v-for="row in rows"
          :key="row.label"
          gap="100"
        >
          <dt-text
            kind="label"
            size="100"
          >
            {{ row.label }}
          </dt-text>
          <dt-progress-bar
            :key="`${column.label}-${row.label}-${restartKey}`"
            indeterminate
            :auto-stop="row.autoStop"
            kind="brand"
            :aria-label="`${column.label}, ${row.label}`"
          />
        </dt-stack>
      </dt-stack>
    </dt-stack>

    <dt-stack
      direction="row"
      gap="300"
      align="center"
    >
      <dt-button
        size="200"
        importance="outlined"
        @click="restart"
      >
        Restart
      </dt-button>
      <dt-text
        kind="code"
        size="100"
      >
        {{ elapsed.toFixed(1) }}s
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

const columns = [
  { label: 'Full motion', class: '' },
  { label: 'Reduced motion (simulated)', class: 'progress-bar-story-reduced-motion' },
];
const rows = [
  { label: 'Default (keeps going)', autoStop: false },
  { label: 'auto-stop', autoStop: true },
];

const restartKey = ref(0);
const elapsed = ref(0);
let startedAt = performance.now();
let raf;

// Only re-renders when the displayed tenth of a second changes
function frame () {
  const next = Math.floor((performance.now() - startedAt) / 100) / 10;
  if (next !== elapsed.value) elapsed.value = next;
  raf = requestAnimationFrame(frame);
}

function restart () {
  restartKey.value++;
  startedAt = performance.now();
}

onMounted(() => { raf = requestAnimationFrame(frame); });
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<style>
/* Story-only: applies the prefers-reduced-motion rule from progress_bar.less so both can be compared side by side. */
.progress-bar-story-reduced-motion .d-progress-bar--indeterminate {
  --progress-bar-fill-animation: var(--progress-bar-indeterminate-pulse);
}
</style>
