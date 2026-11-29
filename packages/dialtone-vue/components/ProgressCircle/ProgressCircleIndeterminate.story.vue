<template>
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      A quarter arc spins on the shared track for as long as the circle is shown, and aria-valuenow is
      omitted. Under reduced motion the arc sits centred on 12 o'clock and pulses in place.
    </dt-text>

    <dt-stack gap="200">
      <h4>Size</h4>
      <dt-stack
        direction="row"
        gap="300"
        align="end"
      >
        <dt-stack
          v-for="size in Object.keys(PROGRESS_CIRCLE_SIZES)"
          :key="size"
          gap="50"
          align="center"
        >
          <span class="d-code--sm">{{ size }}</span>
          <dt-progress-circle
            indeterminate
            :size="size"
            :aria-label="`size ${size}`"
          />
        </dt-stack>
      </dt-stack>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Kind</h4>
      <dt-stack
        direction="row"
        gap="300"
        align="end"
      >
        <dt-stack
          v-for="kind in Object.keys(PROGRESS_CIRCLE_KINDS)"
          :key="kind"
          gap="50"
          align="center"
        >
          <span class="d-code--sm">{{ kind }}</span>
          <dt-progress-circle
            indeterminate
            size="700"
            :kind="kind"
            :aria-label="`kind ${kind}`"
          />
        </dt-stack>
      </dt-stack>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Speed (one turn)</h4>
      <dt-stack
        direction="row"
        gap="500"
        align="end"
      >
        <dt-stack
          v-for="speed in speeds"
          :key="speed.label"
          gap="50"
          align="center"
          :class="speed.class"
        >
          <span class="d-code--sm">{{ speed.label }}</span>
          <dt-progress-circle
            indeterminate
            size="800"
            :aria-label="speed.label"
          />
        </dt-stack>
      </dt-stack>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Motion</h4>
      <dt-text tone="tertiary">
        For the real media query, use Chrome DevTools → Rendering → Emulate CSS prefers-reduced-motion;
        the right one simulates it.
      </dt-text>
      <dt-stack
        direction="row"
        gap="500"
        align="end"
      >
        <dt-stack
          v-for="motion in motions"
          :key="motion.label"
          gap="50"
          align="center"
          :class="motion.class"
        >
          <span class="d-code--sm">{{ motion.label }}</span>
          <dt-progress-circle
            indeterminate
            size="800"
            :aria-label="motion.label"
          />
        </dt-stack>
      </dt-stack>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Direction</h4>
      <dt-text tone="tertiary">
        RTL keeps the clockwise spin by default. The right one shows it mirrored, if we want that.
      </dt-text>
      <dt-stack
        direction="row"
        gap="500"
        align="end"
      >
        <dt-stack
          v-for="dir in directions"
          :key="dir.label"
          gap="50"
          align="center"
          :dir="dir.dir"
          :class="dir.class"
        >
          <span class="d-code--sm">{{ dir.label }}</span>
          <dt-progress-circle
            indeterminate
            size="800"
            :aria-label="dir.label"
          />
        </dt-stack>
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script>
import DtProgressCircle from './ProgressCircle.vue';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { PROGRESS_CIRCLE_SIZES, PROGRESS_CIRCLE_KINDS } from './ProgressCircleConstants';

export default {
  name: 'DtProgressCircleIndeterminate',
  components: { DtProgressCircle, DtStack, DtText },
  data: () => ({
    PROGRESS_CIRCLE_SIZES,
    PROGRESS_CIRCLE_KINDS,
    speeds: [
      { label: '1000ms', class: 'progress-circle-story-speed-1000' },
      { label: '1400ms (default)', class: '' },
      { label: '2000ms', class: 'progress-circle-story-speed-2000' },
    ],

    motions: [
      { label: 'Full motion', class: '' },
      { label: 'Reduced motion (simulated)', class: 'progress-circle-story-reduced-motion' },
    ],

    directions: [
      { label: 'LTR', dir: 'ltr', class: '' },
      { label: 'RTL (default)', dir: 'rtl', class: '' },
      { label: 'RTL mirrored', dir: 'rtl', class: 'progress-circle-story-mirrored' },
    ],
  }),
};
</script>

<style>
/* Story-only overrides, so the options can be compared side by side. */
@media (prefers-reduced-motion: no-preference) {
  .progress-circle-story-speed-1000 .d-progress-circle--indeterminate {
    --progress-circle-fill-animation: d-progress-circle-spin 1000ms linear infinite;
  }

  .progress-circle-story-speed-2000 .d-progress-circle--indeterminate {
    --progress-circle-fill-animation: d-progress-circle-spin 2000ms linear infinite;
  }
}

/* Applies the prefers-reduced-motion rule from progress_circle.less. */
.progress-circle-story-reduced-motion .d-progress-circle--indeterminate {
  --progress-circle-fill-animation: var(--progress-circle-indeterminate-pulse);
  --progress-circle-arc-start: -45deg;
}

.progress-circle-story-mirrored .d-progress-circle {
  --progress-circle-spin-dir: -1;
}
</style>
