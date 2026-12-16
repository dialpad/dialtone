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
  },
};
</script>
