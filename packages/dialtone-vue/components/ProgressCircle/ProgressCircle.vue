<script>
import { watch } from 'vue';
import { PROGRESS_CIRCLE_SIZES, PROGRESS_CIRCLE_KINDS } from './ProgressCircleConstants';
import { ordinalSizeValidator } from '@/common/validators';
import { useAccessibleNameWarning } from '@/common/composables/useAccessibleNameWarning';

// Share of the circumference the indeterminate arc covers.
const INDETERMINATE_ARC = 0.25;

/**
 * Circular SVG progress indicator for determinate or indeterminate progress.
 * @property {String} aria-labelledby attribute
 * @property {String} aria-valuetext attribute
 * @see https://dialtone.dialpad.com/components/progress-circle.html
 */
export default {
  name: 'DtProgressCircle',
  props: {
    /**
     * Accessible label read by screen readers. Use aria-labelledby instead when a visible label exists.
     * When both are given, aria-labelledby wins.
     */
    ariaLabel: { type: String, default: undefined },
    /**
     * Current progress value (0–100). Out-of-range values warn and are clamped.
     * Ignored while indeterminate.
     */
    value: {
      type: Number,
      default: undefined,
      validator: (v) => v >= 0 && v <= 100,
    },

    /**
     * Current progress value (0–100).
     * @deprecated Use value
     */
    progress: {
      type: Number,
      default: undefined,
      validator: (v) => v >= 0 && v <= 100,
    },

    /**
     * Shows a spinning arc instead of a value, and omits aria-valuenow.
     * @values true, false
     */
    indeterminate: {
      type: Boolean,
      default: false,
    },

    /**
     * The size of the progress indicator, aligning to Dialtone icon sizes.
     * @values 100, 200, 300, 400, 500, 600, 700, 800
     */
    size: {
      type: [String, Number],
      default: 500,
      validator: ordinalSizeValidator(PROGRESS_CIRCLE_SIZES),
    },

    /**
     * The color variant of the progress indicator.
     * @values default, brand, critical, positive, warning, info, ai
     */
    kind: {
      type: String,
      default: 'default',
      validator: (k) => Object.keys(PROGRESS_CIRCLE_KINDS).includes(k),
    },
  },

  setup (props, { attrs }) {
    useAccessibleNameWarning('DtProgressCircle', () => props.ariaLabel, attrs);

    if (process.env.NODE_ENV !== 'production') {
      let warned = false;
      watch(
        () => props.progress !== undefined,
        (usesProgress) => {
          if (usesProgress && !warned) {
            warned = true;
            console.info('[Dialtone] DtProgressCircle: progress is deprecated; use value.');
          }
        },
        { immediate: true },
      );
    }
  },

  data () {
    return {
      strokeWidth: 3.25,
      uid: Math.random().toString(36).substring(2, 9),
    };
  },

  computed: {
    // value wins over the deprecated progress. The validator warns about
    // out-of-range values; the visuals and aria-valuenow still clamp them, like
    // DtProgressBar. NaN falls back to 0.
    clampedValue () {
      return Math.min(Math.max(this.value ?? this.progress ?? 0, 0), 100) || 0;
    },

    // SVG stroke doesn't support CSS gradients, so the "ai" kind uses an inline
    // SVG <linearGradient> referenced via url(#id) instead of a CSS variable.
    isAi () {
      return this.kind === 'ai';
    },

    // Unique per-instance to avoid collisions when multiple progress circles coexist.
    aiGradientId () {
      return `progress-circle-ai-gradient-${this.uid}`;
    },

    // A custom property rather than an inline stroke, so the forced-colors rule can still win.
    fillStrokeStyle () {
      return this.isAi ? { '--progress-circle-ai-stroke': `url(#${this.aiGradientId})` } : {};
    },

    sizeClass () {
      return PROGRESS_CIRCLE_SIZES[this.size];
    },

    kindClass () {
      return PROGRESS_CIRCLE_KINDS[this.kind];
    },

    showTrack () {
      return this.indeterminate || this.clampedValue <= 95;
    },

    showFill () {
      return this.indeterminate || this.clampedValue > 0;
    },

    circleRadius () {
      return 12 - (this.strokeWidth / 2);
    },

    circleCircumference () {
      return 2 * Math.PI * this.circleRadius;
    },

    // Draws a full circle as two arcs so getTotalLength() returns the circumference.
    circlePath () {
      const r = this.circleRadius;
      const top = 12 - r;
      const bottom = 12 + r;
      return `M 12 ${top} A ${r} ${r} 0 0 1 12 ${bottom} A ${r} ${r} 0 0 1 12 ${top} Z`;
    },

    // A fixed arc over a full track; the stylesheet spins it.
    indeterminateCssVars () {
      const C = this.circleCircumference;
      return {
        '--stroke-dasharray': `${C * INDETERMINATE_ARC} ${C}`,
        '--fill-dashoffset': 0,
        '--fill-rotate': '0deg',
        '--track-dasharray': 'none',
        '--track-dashoffset': 0,
      };
    },

    svgStyle () {
      return this.indeterminate ? this.indeterminateCssVars : this.cssVars;
    },

    // stroke-dasharray/offset control how much of the circle is visually "filled".
    cssVars () {
      const C = this.circleCircumference;
      const MIN_VISUAL_PROGRESS = 5;
      const visualProgress = (this.clampedValue > 0 && this.clampedValue < MIN_VISUAL_PROGRESS)
        ? MIN_VISUAL_PROGRESS
        : this.clampedValue;
      const fillLength = C * visualProgress / 100;
      const sw = this.strokeWidth;
      const capArc = sw / 2;

      // When both arcs are visible, round linecaps extend capArc past each endpoint.
      // Shorten each arc by capArc at both ends (total sw per arc) so the caps meet
      // exactly at each junction without overlapping. Rotate the fill forward by
      // capArc so its start cap lands at 12 o'clock.
      const both = this.clampedValue > 0 && this.clampedValue < 100;
      const adj = both ? sw : 0;

      return {
        // Full-circle arcs use 'none' to avoid round-cap overlap at the path seam.
        '--stroke-dasharray': (!both && this.clampedValue >= 100) ? 'none' : C,
        '--fill-dashoffset': C - Math.max(0, fillLength - adj),
        '--fill-rotate': `${both ? (capArc / C * 360) : 0}deg`,
        '--track-dasharray': (!both && this.clampedValue <= 0) ? 'none' : `${Math.max(0, C - fillLength - adj)} ${C}`,
        '--track-dashoffset': -(fillLength + (both ? capArc : 0)),
      };
    },
  },

};
</script>

<template>
  <div
    class="d-progress-circle"
    :class="[sizeClass, kindClass, { 'd-progress-circle--indeterminate': indeterminate }]"
    role="progressbar"
    :aria-label="ariaLabel"
    tabindex="-1"
    :aria-valuenow="indeterminate ? undefined : clampedValue"
    aria-valuemin="0"
    aria-valuemax="100"
    data-qa="dt-progress-circle"
  >
    <svg
      class="d-progress-circle__bar"
      :style="svgStyle"
      viewBox="0 0 24 24"
    >
      <defs v-if="isAi">
        <linearGradient
          :id="aiGradientId"
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <!-- This emulates the AI gradient, for which each color isn't directly mappable to a CSS variable -->
          <stop
            offset="0%"
            stop-color="var(--dt-color-brand-gold)"
          />
          <stop
            offset="33%"
            stop-color="var(--dt-color-brand-red)"
          />
          <stop
            offset="66%"
            stop-color="var(--dt-color-brand-magenta)"
          />
          <stop
            offset="100%"
            stop-color="var(--dt-color-brand-purple)"
          />
        </linearGradient>
      </defs>
      <path
        v-if="showTrack"
        :d="circlePath"
        class="d-progress-circle__shape d-progress-circle__shape--track"
        fill="none"
        :stroke-width="strokeWidth"
        stroke-linecap="round"
      />
      <path
        v-if="showFill"
        :d="circlePath"
        class="d-progress-circle__shape d-progress-circle__shape--fill"
        fill="none"
        :stroke-width="strokeWidth"
        stroke-linecap="round"
        :style="fillStrokeStyle"
      />
    </svg>
  </div>
</template>
