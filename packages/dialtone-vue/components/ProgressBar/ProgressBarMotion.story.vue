<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      The indeterminate animation (bounce, or a centred pulse under reduced motion) keeps going for as
      long as the bar is shown. For the real reduced-motion media query, use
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
        <dt-progress-bar
          indeterminate
          :aria-label="column.label"
        />
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';

const columns = [
  { label: 'Full motion', class: '' },
  { label: 'Reduced motion (simulated)', class: 'progress-bar-story-reduced-motion' },
];
</script>

<style>
/* Story-only: applies the prefers-reduced-motion rule from progress_bar.less so both can be compared side by side. */
.progress-bar-story-reduced-motion .d-progress-bar--indeterminate {
  --progress-bar-segment-middle: max(40%, var(--progress-bar-size));
  --progress-bar-fill-animation: var(--progress-bar-indeterminate-pulse);
}
</style>
