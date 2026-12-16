<template>
  <dt-button
    v-dt-tooltip="tooltipConfig"
    data-qa="dt-split-button-start"
    :active="active"
    :aria-label="ariaLabel"
    :assertive-on-focus="assertiveOnFocus"
    :class="`d-split-btn__start d-split-btn__start--${size}`"
    :disabled="disabled"
    :icon-position="iconPosition"
    :importance="importance"
    :kind="kind"
    :label-class="labelClass"
    :leading-class="leadingClass"
    :trailing-class="trailingClass"
    :loading="loading"
    :size="size"
    :to="to"
    :replace="replace"
    :href="href"
    :target="target"
    :rel="rel"
  >
    <template
      v-if="$slots.startIcon"
      #startIcon
    >
      <slot
        name="startIcon"
        :size="BUTTON_ICON_SIZES[size]"
      />
    </template>
    <template
      v-if="$slots.endIcon"
      #endIcon
    >
      <slot
        name="endIcon"
        :size="BUTTON_ICON_SIZES[size]"
      />
    </template>
    <template
      v-if="$slots.blockStartIcon"
      #blockStartIcon
    >
      <slot
        name="blockStartIcon"
        :size="BUTTON_ICON_SIZES[size]"
      />
    </template>
    <template
      v-if="$slots.blockEndIcon"
      #blockEndIcon
    >
      <slot
        name="blockEndIcon"
        :size="BUTTON_ICON_SIZES[size]"
      />
    </template>
    <template
      v-if="$slots.leading"
      #leading
    >
      <slot name="leading" />
    </template>
    <template
      v-if="$slots.trailing"
      #trailing
    >
      <slot name="trailing" />
    </template>
    <slot name="default" />
  </dt-button>
</template>

<script>
import { BUTTON_ICON_SIZES, DtButton } from '@/components/Button';
import { useDirectiveWarning } from '@/common/composables/useDirectiveWarning';

export default {
  name: 'SplitButtonStart',

  components: {
    DtButton,
  },

  props: {
    /**
     * Determines whether the button should have active styling
     */
    active: {
      type: Boolean,
      default: false,
    },

    /**
     * Descriptive label for the button
     */
    ariaLabel: {
      type: String,
      default: null,
    },

    /**
     * The position of the icon slot within the button.
     */
    iconPosition: {
      type: String,
      default: 'left',
    },

    /**
     * Used to customize the label container
     */
    labelClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Used to customize the leading container
     */
    leadingClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Used to customize the trailing container
     */
    trailingClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Whether the button should display a loading animation or not.
     */
    loading: {
      type: Boolean,
      default: false,
    },

    /**
     * Text shown in tooltip when you hover the button
     */
    tooltipText: {
      type: String,
      default: '',
    },

    /**
     * Determines whether a screenreader reads live updates of
     * the button content to the user while the button is in focus.
     */
    assertiveOnFocus: {
      type: Boolean,
      default: false,
    },

    /**
     * HTML button disabled attribute
     */
    disabled: {
      type: Boolean,
      default: false,
    },

    /**
     * The fill and outline of the button associated with its visual importance.
     */
    importance: {
      type: String,
      default: 'primary',
    },

    /**
     * The color of the button.
     */
    kind: {
      type: String,
      default: 'default',
    },

    /**
     * The size of the button.
     */
    size: {
      type: [String, Number],
      default: 300,
    },

    /**
     * Vue router `to` prop. When set, renders as a `<router-link>`.
     */
    to: {
      type: [String, Object],
      default: null,
    },

    /**
     * Whether to use `router.replace()` instead of `router.push()`.
     */
    replace: {
      type: Boolean,
      default: false,
    },

    /**
     * HTML href. When set, renders as an `<a>` element.
     */
    href: {
      type: String,
      default: null,
    },

    /**
     * HTML target attribute for the link.
     */
    target: {
      type: String,
      default: null,
    },

    /**
     * HTML rel attribute for the link.
     */
    rel: {
      type: String,
      default: null,
    },
  },

  setup (props) {
    useDirectiveWarning('DtSplitButton', 'dt-tooltip', () => props.tooltipText);
  },

  data () {
    return {
      BUTTON_ICON_SIZES,
    };
  },

  computed: {
    tooltipConfig () {
      return {
        message: this.tooltipText,
        inverted: this.kind === 'inverted',
      };
    },
  },
};
</script>
