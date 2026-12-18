<template>
  <dt-combobox
    ref="combobox"
    :loading="loading"
    :label="label"
    :show-label="showLabel"
    :size="size"
    :description="description"
    :empty-list="emptyList"
    :empty-state-message="emptyStateMessage"
    :show-list="isListShown"
    :on-beginning-of-list="onBeginningOfList"
    :on-end-of-list="onEndOfList"
    :list-rendered-outside="true"
    :list-id="listId"
    data-qa="dt-combobox"
    v-bind="comboboxListeners"
  >
    <template
      #input="{ inputProps }"
    >
      <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
      <div
        :id="externalAnchor"
        ref="input"
        @focusin="onFocusIn"
        @keydown.tab.exact="onInputTab"
        @keydown.up="openOnArrowKeyPress($event)"
        @keydown.down="openOnArrowKeyPress($event)"
      >
        <slot
          name="input"
          :input-props="inputProps"
          :on-input="handleDisplayList"
        />
      </div>
    </template>
    <template #list="{ opened, listProps, clearHighlightIndex }">
      <dt-popover
        ref="popover"
        v-model:open="isListShown"
        :close-on-click="false"
        :max-height="maxHeight"
        :max-width="maxWidth"
        :offset="popoverOffset"
        :sticky="popoverSticky"
        :content-mode="contentMode"
        placement="bottom-start"
        initial-focus-element="none"
        padding="none"
        role="listbox"
        :external-anchor="externalAnchor"
        :content-width="contentWidth"
        :content-appear="true"
        :content-tabindex="null"
        :modal="false"
        :auto-focus="false"
        :append-to="appendTo"
        :dialog-class="dialogClass"
        :transition="transition"
        @opened="opened"
      >
        <template
          v-if="hasSlotContent($slots.header)"
          #headerContent
        >
          <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- only routes Tab -->
          <div
            ref="header"
            :class="headerClass"
            @keydown.tab="onPopoverActionTab"
          >
            <slot name="header" />
          </div>
        </template>

        <template #content>
          <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
          <div
            ref="listWrapper"
            :class="[
              'd-combobox-with-popover__list',
              DROPDOWN_PADDING_CLASSES[padding],
              listClass,
            ]"
            @mouseleave="clearHighlightIndex"
            @focusout="clearHighlightIndex"
          >
            <combobox-loading-list
              v-if="loading"
              v-bind="listProps"
            />
            <combobox-empty-list
              v-else-if="emptyList && emptyStateMessage"
              v-bind="listProps"
              :message="emptyStateMessage"
            />
            <slot
              v-else
              name="list"
              :list-props="listProps"
            />
          </div>
        </template>

        <template
          v-if="hasSlotContent($slots.footer)"
          #footerContent
        >
          <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- only routes Tab -->
          <div
            ref="footer"
            :class="footerClass"
            @keydown.tab="onPopoverActionTab"
          >
            <slot name="footer" />
          </div>
        </template>
      </dt-popover>
    </template>
  </dt-combobox>
</template>

<script>
import ComboboxLoadingList from '@/components/Combobox/ComboboxLoadingList.vue';
import ComboboxEmptyList from '@/components/Combobox/ComboboxEmptyList.vue';
import { DtCombobox, COMBOBOX_LABEL_SIZES } from '@/components/Combobox';
import { DtPopover, POPOVER_APPEND_TO_VALUES, POPOVER_CONTENT_WIDTHS } from '@/components/Popover';
import { getUniqueString, hasSlotContent } from '@/common/utils';
import { COMPONENT_SIZES, HTML_ELEMENT_TYPE } from '@/common/constants';
import { ordinalSizeValidator } from '@/common/validators';
import { DROPDOWN_PADDING_CLASSES } from '@/components/Dropdown';
import { CONTENT_MODE_PROP } from '@/common/mode_constants';
import ModalMixin from '@/common/mixins/modal';

export default {
  name: 'DtComboboxWithPopover',

  components: {
    DtCombobox,
    DtPopover,
    ComboboxLoadingList,
    ComboboxEmptyList,
  },

  mixins: [ModalMixin],

  props: {
    /**
     * Applies a color mode to the positioned content element.
     * @values light, dark, invert
     * @default null
     */
    contentMode: CONTENT_MODE_PROP,

    /**
     * String to use for the input label.
     */
    label: {
      type: String,
      required: true,
    },

    /**
     * Determines visibility of input label.
     * @values true, false
     */
    showLabel: {
      type: Boolean,
      default: true,
    },

    /**
     * Size of the input.
     * @values 100, 200, 300, 400, 500
     */
    size: {
      type: [String, Number],
      default: null,
      validator: (t) => t === null
        || Object.values(COMBOBOX_LABEL_SIZES).includes(t)
        || ordinalSizeValidator(COMPONENT_SIZES)(t),
    },

    /**
     * Description for the input
     */
    description: {
      type: String,
      default: '',
    },

    /**
     * Determines when to show the list element and also controls the aria-expanded attribute.
     * Leaving this null will have the combobox trigger on input focus by default.
     * If you set this value, the default trigger behavior will be disabled and you can
     * control it as you need.
     */
    showList: {
      type: Boolean,
      default: null,
    },

    /**
     * Sets an ID on the list element of the component. Used by several aria attributes
     * as well as when deriving the IDs for each item.
     */
    listId: {
      type: String,
      default () { return getUniqueString(); },
    },

    /**
     * Additional class for the wrapper list element.
     */
    listClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class for the header wrapper element.
     */
    headerClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class for the footer wrapper element.
     */
    footerClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class for the popover dialog element.
     */
    dialogClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * A method that will be called when the selection goes past the beginning of the list.
     */
    onBeginningOfList: {
      type: Function,
      default: null,
    },

    /**
     * A method that will be called when the selection goes past the end of the list.
     */
    onEndOfList: {
      type: Function,
      default: null,
    },

    /**
     * Determines maximum height for the popover before overflow.
     * Possible units rem|px|em
     */
    maxHeight: {
      type: String,
      default: '',
    },

    /**
     * Determines maximum width for the popover before overflow.
     * Possible units rem|px|%|em
     */
    maxWidth: {
      type: String,
      default: '',
    },

    /**
     * Vertical padding size around the list element.
     */
    padding: {
      type: String,
      default: 'small',
      validator: (padding) => {
        return Object.keys(DROPDOWN_PADDING_CLASSES).some((item) => item === padding);
      },
    },

    /**
     * Width configuration for the popover content. When its value is 'anchor',
     * the popover content will have the same width as the anchor.
     */
    contentWidth: {
      type: String,
      default: null,
      validator: contentWidth => POPOVER_CONTENT_WIDTHS.includes(contentWidth),
    },

    /**
     * If the list should be shown by pressing up or down arrow key on the input element.
     * This can be set when not passing showList prop.
     */
    openWithArrowKeys: {
      type: Boolean,
      default: false,
    },

    /**
     *  Displaces the popover content box from its anchor element
     *  by the specified number of pixels.
     */
    popoverOffset: {
      type: Array,
      default: () => [0, 4],
    },

    /**
     * If the popover sticks to the input.
     */
    popoverSticky: {
      type: [Boolean, String],
      default: false,
    },

    /**
     * Displays the list when the combobox is focused, before the user has typed anything.
     * When this is enabled the list will not close after selection.
     */
    hasSuggestionList: {
      type: Boolean,
      default: true,
    },

    /**
     * Determines when to show the skeletons and also controls aria-busy attribute.
     */
    loading: {
      type: Boolean,
      default: false,
    },

    /**
     * Sets the list to an empty state, and displays the message from prop `emptyStateMessage`.
     */
    emptyList: {
      type: Boolean,
      default: false,
    },

    /**
     * Message to show when the list is empty
     */
    emptyStateMessage: {
      type: String,
      default: '',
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
     * Named transition when the content display is toggled.
     * @see DtLazyShow
     */
    transition: {
      type: String,
      default: 'fade',
    },
  },

  emits: [
    /**
     * Event fired when item selected
     *
     * @event select
     * @type {Number}
     */
    'select',

    /**
     * Event fired when 'escape' key is pressed
     *
     * @event escape
     */
    'escape',

    /**
     * Event fired when an item is highlighted
     *
     * @event highlight
     * @type {Number}
     */
    'highlight',

    /**
     * Emitted when items are shown or hidden
     *
     * @event opened
     * @type {Boolean | Array}
     */
    'opened',
  ],

  data () {
    return {
      DROPDOWN_PADDING_CLASSES,
      isListShown: false,
      isInputFocused: false,
      isListFocused: false,
      externalAnchor: getUniqueString(),
      hasSlotContent,
    };
  },

  computed: {
    comboboxListeners () {
      return {
        ...this.$attrs,

        onSelect: this.onSelect,

        onEscape: this.onEscape,

        onHighlight: this.onHighlight,
      };
    },
  },

  watch: {
    showList: {
      handler: function (show) {
        if (show !== null) {
          this.isListShown = show;
        }
      },

      immediate: true,
    },

    isListShown (val) {
      if (val) {
        this.addOutsideListeners();
      } else {
        this.removeOutsideListeners();
      }
      this.onOpened(val);
    },
  },

  beforeUnmount () {
    this.removeOutsideListeners();
  },

  methods: {
    handleDisplayList (value) {
      if (!this.hasSuggestionList && value) { this.showComboboxList(); }
      if (!this.hasSuggestionList && !value) { this.closeComboboxList(); }
    },

    showComboboxList () {
      if (this.showList != null) { return; }
      this.isListShown = true;
    },

    closeComboboxList () {
      if (this.showList != null) { return; }
      this.isListShown = false;
    },

    onSelect (highlightIndex) {
      if (this.loading) return;

      this.$emit('select', highlightIndex);
      if (!this.hasSuggestionList) {
        // we don't display the list before the user has typed anything
        this.closeComboboxList();
      }
    },

    onEscape () {
      this.$emit('escape');
      this.closeComboboxList();
    },

    onHighlight (highlightIndex) {
      if (this.loading) return;

      this.$emit('highlight', highlightIndex);
    },

    onOpened (opened) {
      this.$emit('opened', opened);
    },

    onFocusIn (e) {
      if (this.hasSuggestionList && e && this.$refs.input?.querySelector('input') === e.target) {
        // only trigger if we show suggestion list when focused, and
        // it's the input specifically that was focused
        this.showComboboxList();
      }
    },

    // A click outside closes the list, and so does focus landing outside: Tab, Shift+Tab or
    // a programmatic focus(). Focus moving into the teleported popover stays inside.
    addOutsideListeners () {
      window.addEventListener('mousedown', this.onOutsideInteraction);
      window.addEventListener('focusin', this.onOutsideInteraction);
    },

    removeOutsideListeners () {
      window.removeEventListener('mousedown', this.onOutsideInteraction);
      window.removeEventListener('focusin', this.onOutsideInteraction);
    },

    onOutsideInteraction (e) {
      // Check if the focus change was to another target within the combobox component
      const popoverEl = this.$refs.popover?.tip?.popper;
      const comboboxEl = this.$refs.input;

      if (e.composedPath()?.some(el => [popoverEl, comboboxEl].includes(el))) return;

      // If outside the combobox then close
      this.closeComboboxList();
    },

    getInputElement () {
      return this.$refs.input?.querySelector('input');
    },

    // Header and footer controls render in the popover, which is appended elsewhere in the
    // page (the body by default), so the browser's Tab order would skip them.
    getPopoverActions () {
      return [this.$refs.header, this.$refs.footer]
        .filter(Boolean)
        .flatMap(el => this._getFocusableElements(el));
    },

    // The first tabbable element after the input in page order, outside the popover.
    getNextTabbableAfterInput () {
      const popoverEl = this.$refs.popover?.tip?.popper;
      const inputWrapper = this.$refs.input;
      return this._getFocusableElements(document.body).find(el =>
        !popoverEl?.contains(el) &&
        !inputWrapper.contains(el) &&
        (inputWrapper.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
      );
    },

    onInputTab (e) {
      if (!this.isListShown || e.target !== this.getInputElement()) return;
      const [firstAction] = this.getPopoverActions();
      if (!firstAction) return;
      e.preventDefault();
      firstAction.focus();
    },

    onPopoverActionTab (e) {
      const actions = this.getPopoverActions();
      if (e.shiftKey && e.target === actions[0]) {
        e.preventDefault();
        this.getInputElement()?.focus();
      } else if (!e.shiftKey && e.target === actions[actions.length - 1]) {
        const next = this.getNextTabbableAfterInput();
        if (!next) {
          // Nothing follows the input: let the browser move focus on and close the list.
          this.closeComboboxList();
          return;
        }
        e.preventDefault();
        next.focus();
      }
    },

    openOnArrowKeyPress () {
      if (this.showList !== null || this.isListShown || !this.openWithArrowKeys) { return; }

      this.showComboboxList();
    },
  },
};
</script>
