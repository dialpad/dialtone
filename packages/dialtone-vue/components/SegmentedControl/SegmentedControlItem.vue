<template>
  <dt-button
    class="d-segmented-control__item"
    :class="overflowClasses"
    role="radio"
    :aria-posinset="position?.posinset"
    :aria-setsize="position?.setsize"
    :aria-checked="String(isSelected)"
    :tabindex="isSelected && !isDisabled ? '0' : '-1'"
    :active="isSelected"
    :disabled="isDisabled"
    :aria-disabled="isDisabled ? 'true' : undefined"
    :aria-label="resolvedAriaLabel"
    :label-class="resolvedLabelClass"
    :block-start-icon-class="blockStartIconClass"
    :block-end-icon-class="blockEndIconClass"
    :data-value="value"
    kind="muted"
    importance="clear"
    :size="buttonSize"
    data-qa="dt-segmented-control-item"
    v-bind="$attrs"
    @click="handleClick"
    @focus="handleFocus"
  >
    <template
      v-if="$slots.blockStartIcon"
      #blockStartIcon="{ iconSize }"
    >
      <!--
        @slot Icon displayed above the label.
        @binding {string} iconSize Icon size matching the button size.
      -->
      <slot
        name="blockStartIcon"
        :icon-size="iconSize"
      />
    </template>
    <template
      v-if="$slots.startIcon"
      #startIcon="{ iconSize }"
    >
      <!-- @slot Icon displayed at the inline-start of the label. Provides { iconSize } scoped binding. -->
      <slot
        name="startIcon"
        :icon-size="iconSize"
      />
    </template>
    <template
      v-if="$slots.endIcon"
      #endIcon="{ iconSize }"
    >
      <!-- @slot Icon displayed at the inline-end of the label. Provides { iconSize } scoped binding. -->
      <slot
        name="endIcon"
        :icon-size="iconSize"
      />
    </template>
    <template
      v-if="$slots.blockEndIcon"
      #blockEndIcon="{ iconSize }"
    >
      <!--
        @slot Icon displayed below the label.
        @binding {string} iconSize Icon size matching the button size.
      -->
      <slot
        name="blockEndIcon"
        :icon-size="iconSize"
      />
    </template>
    <template
      v-if="$slots.leading"
      #leading
    >
      <!-- @slot Content rendered before the label (e.g. badges, indicators). -->
      <slot name="leading" />
    </template>
    <template
      v-if="$slots.trailing"
      #trailing
    >
      <!-- @slot Content rendered after the label (e.g. badges, counts). -->
      <slot name="trailing" />
    </template>
    <!-- @slot Label text content -->
    <slot />
  </dt-button>
</template>

<script setup>
import { computed, getCurrentInstance, inject, onMounted, onUnmounted } from 'vue';
import { DtButton } from '@/components/Button';
import { warnDeprecatedProp } from '@/common/deprecated_prop';
import { itemName } from './modules/SegmentedControlItemName';
import {
  SEGMENTED_CONTROL_CONTEXT_KEY,
  SEGMENTED_CONTROL_SELECT_KEY,
  SEGMENTED_CONTROL_FOCUS_KEY,
  SEGMENTED_CONTROL_REGISTRY_KEY,
  SEGMENTED_CONTROL_OVERFLOW_KEY,
  SEGMENTED_CONTROL_SIZE_DEFAULT,
} from './SegmentedControlConstants.js';

/**
 * A choice within DtSegmentedControl. Additional attributes are forwarded to DtButton.
 * trailingClass customizes the trailing slot container and accepts a string, array or object.
 * @property {String|Array|Object} trailingClass attribute
 */
defineOptions({
  name: 'DtSegmentedControlItem',
  inheritAttrs: false,
});

const props = defineProps({
  /**
   * Unique value for this item, used for selection matching with v-model.
   */
  value: {
    type: String,
    required: true,
  },

  /**
   * Accessible name for the button (aria-label). Visible text comes from the default slot, not this prop.
   * Required for icon-only items. With overflow="menu", an icon-only item's More menu row shows it as its text.
   */
  ariaLabel: {
    type: String,
    default: undefined,
  },

  /**
   * Accessible name for the button.
   * @deprecated Use ariaLabel (aria-label). Removed in the next major version.
   */
  label: {
    type: String,
    default: undefined,
  },

  /**
   * Disables this individual item.
   */
  disabled: {
    type: Boolean,
    default: false,
  },

  /**
   * Custom class for this item's label container.
   * Overrides the parent's labelClass when provided.
   */
  labelClass: {
    type: [String, Array, Object],
    default: undefined,
  },

  /**
   * Custom class for the icon container above the label.
   */
  blockStartIconClass: {
    type: [String, Array, Object],
    default: '',
  },

  /**
   * Custom class for the icon container below the label.
   */
  blockEndIconClass: {
    type: [String, Array, Object],
    default: '',
  },
});

const emit = defineEmits([
  /**
   * Native button click event.
   * @event click
   * @type {PointerEvent | KeyboardEvent}
   */
  'click',

  /**
   * Native button focus event.
   * @event focus
   * @type {FocusEvent}
   */
  'focus',
]);

const groupContext = inject(SEGMENTED_CONTROL_CONTEXT_KEY, { selected: '', disabled: false, size: SEGMENTED_CONTROL_SIZE_DEFAULT, labelClass: '' });
const selectValue = inject(SEGMENTED_CONTROL_SELECT_KEY, () => {});
const setFocus = inject(SEGMENTED_CONTROL_FOCUS_KEY, () => {});

const registry = inject(SEGMENTED_CONTROL_REGISTRY_KEY, null);
const overflow = inject(SEGMENTED_CONTROL_OVERFLOW_KEY, null);

// With overflow="menu", the control reads its items in written order from this registration (the control switching
// overflow on or off renders its items again). Unregistered after unmount, not before: an item leaving through a
// transition is still in the row until it ends.
const currentInstance = getCurrentInstance();
const instance = currentInstance.proxy;
warnDeprecatedProp('DtSegmentedControlItem', currentInstance.vnode.props, 'label', 'ariaLabel');
onMounted(() => {
  if (overflow?.menu) registry?.register(instance);
});
onUnmounted(() => registry?.unregister(instance));

// With overflow="menu", where the layout (the overflow core's) puts this item: in the row or the More menu, and its
// place in the whole set.
const layout = computed(() => (overflow?.menu ? overflow.layout : null));
const position = computed(() => {
  const index = layout.value ? layout.value.order.indexOf(props.value) : -1;
  return index === -1 ? undefined : { posinset: index + 1, setsize: layout.value.order.length };
});
const overflowClasses = computed(() => {
  if (!layout.value) return undefined;
  const { menu, visible, overflow: overflowing, pinned } = layout.value;
  return {
    'd-segmented-control__item--overflow-hidden': menu.includes(props.value),
    // More's neighbor, and the last item before the pinned selection (the hidden items sit between them in the DOM).
    'd-segmented-control__item--overflow-last': overflowing && visible.at(-1) === props.value,
    'd-segmented-control__item--overflow-pinned': pinned !== null && pinned === props.value,
    'd-segmented-control__item--overflow-before-pinned': pinned !== null && visible.at(-2) === props.value,
  };
});

const isSelected = computed(() => groupContext.selected === props.value);
const isDisabled = computed(() => groupContext.disabled || props.disabled);

const buttonSize = computed(() => groupContext.size);

const resolvedAriaLabel = computed(() => itemName(props));

const resolvedLabelClass = computed(() => {
  return ['d-segmented-control__item-label', props.labelClass ?? groupContext.labelClass].filter(Boolean);
});

function handleClick (event) {
  emit('click', event);
  if (isDisabled.value) return;
  selectValue(props.value);
}

function handleFocus (event) {
  emit('focus', event);
  setFocus(props.value);
}
</script>
