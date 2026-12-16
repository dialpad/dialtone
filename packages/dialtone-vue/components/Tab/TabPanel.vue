<template>
  <div
    v-show="!hidePanel"
    :id="`dt-panel-${id}`"
    role="tabpanel"
    :tabindex="isFirstElementFocusable ? -1 : 0"
    :aria-labelledby="`dt-tab-${tabId}`"
    :aria-hidden="`${hidePanel}`"
    :class="tabPanelClass"
    data-qa="dt-tab-panel"
  >
    <!-- @slot Default slot for Tab Panel -->
    <slot />
  </div>
</template>

<script>
import { returnFirstEl } from '@/common/utils';
import { getTabbableElements, getFirstFocusCandidate } from '@/directives/focustrap_directive/focustrap_utils';
import legacyModalFocus from '@/common/mixins/modal';

/**
 * Tabs allow users to navigation between grouped content in different views while within the same page context.
 * @see https://dialtone.dialpad.com/components/tabs.html
 */
export default {
  name: 'DtTabPanel',

  inject: ['groupContext'],

  props: {
    /**
     * Id of the panel
     */
    id: {
      type: String,
      required: true,
    },

    /**
     * Id of the associated tab
     */
    tabId: {
      type: String,
      required: true,
    },

    /**
    * If true, hides the tab content
     * @values true, false
    */
    hidden: {
      type: Boolean,
      default: false,
    },

    /**
     * Used to customize the tab element
     */
    tabPanelClass: {
      type: [String, Array, Object],
      default: '',
    },
  },

  data () {
    return {
      isFirstElementFocusable: false,
    };
  },

  computed: {
    hidePanel () {
      return this.groupContext.selected !== this.id || this.hidden;
    },
  },

  async mounted () {
    await this.$nextTick();
    const firstFocusableElement = getFirstFocusCandidate(
      getTabbableElements(returnFirstEl(this.$el), { includeNegativeTabIndex: true }),
    );

    if (!firstFocusableElement) {
      this.isFirstElementFocusable = false;
    } else {
      // If the first focusable element isn't the first element in the panel,
      // then we need to set the panel tabindex to 0.
      // See notes in https://www.w3.org/WAI/ARIA/apg/patterns/tabpanel/
      this.isFirstElementFocusable = this.isFirstElementOfPanel(firstFocusableElement);
    }
  },

  methods: {
    isFirstElementOfPanel (element) {
      let current = element;
      let isFirstElement = true;

      while (current) {
        if (current.previousElementSibling !== null) {
          isFirstElement = false;
          break;
        }
        current = current.parentNode !== returnFirstEl(this.$el) ? current.parentNode : null;
      }

      return isFirstElement;
    },

    /**
     * get the first focusable element in your component, includes tabindex="-1".
     * @param {object} el - optional - ref of dom element to trap focus on.
     *  will default to the root node of the vue component
     * @deprecated Use the v-dt-focustrap directive, or getTabbableElements and getFirstFocusCandidate
     *  from focustrap_utils, instead. Will be removed in the next major version.
     */
    async getFirstFocusableElement (el) {
      return legacyModalFocus.methods.getFirstFocusableElement.call(this, el);
    },

    /**
     * set focus to the first focusable element in your component, includes tabindex="-1".
     * @param {object} el - optional - ref of dom element to trap focus on.
     *  will default to the root node of the vue component
     * @deprecated Use the v-dt-focustrap directive, or getTabbableElements and getFirstFocusCandidate
     *  from focustrap_utils, instead. Will be removed in the next major version.
     */
    async focusFirstElement (el = this.$el) {
      return legacyModalFocus.methods.focusFirstElement.call(this, el);
    },

    /**
     * set focus to the element matching the selector, or to the first focusable element if none matches.
     * @param {string} elementId - selector of the element to focus, for example "#my-id".
     * @deprecated Use the v-dt-focustrap directive, or getTabbableElements and getFirstFocusCandidate
     *  from focustrap_utils, instead. Will be removed in the next major version.
     */
    async focusElementById (elementId) {
      return legacyModalFocus.methods.focusElementById.call(this, elementId);
    },

    /**
     * internal use only.
     *
     * @param focusableElements - list of focusable elements
     * @returns {*} - first DOM element that is focusable.
     * @private
     * @deprecated Use the v-dt-focustrap directive, or getTabbableElements and getFirstFocusCandidate
     *  from focustrap_utils, instead. Will be removed in the next major version.
     */
    _getFirstFocusElement (focusableElements) {
      return legacyModalFocus.methods._getFirstFocusElement.call(this, focusableElements);
    },

    /**
     * internal use only.
     *
     * gets all the focusable elements within the component.
     *
     * @param {object} el - the root dom element to find focusable elements in.
     * @param {boolean} includeNegativeTabIndex - will include tabindex="-1" in the list of focusable elements.
     * @deprecated Use the v-dt-focustrap directive, or getTabbableElements and getFirstFocusCandidate
     *  from focustrap_utils, instead. Will be removed in the next major version.
     */
    _getFocusableElements (el = this.$el, includeNegativeTabIndex = false) {
      return legacyModalFocus.methods._getFocusableElements.call(this, el, includeNegativeTabIndex);
    },

    /**
     * tabs to the next element contained within your component, does not include tabindex="-1".
     * @param {object} e - keypress event
     * @param {object} el - optional - ref of dom element to trap focus on.
     *  will default to the root node of the vue component
     * @deprecated Use the v-dt-focustrap directive, or getTabbableElements and getFirstFocusCandidate
     *  from focustrap_utils, instead. Will be removed in the next major version.
     */
    focusTrappedTabPress (e, el) {
      return legacyModalFocus.methods.focusTrappedTabPress.call(this, e, el);
    },
  },
};
</script>
