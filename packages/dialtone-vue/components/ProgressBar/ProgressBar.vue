<template>
  <div
    :class="rootClasses"
    :style="valueStyle"
    role="progressbar"
    :aria-label="ariaLabel"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="indeterminate ? undefined : clampedValue"
    data-qa="dt-progress-bar"
  >
    <div class="d-progress-bar__track">
      <div class="d-progress-bar__fill" />
    </div>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
import { computed, useAttrs } from 'vue';
import { ordinalSizeValidator } from '@/common/validators';
import { useAccessibleNameWarning } from '@/common/composables/useAccessibleNameWarning';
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
 * @property {String} aria-labelledby attribute
 * @property {String} aria-valuetext attribute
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
  value: {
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
   * Whether the bar's ends are rounded.
   * @values true, false
   */
  rounded: {
    type: Boolean,
    default: true,
  },

  /**
   * Thickness of the bar
   * @values 100, 200, 300, 400
   * @default 200
   */
  size: {
    type: [String, Number],
    default: PROGRESS_BAR_SIZE_DEFAULT,
    validator: ordinalSizeValidator(PROGRESS_BAR_SIZES),
  },

  /**
   * The color variant of the progress bar.
   * @values default, brand, critical, positive, warning, info, ai
   * @default 'default'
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
    'd-progress-bar--complete': hasValue.value && clampedValue.value === 100,
    'd-progress-bar--not-rounded': !props.rounded,
  },
]);

// NaN falls back to 0.
const clampedValue = computed(() => Math.min(Math.max(props.value, 0), 100) || 0);

// --has-value keeps a tiny value at a round dot and leaves a dot of track below
// 100; --complete fills the track. Both live in the stylesheet, and
// aria-valuenow keeps the real value. With no inline value the fill falls back
// to 0%; while indeterminate it spans the track and is clipped to the segment.
const hasValue = computed(() => !props.indeterminate && clampedValue.value > 0);
const valueStyle = computed(() => (hasValue.value ? { '--progress-bar-value': `${clampedValue.value}%` } : undefined));

useAccessibleNameWarning('DtProgressBar', () => props.ariaLabel, attrs);
</script>
