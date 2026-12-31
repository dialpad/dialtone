<template>
  <div
    :class="rootClasses"
    :style="valueStyle"
    role="meter"
    :aria-label="ariaLabel"
    :aria-valuemin="range.min"
    :aria-valuemax="range.max"
    :aria-valuenow="clampedValue"
    data-qa="dt-meter"
  >
    <template v-if="segmentCount">
      <div
        v-for="index in segmentCount"
        :key="index"
        :class="['d-meter__segment', { 'd-meter__segment--lit': index <= litCount }]"
        :data-qa="index <= litCount ? 'dt-meter-segment-lit' : 'dt-meter-segment'"
      />
    </template>
    <div
      v-else
      class="d-meter__track"
      data-qa="dt-meter-track"
    >
      <div class="d-meter__fill" />
    </div>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
import { computed, useAttrs, watch } from 'vue';
import { ordinalSizeValidator } from '@/common/validators';
import { useAccessibleNameWarning } from '@/common/composables/useAccessibleNameWarning';
import {
  METER_KINDS,
  METER_KIND_DEFAULT,
  METER_SIZES,
  METER_SIZE_DEFAULT,
} from './MeterConstants';

/**
 * Shows a level right now within a known range, like a microphone level or
 * storage used. For how much of a task is finished, use DtProgressBar.
 * Fills the inline size of its container. Space it with the parent's gap or
 * padding, not margins: a margin adds to its full width and makes it overflow.
 * @property {String} aria-labelledby attribute
 * @property {String} aria-valuetext attribute
 * @see https://dialtone.dialpad.com/components/meter.html
 */
defineOptions({ name: 'DtMeter' });

const props = defineProps({
  /**
   * Accessible label read by screen readers. Use aria-labelledby instead when a visible label exists.
   */
  ariaLabel: {
    type: String,
    default: undefined,
  },

  /**
   * The level right now, between min and max. Out-of-range values warn and are clamped.
   */
  value: {
    type: Number,
    required: true,
  },

  /**
   * The lowest value of the range.
   */
  min: {
    type: Number,
    default: 0,
  },

  /**
   * The highest value of the range. Must be greater than min.
   */
  max: {
    type: Number,
    default: 100,
  },

  /**
   * Number of separate pieces to draw, as a whole number of 2 or more. Leave it
   * unset for one solid bar.
   */
  segments: {
    type: Number,
    default: undefined,
    validator: (v) => Number.isInteger(v) && v >= 2,
  },

  /**
   * Thickness of the meter
   * @values 100, 200, 300, 400
   * @default 200
   */
  size: {
    type: [String, Number],
    default: METER_SIZE_DEFAULT,
    validator: ordinalSizeValidator(METER_SIZES),
  },

  /**
   * The color of the filled part. The app chooses it: the meter can't know
   * whether a high level is good.
   * @values default, brand, critical, positive, warning, info
   * @default 'default'
   */
  kind: {
    type: String,
    default: METER_KIND_DEFAULT,
    validator: (k) => Object.keys(METER_KINDS).includes(k),
  },
});

const attrs = useAttrs();

// A range that isn't one, like a storage total of 0 or NaN before it loads, collapses
// to an empty meter so nothing divides by zero.
const range = computed(() => {
  const { min, max } = props;
  if (Number.isFinite(min) && Number.isFinite(max) && max > min) return { min, max };
  const empty = Number.isFinite(min) ? min : 0;
  return { min: empty, max: empty };
});

// NaN, or a value that hasn't loaded yet, falls back to min.
const clampedValue = computed(() => {
  const { min, max } = range.value;
  // The global isNaN, so undefined counts too. It reads null as 0, which can be above min.
  return props.value === null || isNaN(props.value) ? min : Math.min(Math.max(props.value, min), max);
});

// 0 to 1
const fraction = computed(() => {
  const { min, max } = range.value;
  return max > min ? (clampedValue.value - min) / (max - min) : 0;
});

// An unsupported count draws the solid bar rather than no meter.
const segmentCount = computed(() => (Number.isInteger(props.segments) && props.segments >= 2 ? props.segments : 0));

// Rounds to the nearest piece, but only an empty meter shows none and only a
// full one shows all.
const litCount = computed(() => {
  if (fraction.value === 0) return 0;
  if (fraction.value === 1) return segmentCount.value;
  return Math.min(Math.max(Math.round(fraction.value * segmentCount.value), 1), segmentCount.value - 1);
});

const rootClasses = computed(() => [
  'd-meter',
  METER_SIZES[props.size],
  METER_KINDS[props.kind],
  {
    'd-meter--has-value': !segmentCount.value && fraction.value > 0,
    'd-meter--complete': !segmentCount.value && fraction.value === 1,
  },
]);

const valueStyle = computed(() => (
  !segmentCount.value && fraction.value > 0 ? { '--meter-value': `${fraction.value * 100}%` } : undefined
));

// Checked here, not in a prop validator, because the limits are other props.
if (process.env.NODE_ENV !== 'production') {
  watch(
    () => [props.value, props.min, props.max],
    ([value, min, max]) => {
      if (!(Number.isFinite(min) && Number.isFinite(max) && max > min)) {
        console.warn(`[Dialtone] DtMeter: max must be greater than min, and both finite. Got min ${min} and max ${max}.`);
      } else if (!(value >= min && value <= max)) {
        console.warn(`[Dialtone] DtMeter: value ${value} is outside ${min} to ${max}.`);
      }
    },
    { immediate: true },
  );
}

useAccessibleNameWarning('DtMeter', () => props.ariaLabel, attrs);
</script>
