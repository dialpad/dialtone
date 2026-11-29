<template>
  <div
    :class="rootClasses"
    :style="valueStyle"
    role="progressbar"
    :aria-label="ariaLabel"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="indeterminate ? undefined : value"
    data-qa="dt-progress-bar"
  >
    <div class="d-progress-bar__track">
      <div class="d-progress-bar__fill" />
    </div>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
import { computed, useAttrs, watch } from 'vue';
import { ordinalSizeValidator } from '@/common/validators';
import {
  PROGRESS_BAR_KINDS,
  PROGRESS_BAR_KIND_DEFAULT,
  PROGRESS_BAR_SIZES,
  PROGRESS_BAR_SIZE_DEFAULT,
} from './ProgressBarConstants';

/**
 * Horizontal progress indicator for determinate or indeterminate progress.
 * Fills the inline size of its container. Space it with the parent's gap or
 * padding, not margins: a margin adds to its full width and makes it overflow.
 * @see https://dialtone.dialpad.com/components/progress-bar.html
 */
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
   * Current progress value (0–100). Out-of-range values warn and are clamped.
   * Ignored while indeterminate.
   */
  progress: {
    type: Number,
    default: 0,
    validator: (v) => v >= 0 && v <= 100,
  },

  /**
   * Shows a looping segment instead of a value, and omits aria-valuenow. The
   * loop runs for as long as the bar is shown, so switch to determinate as soon
   * as progress is known, and keep indeterminate to short or blocking waits
   * (WCAG 2.2.2 Pause, Stop, Hide).
   * @values true, false
   */
  indeterminate: {
    type: Boolean,
    default: false,
  },

  /**
   * Thickness of the bar: 2px, 4px, 8px, 12px or 16px. Unlike DtProgressCircle's
   * `size`, which sets its diameter on the icon scale, this sets the track's
   * height.
   * @values 200, 300, 400, 450, 500
   */
  size: {
    type: [String, Number],
    default: PROGRESS_BAR_SIZE_DEFAULT,
    validator: ordinalSizeValidator(PROGRESS_BAR_SIZES),
  },

  /**
   * The color variant of the progress bar. `ai` needs a visible value, such as
   * a percentage beside the bar, because its gradient's gold end is low contrast.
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
  PROGRESS_BAR_SIZES[props.size],
  PROGRESS_BAR_KINDS[props.kind],
  {
    'd-progress-bar--indeterminate': props.indeterminate,
    'd-progress-bar--has-value': hasValue.value,
    'd-progress-bar--complete': !props.indeterminate && value.value === 100,
  },
]);

// NaN falls back to 0.
const value = computed(() => Math.min(Math.max(props.progress, 0), 100) || 0);

// --has-value keeps a tiny value at a round dot and leaves a dot of track below
// 100; --complete fills the track. Both live in the stylesheet, and
// aria-valuenow keeps the real value. With no inline value the fill falls back
// to 0%, or to the indeterminate 40%.
const hasValue = computed(() => !props.indeterminate && value.value > 0);
const valueStyle = computed(() => (hasValue.value ? { '--progress-bar-value': `${value.value}%` } : undefined));

// aria-labelledby is a fallthrough attribute, so a prop validator can't see it.
if (process.env.NODE_ENV !== 'production') {
  watch(
    () => Boolean(String(props.ariaLabel ?? '').trim() || String(attrs['aria-labelledby'] ?? '').trim()),
    (hasName) => {
      if (!hasName) {
        console.info('[Dialtone] DtProgressBar: provide aria-label or aria-labelledby for accessibility.');
      }
    },
    { immediate: true },
  );
}
</script>
