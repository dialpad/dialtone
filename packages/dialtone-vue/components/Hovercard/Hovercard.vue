<!-- eslint-disable vue/multi-word-component-names -->
<template>
  <dt-popover
    :id="id"
    ref="popover"
    :open="hovercardOpen"
    :placement="placement"
    :content-class="contentClass"
    :content-mode="contentMode"
    :dialog-class="dialogClass"
    :fallback-placements="fallbackPlacements"
    :padding="padding"
    :transition="transition ? 'fade' : null"
    :offset="offset"
    :modal="false"
    :focustrap="hovercardOpen"
    initial-focus-element="none"
    :header-class="headerClass"
    :footer-class="footerClass"
    :append-to="appendTo"
    :z-index="zIndex"
    :anchor-class="anchorClass"
    :external-anchor-element="externalAnchorElement"
    data-qa="dt-hovercard"
    :enter-delay="enterDelay"
    :leave-delay="leaveDelay"
    @opened="(e) => ($emit('opened', e))"
    @mouseenter-popover="onMouseEnter"
    @mouseleave-popover="onMouseLeave"
    @mouseenter-popover-anchor="onMouseEnter"
    @mouseleave-popover-anchor="onMouseLeave"
  >
    <template #anchor="{ attrs }">
      <!-- @slot Anchor element that activates the hovercard. Usually a button. -->
      <slot
        name="anchor"
        v-bind="attrs"
      />
    </template>
    <template #content>
      <div
        @focusin="onContentFocusIn"
        @focusout="onContentFocusOut"
      >
        <!-- @slot Slot for the content that is displayed in the hovercard. -->
        <slot name="content" />
      </div>
    </template>
    <template #headerContent>
      <!-- @slot Slot for hovercard header content -->
      <slot name="headerContent" />
    </template>

    <template #footerContent>
      <!-- @slot Slot for the footer content. -->
      <slot name="footerContent" />
    </template>
  </dt-popover>
</template>

<script setup>
import { ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { POPOVER_APPEND_TO_VALUES, POPOVER_PADDING_CLASSES, DtPopover } from '@/components/Popover/index.js';
import { TOOLTIP_DIRECTIONS, TOOLTIP_DELAY_MS } from '@/components/Tooltip/index.js';
import { getUniqueString } from '@/common/utils';
import { POPOVER_Z_INDEX_VALUES } from '@/components/Popover/PopoverConstants';
import { listValidator } from '@/components/Box/Validators';
import { HTML_ELEMENT_TYPE } from '@/common/constants';
import { CONTENT_MODE_PROP } from '@/common/mode_constants';

defineOptions({
  name: 'DtHovercard',
});

const props = defineProps({
  /**
     * Applies a color mode to the positioned content element.
     * @values light, dark, invert
     * @default null
     */
  contentMode: CONTENT_MODE_PROP,

  /**
     * Fade transition when the content display is toggled.
     * @type boolean
     * @values true, false
     */
  transition: {
    type: Boolean,
    default: false,
  },

  /**
     * Controls whether the hovercard is shown. Leaving this null will have the hovercard trigger on hover by default.
     * If you set this value, the default trigger behavior will be disabled, and you can control it as you need.
     * Supports .sync modifier
     * @values null, true, false
     */
  open: {
    type: Boolean,
    default: null,
  },

  /**
      * If the popover does not fit in the direction described by "placement",
     * it will attempt to change its direction to the "fallbackPlacements".
     * @see https://popper.js.org/docs/v2/modifiers/flip/#fallbackplacements"
     */
  fallbackPlacements: {
    type: Array,
    default: () => {
      return ['auto'];
    },
  },

  /**
     * The direction the popover displays relative to the anchor.
     * @see https://atomiks.github.io/tippyjs/v6/all-props/#placement"
     * @values top, top-start, top-end,
     * right, right-start, right-end,
     * left, left-start, left-end,
     * bottom, bottom-start, bottom-end
     */
  placement: {
    type: String,
    default: 'top-start',
    validator (placement) {
      return TOOLTIP_DIRECTIONS.includes(placement);
    },
  },

  /**
     * Padding size class for the popover content.
     * @values none, small, medium, large
     */
  padding: {
    type: String,
    default: 'large',
    validator: (padding) => {
      return Object.keys(POPOVER_PADDING_CLASSES).some((item) => item === padding);
    },
  },

  /**
     * Displaces the content box from its anchor element
     * by the specified number of pixels.
     * @see https://atomiks.github.io/tippyjs/v6/all-props/#offset"
     */
  offset: {
    type: Array,
    default: () => [0, 16],
  },

  /**
     * The id of the tooltip
     */
  id: {
    type: String,
    default () { return getUniqueString(); },
  },

  /**
     * Additional class name for the anchor wrapper element.
     */
  anchorClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
     * Additional class name for the header content wrapper element.
     */
  headerClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
     * Additional class name for the footer content wrapper element.
     */
  footerClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
     * Additional class name for the dialog element.
     */
  dialogClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
     * Additional class name for the content wrapper element.
     */
  contentClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Stacking level of the popover's floating wrapper, replacing the automatic one, as DtPopover's `zIndex` does. Takes `popover` and the levels above it.
   * @values popover, tooltip, drawer, modal, modal-element, notification
   */
  zIndex: {
    type: String,
    default: undefined,
    validator: listValidator(POPOVER_Z_INDEX_VALUES, [], 'DtHovercard'),
  },

  /**
     * Sets the element to which the popover is going to append to.
     * 'body' will append to the nearest body (supports shadow DOM).
     * An HTMLElement is also accepted.
     * @values 'body', 'parent', 'root'
     */
  appendTo: {
    type: [HTML_ELEMENT_TYPE, String],
    default: 'body',
    validator: appendTo => {
      return POPOVER_APPEND_TO_VALUES.includes(appendTo) ||
            (appendTo instanceof HTMLElement);
    },
  },

  /**
   * The enter delay in milliseconds before the hovercard is shown.
   * @type number
   * @default 300
   */
  enterDelay: {
    type: Number,
    default: TOOLTIP_DELAY_MS,
  },

  /**
   * The leave delay in milliseconds before the hovercard is hidden.
   * @type number
   * @default 300
   */
  leaveDelay: {
    type: Number,
    default: TOOLTIP_DELAY_MS,
  },

  /**
   * External anchor element reference. Use this instead of the anchor slot when
   * the anchor may be inside a Shadow DOM, as querySelector cannot pierce shadow boundaries.
   */
  externalAnchorElement: {
    type: HTML_ELEMENT_TYPE,
    default: null,
  },
});

defineEmits([
  /**
   * Emitted when hovercard is shown or hidden
   *
   * @event opened
   * @type {Boolean | Array}
   */
  'opened',
]);

const hovercardOpen = ref(props.open);
const contentFocused = ref(false);
const mouseOverHovercard = ref(false);
const inTimer = ref(null);
const outTimer = ref(null);
const anchorEl = ref(null);
const observer = ref(null);
const popover = ref(null);

onMounted(() => {
  nextTick(() => {
    anchorEl.value = popover.value?.$refs?.anchor?.firstElementChild;

    observer.value = new MutationObserver(() => {
      if (anchorEl.value && !anchorEl.value.isConnected) {
        clearTimeout(inTimer.value);
        clearTimeout(outTimer.value);
        hovercardOpen.value = false;
      }
    });

    observer.value.observe(document.body, {
      childList: true,
      subtree: true,
    });
  });
});

onBeforeUnmount(() => {
  if (observer.value) {
    observer.value.disconnect();
  }
  clearTimeout(inTimer.value);
  clearTimeout(outTimer.value);
});

watch(() => props.open, (open) => {
  hovercardOpen.value = open;
}, { immediate: true });

defineExpose({ show: onMouseEnter, hide: onMouseLeave });

function setInTimer () {
  if (props.open === null) {
    clearTimeout(outTimer.value);
    inTimer.value = setTimeout(() => {
      hovercardOpen.value = true;
    }, props.enterDelay);
  }
}

function setOutTimer () {
  if (props.open === null) {
    clearTimeout(inTimer.value);
    outTimer.value = setTimeout(() => {
      hovercardOpen.value = false;
    }, props.leaveDelay);
  }
}

function onMouseEnter () {
  mouseOverHovercard.value = true;
  setInTimer();
}

function onMouseLeave () {
  mouseOverHovercard.value = false;
  if (contentFocused.value) {
    return;
  }
  setOutTimer();
}

function onContentFocusIn () {
  contentFocused.value = true;
  setInTimer();
}

function onContentFocusOut () {
  contentFocused.value = false;

  // If mouse is not over the hovercard, close it
  if (!mouseOverHovercard.value) {
    setOutTimer();
  }
}
</script>
