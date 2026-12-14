<template>
  <component
    :is="elementType"
    ref="collapsible"
    v-on="collapsibleListeners"
  >
    <!-- Element for capturing keypress events -->
    <div
      :id="anchorId"
      ref="anchor"
      :class="anchorClass"
    >
      <!-- @slot Slot for the anchor element that toggles the collapsible content -->
      <slot
        name="anchor"
        :attrs="{
          'aria-controls': id,
          'aria-expanded': isOpen.toString(),
          'role': 'button',
        }"
      >
        <dt-button
          importance="clear"
          kind="muted"
          :aria-controls="id"
          :aria-expanded="`${isOpen}`"
          :style="{
            'width': maxWidth,
          }"
          @click="defaultToggleOpen"
        >
          <template #startIcon>
            <dt-icon-chevron-down
              v-if="isOpen"
              class="d-collapsible__icon"
              size="300"
            />
            <dt-icon-chevron-right
              v-else
              class="d-collapsible__icon"
              size="300"
            />
          </template>
          <span
            class="d-collapsible__anchor-text"
            :title="anchorText"
          >
            {{ anchorText }}
          </span>
        </dt-button>
      </slot>
    </div>
    <dt-collapsible-lazy-show
      :id="id"
      ref="contentWrapper"
      :aria-hidden="`${!isOpen}`"
      :aria-labelledby="labelledBy"
      :aria-label="ariaLabel"
      :show="isOpen"
      :element-type="contentElementType"
      :class="contentClass"
      :style="{
        'max-height': maxHeight,
        'max-width': maxWidth,
      }"
      data-qa="dt-collapsible--content"
      tabindex="-1"
      appear
      v-on="collapsibleListeners"
      @after-leave="onLeaveTransitionComplete"
      @after-enter="onEnterTransitionComplete"
    >
      <!-- @slot Slot for the collapsible element that is expanded by the anchor -->
      <slot
        name="content"
      />
    </dt-collapsible-lazy-show>
  </component>
</template>

<script>
import { extractVueListeners, getUniqueString, hasSlotContent } from '@/common/utils';
import { warnDeprecatedProp } from '@/common/deprecated_prop';
import DtCollapsibleLazyShow from './CollapsibleLazyShow.vue';
import { DtButton } from '@/components/Button';
import { DtIconChevronDown, DtIconChevronRight } from '@dialpad/dialtone-icons/vue';

/**
 * A collapsible is a component consisting of an interactive anchor that toggled the expandable/collapsible element.
 * @see https://dialtone.dialpad.com/components/collapsible.html
 */
export default {
  name: 'DtCollapsible',

  components: {
    DtButton,
    DtCollapsibleLazyShow,
    DtIconChevronDown,
    DtIconChevronRight,
  },

  props: {
    /**
     * Text that is displayed on the anchor if nothing is passed in the slot.
     * Ignored if the anchor slot is used.
     */
    anchorText: {
      type: String,
      default: null,
    },

    /**
     * Controls whether the collapsible is shown. When null (default), the collapsible
     * starts expanded and toggles on click. When set to true or false, the default
     * trigger is disabled and the parent controls visibility via v-model:open.
     * @values null, true, false
     */
    open: {
      type: [Boolean, null],
      default: null,
    },

    /**
     * The id of the content wrapper.
     */
    id: {
      type: String,
      default () { return getUniqueString(); },
    },

    /**
     * HTML element type (tag name) of the root element of the component.
     */
    elementType: {
      type: String,
      default: 'div',
    },

    /**
     * HTML element type (tag name) of the content wrapper element.
     */
    contentElementType: {
      type: String,
      default: 'div',
    },

    /**
     * Additional class name for the anchor wrapper element.
     */
    anchorClass: {
      type: [String, Array, Object],
      default: null,
    },

    /**
     * Additional class name for the content wrapper element.
     */
    contentClass: {
      type: [String, Array, Object],
      default: null,
    },

    /**
     * The maximum width of the anchor and collapsible element.
     * Possible units rem|px|%|em
     */
    maxWidth: {
      type: String,
      default: null,
    },

    /**
     * The maximum height of the collapsible element.
     * Possible units rem|px|%|em
     */
    maxHeight: {
      type: String,
      default: null,
    },

    /**
     * Label on the collapsible content. Should provide this or ariaLabelledby but not both.
     */
    ariaLabel: {
      type: String,
      default: null,
    },

    /**
     * Id of the element that labels the collapsible content (aria-labelledby). Defaults to the anchor element.
     * Should provide this or ariaLabel but not both.
     */
    ariaLabelledby: {
      type: String,
      default: null,
    },

    /**
     * Id of the element that labels the collapsible content.
     * @deprecated Use ariaLabelledby (aria-labelledby). Removed in the next major version.
     */
    ariaLabelledBy: {
      type: String,
      default: null,
    },
  },

  emits: [
    /**
     * Event fired to sync the open prop with the parent component
     * @event update:open
     */
    'update:open',

    /**
     * Event fired when the content is shown or hidden
     *
     * @event opened
     * @type {Boolean}
     */
    'opened',
  ],

  data () {
    return {
      isOpen: true,
    };
  },

  computed: {
    resolvedAriaLabelledby () {
      return this.ariaLabelledby ?? this.ariaLabelledBy;
    },

    labelledBy () {
      // aria-labelledby should be set only if aria-labelledby is passed as a prop, or if
      // there is no aria-label and the labelledby should point to the anchor
      // undefined, not false: Vue renders a false attribute as the string "false".
      if (this.resolvedAriaLabelledby) return this.resolvedAriaLabelledby;
      return this.ariaLabel ? undefined : getUniqueString('DtCollapsible__anchor');
    },

    // The anchor's id only when the region is labelled by the anchor.
    anchorId () {
      return this.resolvedAriaLabelledby ? undefined : this.labelledBy;
    },

    collapsibleListeners () {
      return extractVueListeners(this.$attrs);
    },
  },

  watch: {
    open: {
      handler: function (open) {
        if (open !== null) {
          this.isOpen = open;
        }
      },

      immediate: true,
    },
  },

  created () {
    this.validateProperAnchor();
    warnDeprecatedProp('DtCollapsible', this.$.vnode.props, 'ariaLabelledBy', 'ariaLabelledby');
  },

  beforeUnmount () {
    this._isUnmounting = true;
    // Prevent transition callbacks from calling into dead lifecycle methods
    // after this component is torn down (DP-185811).
  },

  methods: {
    onLeaveTransitionComplete () {
      if (this._isUnmounting) return;
      this.$emit('opened', false);
      if (this.open !== null) {
        this.$emit('update:open', false);
      }
    },

    onEnterTransitionComplete () {
      if (this._isUnmounting) return;
      this.$emit('opened', true, this.$refs.content);
      if (this.open !== null) {
        this.$emit('update:open', true);
      }
    },

    defaultToggleOpen () {
      if (this.open === null) {
        this.toggleOpen();
      }
    },

    toggleOpen () {
      this.isOpen = !this.isOpen;
    },

    validateProperAnchor () {
      if (!this.anchorText && !hasSlotContent(this.$slots.anchor)) {
        console.error('anchor text and anchor slot content cannot both be falsy');
      }
    },
  },
};
</script>
