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

function frame () {
  elapsed.value = (performance.now() - startedAt) / 1000;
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
/* Story-only: mirrors the prefers-reduced-motion rules in progress_bar.less so they can be compared side by side. */
.progress-bar-story-reduced-motion .d-progress-bar--indeterminate {
  --progress-bar-indeterminate-duration: 2500ms;
  --progress-bar-fill-offset: calc(75% * var(--progress-bar-sweep-dir)) 0;
  --progress-bar-fill-animation:
    d-loader-pulse var(--progress-bar-indeterminate-duration) var(--ttf-in-out)
    var(--progress-bar-indeterminate-iterations) forwards;
}

.progress-bar-story-reduced-motion .d-progress-bar--auto-stop {
  --progress-bar-indeterminate-iterations: 2;
}
</style>
