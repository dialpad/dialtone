<template>
  <div
    :class="rootClasses"
    :style="valueStyle"
    role="progressbar"
    :aria-label="ariaLabel"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="indeterminate ? undefined : progress"
    data-qa="dt-progress-bar"
  >
    <div class="d-progress-bar__track">
      <div class="d-progress-bar__fill" />
    </div>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
/**
 * Horizontal progress indicator for determinate or indeterminate progress.
 * Fills the inline size of its container.
 * @see https://dialtone.dialpad.com/components/progress-bar.html
 */
import { computed, useAttrs, watch } from 'vue';
import { PROGRESS_BAR_KINDS, PROGRESS_BAR_KIND_DEFAULT } from './ProgressBarConstants';

defineOptions({ name: 'DtProgressBar' });

const props = defineProps({
  /**
   * Accessible label read by screen readers. Use aria-labelledby instead when a visible label exists.
   */
  ariaLabel: {
    type: String,
    default: undefined,
  },

  /**
   * Current progress value (0–100). Ignored visually while indeterminate.
   */
  progress: {
    type: Number,
    default: 0,
    validator: (v) => v >= 0 && v <= 100,
  },

  /**
   * Shows a looping segment instead of a value, and omits aria-valuenow.
   * @values true, false
   */
  indeterminate: {
    type: Boolean,
    default: false,
  },

  /**
   * Stops the indeterminate animation after about 5 seconds and holds a static
   * segment centred on the track. Applies to the sweep and to the reduced-motion
   * pulse. Use it, or switch to determinate, when a long indeterminate bar sits
   * beside usable content (WCAG 2.2.2 Pause, Stop, Hide).
   * @values true, false
   */
  autoStop: {
    type: Boolean,
    default: false,
  },

  /**
   * The color variant of the progress bar.
   * @values default, brand, critical, positive, warning, info, ai
   */
  kind: {
    type: String,
    default: PROGRESS_BAR_KIND_DEFAULT,
    validator: (k) => Object.keys(PROGRESS_BAR_KINDS).includes(k),
  },
});

const attrs = useAttrs();

const rootClasses = computed(() => [
  'd-progress-bar',
  PROGRESS_BAR_KINDS[props.kind],
  {
    'd-progress-bar--indeterminate': props.indeterminate,
    'd-progress-bar--auto-stop': props.indeterminate && props.autoStop,
  },
]);

// Any value above 0 renders at least as wide as the bar is thick, so a tiny
// value shows as a round dot rather than a sliver. aria-valuenow keeps the real value.
const valueStyle = computed(() => {
  if (props.indeterminate) return undefined;
  const value = props.progress > 0
    ? `max(var(--progress-bar-thickness, var(--dt-size-border-300)), ${props.progress}%)`
    : '0%';
  return { '--progress-bar-value': value };
});

// aria-labelledby is a fallthrough attribute, so a prop validator can't see it.
if (process.env.NODE_ENV !== 'production') {
  watch(
    () => Boolean(props.ariaLabel || attrs['aria-labelledby']),
    (hasName) => {
      if (!hasName) {
        console.info('[Dialtone] DtProgressBar: provide aria-label or aria-labelledby for accessibility.');
      }
    },
    { immediate: true },
  );
}
</script>
