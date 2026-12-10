<!-- eslint-disable vue/no-static-inline-styles -->
<template>
  <dt-combobox-with-popover
    ref="comboboxWithPopover"
    :label="label"
    :show-list="showList"
    :max-height="listMaxHeight"
    :max-width="listMaxWidth"
    :popover-offset="popoverOffset"
    :has-suggestion-list="hasSuggestionList"
    content-width="anchor"
    :append-to="appendTo"
    :dialog-class="dialogClass"
    :transition="transition"
    v-bind="extractNonListeners($attrs)"
    @select="onComboboxSelect"
    @highlight="comboboxHighlight"
  >
    <template #input="{ onInput }">
      <!-- Pointer only: keyboard users already reach the text box and chips with Tab. -->
      <!-- eslint-disable vuejs-accessibility/click-events-have-key-events -->
      <!-- eslint-disable vuejs-accessibility/no-static-element-interactions -->
      <span
        class="d-combobox-multi-select__input-wrapper"
        @focusin="handleInputFocusIn"
        @focusout="handleInputFocusOut"
        @mousedown="onFieldMousedown"
        @click="onFieldClick"
      >
        <!-- eslint-enable vuejs-accessibility/click-events-have-key-events -->
        <!-- eslint-enable vuejs-accessibility/no-static-element-interactions -->
        <dt-input
          ref="input"
          v-model="value"
          class="d-combobox-multi-select__input"
          :input-class="[
            inputClass, {
              'd-combobox-multi-select__input--hidden': hideInputText,
            }]"
          :input-wrapper-class="fieldClass"
          :style="inputStyle"
          :disabled="disabled"
          :aria-label="label"
          :aria-invalid="ariaInvalid"
          :aria-describedby="ariaDescribedBy"
          :label="showLabel ? label : ''"
          :description="description"
          :placeholder="inputPlaceHolder"
          :show-messages="showInputMessages"
          :messages="inputMessages"
          :size="size"
          v-bind="inputListeners"
          @update:model-value="onInput"
        >
          <template
            v-if="selectedItems.length"
            #leading
          >
            <span
              ref="chipsWrapper"
              class="d-combobox-multi-select__chip-wrapper"
            >
              <template
                v-for="(item, index) in selectedItems"
                :key="`${index}-${item}`"
              >
                <!--
                  @slot Each selected item's chip. Bind the chipProps slot prop onto one DtChip.
                  @binding {string} item The selected item.
                  @binding {number} index The item's position in selectedItems.
                  @binding {object} chipProps Props and listeners the chip needs for removal and keyboard movement.
                  @binding {number} size The chip size that matches the field size.
                  @binding {boolean} disabled Whether the combobox is disabled.
                  @binding {string} removeLabel The remove button's accessible name for this item.
                  @binding {function} remove Removes the item. Does nothing while the combobox is disabled.
                -->
                <slot
                  name="chip"
                  :item="item"
                  :index="index"
                  :chip-props="getChipBindings(item)"
                  :size="chipSize"
                  :disabled="disabled"
                  :remove-label="removeItemLabel(item)"
                  :remove="() => onChipRemove(item)"
                >
                  <dt-chip v-bind="getDefaultChipBindings(item)">
                    {{ item }}
                  </dt-chip>
                </slot>
              </template>
            </span>
          </template>
        </dt-input>

        <dt-validation-messages
          :id="messagesId"
          :validation-messages="maxSelectedMessage"
          :show-messages="showValidationMessages"
        />
      </span>
    </template>

    <!-- @slot slot for popover header -->
    <template
      v-if="hasSlotContent($slots.header)"
      #header
    >
      <div
        ref="header"
        :class="headerClass"
      >
        <slot name="header" />
      </div>
    </template>

    <!-- @slot slot for popover list -->
    <template #list>
      <div
        ref="list"
        :class="['d-combobox-multi-select__list', listClass]"
        @mousedown.prevent
      >
        <slot
          v-if="!loading"
          name="list"
        />
        <div
          v-else
          class="d-combobox-multi-select__list--loading"
        >
          {{ loadingMessage }}
        </div>
      </div>
    </template>

    <!-- @slot slot for popover footer -->
    <template
      v-if="hasSlotContent($slots.footer)"
      #footer
    >
      <div
        ref="footer"
        :class="footerClass"
      >
        <slot name="footer" />
      </div>
    </template>
  </dt-combobox-with-popover>
</template>

<script>
/* eslint-disable max-lines */
import { camelize, mergeProps } from 'vue';
import DtComboboxWithPopover from '@/components/ComboboxWithPopover/ComboboxWithPopover.vue';
import DtInput from '@/components/Input/Input.vue';
import { INPUT_STATE_CLASSES } from '@/components/Input/InputConstants';
import DtChip from '@/components/Chip/Chip.vue';
import DtValidationMessages from '@/components/ValidationMessages/ValidationMessages.vue';
import { validationMessageValidator, ordinalSizeValidator } from '@/common/validators';
import {
  extractVueListeners,
  extractNonListeners,
  formatMessages,
  hasSlotContent,
  getUniqueString,
  getValidationState,
} from '@/common/utils';
import { HTML_ELEMENT_TYPE } from '@/common/constants';
import {
  POPOVER_APPEND_TO_VALUES,
} from '@/components/Popover/PopoverConstants';
import {
  CHIP_SIZES,
} from './ComboboxMultiSelectConstants';
import { VALIDATION_MESSAGE_TYPES } from '@/common/constants';
import { DialtoneLocalization } from '@/localization';

export default {
  name: 'DtComboboxMultiSelect',

  components: {
    DtComboboxWithPopover,
    DtInput,
    DtChip,
    DtValidationMessages,
  },

  inheritAttrs: false,

  props: {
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
     * Description for the input
     */
    description: {
      type: String,
      default: '',
    },

    /**
     * Input placeholder
     */
    placeholder: {
      type: String,
      default: 'Select one or start typing',
    },

    /**
     * Input validation messages
     */
    inputMessages: {
      type: Array,
      default: () => [],
      validator: inputMessages => {
        return validationMessageValidator(inputMessages);
      },
    },

    /**
     * Show input validation message
     */
    showInputMessages: {
      type: Boolean,
      default: true,
    },

    // @TODO: https://dialpad.atlassian.net/browse/DP-52324
    // type: {
    //   type: String,
    //   values: ['input', 'select'],
    //   default: 'select',
    // },

    /**
     * Determines if the list is loading
     */
    loading: {
      type: Boolean,
      default: false,
    },

    /**
     * The message when the list is loading
     */
    loadingMessage: {
      type: String,
      default: 'loading...',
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
     * Determines maximum height for the popover before overflow.
     * Possible units rem|px|em
     */
    listMaxHeight: {
      type: String,
      default: '300px',
    },

    /**
     * The selected items
     */
    selectedItems: {
      type: Array,
      default: function () { return []; },
    },

    /**
     * Would be the maximum number of selections you can make. 0 is unlimited
     */
    maxSelected: {
      type: Number,
      default: 0,
    },

    /**
     * Max select message when the max selections is exceeded with the structure:
     * `[{"message": string, "type": VALIDATION_MESSAGE_TYPES }]`
     */
    maxSelectedMessage: {
      type: Array,
      default: function () { return []; },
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
     * Size of the chip.
     * @values 100, 200, 300
     */
    size: {
      type: [String, Number],
      default: 300,
      validator: ordinalSizeValidator(CHIP_SIZES),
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

    /**
     * Determines whether the combobox should collapse to a single when losing focus.
     * @type {boolean}
     */
    collapseOnFocusOut: {
      type: Boolean,
      default: false,
    },

    /**
     * Determines maximum width for the popover before overflow.
     * Possible units rem|px|em
     */
    listMaxWidth: {
      type: String,
      default: '',
    },

    /**
     * Minimum width (in px) the text box keeps after the last chip.
     * When less room is left, the text box moves to a new row.
     * Defaults to the dt-layout-50 token (32px).
     */
    reservedRightSpace: {
      type: Number,
      default: null,
    },

    /**
     * Determines the maximum width of a single chip. If the text within this chip exceeds the value
     * it will be truncated with ellipses.
     * Possible units rem|px|em
     */
    chipMaxWidth: {
      type: String,
      default: '',
    },

    /**
     * Props applied to every selected item's DtChip, for example `{ variant: 'people' }`.
     * Accepts any DtChip prop except `id` and `ariaLabel`, and drops an `aria-labelledby` attribute.
     * The combobox keeps control of `interactive`, `showClose`, `size`, `disabled` and the remove
     * button label. Not applied to chips rendered through the chip slot.
     */
    chipProps: {
      type: Object,
      default: () => ({}),
    },

    /**
     * Additional class name for the input element.
     * Can accept String, Object, and Array, i.e. has the
     * same API as Vue's built-in handling of the class attribute.
     */
    inputClass: {
      type: [String, Object, Array],
      default: '',
    },

    /**
     * Additional class name for the input wrapper element.
     * Can accept all of String, Object, and Array, i.e. has the
     * same api as Vue's built-in handling of the class attribute.
     */
    inputWrapperClass: {
      type: [String, Object, Array],
      default: '',
    },

    /**
     * When true, disables the underlying input.
     */
    disabled: {
      type: Boolean,
      default: false,
    },

    /**
     * Additional class name for the header wrapper element.
     */
    headerClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class name for the footer wrapper element.
     */
    footerClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class name for the list wrapper element.
     */
    listClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Additional class for the popover dialog element.
     */
    dialogClass: {
      type: [String, Object, Array],
      default: '',
    },
  },

  emits: [
    /**
     * Event fired to sync the modelValue prop with the parent component
     *
     * @event update:modelValue
     * @type {String}
     */
    'update:modelValue',

    /**
     * Event fired when item selected
     *
     * @event select
     * @type {Number}
     */
    'select',

    /**
     * Event fired when item removed
     *
     * @event remove
     * @type {String}
     */
    'remove',

    /**
     * Event fired when max selected items limit is reached
     *
     * @event max-selected
     * @type {Object}
     */
    'max-selected',

    /**
     * Native keydown event fired when a key is pressed in the text input.
     * For the common Escape and Enter cases, listen to `escape` / `enter` instead.
     *
     * @event keydown
     * @type {KeyboardEvent}
     */
    'keydown',

    /**
     * Fired when focus enters the field, on the text box or a chip, from outside it.
     * Moving between the text box and a chip fires nothing.
     *
     * @event focus
     * @type {FocusEvent}
     */
    'focus',

    /**
     * Native keydown event fired when a key is pressed while a chip is focused.
     *
     * @event chip-keydown
     * @type {KeyboardEvent}
     */
    'chip-keydown',

    /**
     * Fired when Escape is pressed in the text input.
     * Not fired when a chip is focused.
     *
     * @event escape
     * @type {KeyboardEvent}
     */
    'escape',

    /**
     * Fired when Enter is pressed in the text input.
     * Not fired when a chip is focused.
     *
     * @event enter
     * @type {KeyboardEvent}
     */
    'enter',

    /**
     * Event fired when combobox item is highlighted
     *
     * @event combobox-highlight
     * @type {Object}
     */
    'combobox-highlight',
  ],

  data () {
    return {
      value: '',
      popoverOffset: [0, 4],
      showValidationMessages: false,
      CHIP_SIZES,
      i18n: new DialtoneLocalization(),
      hasSlotContent,
      inputFocused: false,
      hideInputText: false,
      messagesId: getUniqueString(),
    };
  },

  computed: {
    inputPlaceHolder () {
      return this.selectedItems?.length > 0 ? '' : this.placeholder;
    },

    // An id or accessible name would repeat on every chip, so they are left out: each chip
    // is named by its item.
    sharedChipProps () {
      const rest = { ...this.chipProps };
      delete rest.id;
      delete rest.ariaLabel;
      delete rest['aria-label'];
      delete rest.ariaLabelledby;
      delete rest['aria-labelledby'];
      return rest;
    },

    chipSize () {
      return CHIP_SIZES[String(this.size)];
    },

    inputListeners () {
      return {
        ...extractVueListeners(this.$attrs),
        onInput: event => {
          this.$emit('update:modelValue', event);
          if (this.hasSuggestionList) {
            this.showComboboxList();
          }
        },

        onKeydown: event => {
          if (this.disabled) return;
          this.onInputKeyDown(event);
          this.$emit('keydown', event);
          // Use event.key (not event.code) so NumpadEnter normalizes to 'Enter'
          // and consumers don't have to special-case the numpad.
          const key = event.key?.toLowerCase();
          if (key === 'escape') {
            this.$emit('escape', event);
          } else if (key === 'enter') {
            this.$emit('enter', event);
          }
        },

        onClick: () => {
          if (this.hasSuggestionList) {
            this.showComboboxList();
          }
        },
      };
    },

    ariaInvalid () {
      return getValidationState(this.maxSelectedMessage) === VALIDATION_MESSAGE_TYPES.CRITICAL ? 'true' : undefined;
    },

    // Unset, the CSS falls back to its token default.
    inputStyle () {
      if (this.reservedRightSpace == null) return null;
      return { '--combobox-multi-select-input-min-inline-size': `${this.reservedRightSpace}px` };
    },

    // DtInput's box. Chips and the text share one wrapping row inside it.
    fieldClass () {
      return [
        'd-combobox-multi-select__field',
        // DtInput adds a border class for its own messages, and the later class in input.less
        // wins, so the field takes the most severe state of both shown lists.
        this.showValidationMessages && INPUT_STATE_CLASSES[getValidationState([
          ...(this.showInputMessages ? formatMessages(this.inputMessages) : []),
          ...formatMessages(this.maxSelectedMessage),
        ])],
        {
          'd-combobox-multi-select__field--collapsed': this.collapseOnFocusOut && !this.inputFocused,
        },
        this.inputWrapperClass,
      ];
    },

    ariaDescribedBy () {
      return this.showValidationMessages && this.maxSelectedMessage.length > 0 ? this.messagesId : undefined;
    },
  },

  watch: {
    selectedItems: {
      deep: true,
      handler () {
        this.checkMaxSelected();
      },
    },
  },

  mounted () {
    this.checkMaxSelected();
  },

  methods: {
    // String() so Fluent reads a numeric item as written, not as a formatted number.
    removeItemLabel (item) {
      return this.i18n.$t('DIALTONE_COMBOBOX_MULTI_SELECT_REMOVE_ITEM_LABEL', { item: String(item) });
    },

    // What the combobox needs on every chip: removal, keyboard movement, size and layout classes.
    // The chip slot gets only this; the consumer owns the rest of a slotted chip.
    getChipBindings (item) {
      return {
        interactive: true,
        showClose: true,
        removeButtonAriaLabel: this.removeItemLabel(item),
        labelClass: 'd-chip__label--focus-always',
        class: [
          'd-combobox-multi-select__chip',
          { 'd-combobox-multi-select__chip--truncate': !!this.chipMaxWidth },
        ],

        // An empty maxWidth would override the consumer's in the merge, so leave style unset without chipMaxWidth.
        style: this.chipMaxWidth ? { maxWidth: this.chipMaxWidth } : undefined,
        size: this.chipSize,
        disabled: this.disabled,
        onKeydown: event => {
          if (this.disabled) return;
          this.onChipKeyDown(event);
          this.$emit('chip-keydown', event);
        },

        onClose: () => this.onChipRemove(item),
      };
    },

    // The default chip: chipProps first, so class, style and listeners merge and ours win.
    getDefaultChipBindings (item) {
      const own = this.getChipBindings(item);
      const bindings = mergeProps(this.sharedChipProps, own);
      // Vue applies a prop's spellings in key order, so a kebab-case copy could override ours.
      for (const key of Object.keys(bindings)) {
        if (key.includes('-') && camelize(key) in own) delete bindings[key];
      }
      const labelClass = this.chipProps?.labelClass ?? this.chipProps?.['label-class'];
      bindings.labelClass = [labelClass, 'd-chip__label--focus-always'];
      return bindings;
    },

    extractNonListeners,
    comboboxHighlight (highlightIndex) {
      this.$emit('combobox-highlight', highlightIndex);
    },

    onChipRemove (item) {
      if (this.disabled) return;
      this.$emit('remove', item);
      this.$refs.input?.focus();
    },

    onComboboxSelect (i) {
      if (this.loading) return;
      this.value = '';
      this.$emit('select', i);
    },

    showComboboxList () {
      if (this.showList != null) { return; }
      this.$refs.comboboxWithPopover?.showComboboxList();
    },

    closeComboboxList () {
      if (this.showList != null) { return; }
      this.$refs.comboboxWithPopover?.closeComboboxList();
    },

    getChips () {
      if (!this.selectedItems.length || !this.$refs.chipsWrapper) return null;
      // The wrapper's children are the chips in selectedItems order. Template refs do not keep
      // that order after updates, and a chip rendered through the chip slot has no ref.
      return Array.from(this.$refs.chipsWrapper.children);
    },

    getChipButtons () {
      const chips = this.getChips();
      return chips && chips.map(chip => chip.querySelector('button'));
    },

    getLastChipButton () {
      const chipButtons = this.getChipButtons();
      return chipButtons && chipButtons[chipButtons.length - 1];
    },

    onChipKeyDown (event) {
      const key = event.code?.toLowerCase();
      if (key === 'arrowleft') {
        // Move to the previous chip
        this.navigateBetweenChips(event.target, true);
      } else if (key === 'arrowright') {
        if (event.target === this.getLastChipButton()) {
          // Move to the input if it's the last chip
          this.moveFromChipToInput();
        } else {
          // Move to the next chip
          this.navigateBetweenChips(event.target, false);
        }
      }
    },

    onInputKeyDown (event) {
      const key = event.key?.toLowerCase();
      // If the cursor is at the start of the text,
      // press 'backspace' or 'left' focuses the last chip
      if (this.selectedItems.length > 0 && event.target.selectionStart === 0) {
        // if there is selected text, do not focus the last chip
        if (event.target.selectionEnd !== event.target.selectionStart) {
          return;
        }
        if (key === 'backspace' || key === 'arrowleft') {
          this.moveFromInputToChip();
        }
      }
    },

    moveFromInputToChip () {
      this.getLastChipButton()?.focus();
      this.$refs.input?.blur();
      this.closeComboboxList();
    },

    // Focus alone moves focus: an explicit blur() first would fire focusout with no
    // relatedTarget, and DtInput would emit blur while focus stays in the field.
    moveFromChipToInput () {
      this.$refs.input?.focus();
      this.showComboboxList();
    },

    navigateBetweenChips (target, toLeft) {
      const buttons = this.getChipButtons();
      const from = buttons.indexOf(target);
      const to = toLeft ? from - 1 : from + 1;
      if (from < 0 || to < 0 || to >= buttons.length) {
        return;
      }
      buttons[to].focus();
      this.closeComboboxList();
    },

    checkMaxSelected () {
      if (this.maxSelected === 0) return;
      if (this.selectedItems.length > this.maxSelected) {
        this.showValidationMessages = true;
        this.$emit('max-selected');
      } else {
        this.showValidationMessages = false;
      }
    },

    // Field-level, to pair with DtInput's blur: moving between the text box and a chip
    // keeps focus in the field, so it fires nothing.
    handleInputFocusIn (event) {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        this.$emit('focus', event);
      }
      this.inputFocused = true;
      this.hideInputText = false;
    },

    handleInputFocusOut () {
      this.inputFocused = false;
      // A collapsed field may clip the row the text is on, so hide the text.
      this.hideInputText = this.collapseOnFocusOut;
    },

    // True when the event lands inside `within` but not on the text box, a chip or other control.
    // Only controls inside the combobox count: a tabindex or link on an ancestor, such as a
    // popover dialog or an app region, says nothing about what was clicked.
    isFieldBackground (event, within) {
      const target = event.target;
      if (!(target instanceof Element)) return false;
      const scope = target.closest(within);
      if (!scope || !event.currentTarget.contains(scope)) return false;
      const control = target.closest('input, textarea, button, a, [tabindex]');
      return !control || !event.currentTarget.contains(control);
    },

    // Keeps focus where it is, so the box doesn't blur and refocus on the click below.
    // Only inside the box: label and description text stay selectable.
    onFieldMousedown (event) {
      if (this.disabled || !this.isFieldBackground(event, '.d-input__wrapper')) return;
      event.preventDefault();
    },

    // A click anywhere in the box focuses the text box and opens the list. Clicks on the
    // label and description are left to the native label, so their text stays selectable.
    onFieldClick (event) {
      if (this.disabled || !this.isFieldBackground(event, '.d-input__wrapper')) return;
      event.preventDefault();
      this.$refs.input?.focus();
      if (this.hasSuggestionList) {
        this.showComboboxList();
      }
    },
  },
};
</script>
