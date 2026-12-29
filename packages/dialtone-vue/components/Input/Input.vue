<template>
  <div
    ref="container"
    :class="['d-input__root', { 'd-input--hidden': hidden }, $attrs.class]"
    :style="$attrs.style"
    data-qa="dt-input"
  >
    <label
      class="d-input__label"
      :for="labelFor()"
      :aria-details="$slots.description || description ? descriptionKey : undefined"
      data-qa="dt-input-label-wrapper"
    >
      <span
        v-if="stepPosition && hasSlotContent($slots.label)"
        :id="labelTextId"
        class="d-input__label-slot"
      >
        <slot name="label" />
      </span>
      <!-- @slot Slot for label, defaults to label prop -->
      <slot
        v-else
        name="label"
      >
        <dt-text
          v-if="showLabel && label"
          :id="stepPosition ? labelTextId : undefined"
          ref="label"
          data-qa="dt-input-label"
          kind="label"
          :size="resolvedLabelSize"
          :strength="labelStrength"
          tone="secondary"
          :class="['d-input__label-text', labelClass]"
        >
          {{ label }}
        </dt-text>
      </slot>
      <dt-text
        v-if="!isDescriptionBelow && hasDescription()"
        :id="descriptionKey"
        ref="description"
        kind="body"
        :size="resolvedDescriptionSize"
        tone="tertiary"
        :density="resolvedDescriptionDensity"
        as="div"
        :class="[
          'd-input__description',
          'd-description',
          descriptionClass,
        ]"
        data-qa="dt-input-description"
      >
        <div
          v-if="hasSlotContent($slots.description) || description"
        >
          <!-- @slot Slot for description, defaults to description prop -->
          <slot name="description">{{ description }}</slot>
        </div>
        <div
          v-if="shouldValidateLength"
          data-qa="dt-input-length-description"
          class="d-input__length-description"
        >
          {{ validationProps.length.description }}
        </div>
      </dt-text>
      <div
        :class="inputWrapperClasses()"
        :read-only="disabled === true ? true : undefined"
      >
        <dt-input-step-buttons
          v-if="stepPosition === 'split'"
          v-bind="stepButtonProps()"
          edge="start"
          :directions="[-1]"
          @focusout="onBlur"
        />
        <span
          :class="['d-input-icon', 'd-input-icon--left', startIconClass]"
          data-qa="dt-input-left-icon-wrapper"
          @focusout="onBlur"
        >
          <!-- @slot Slot for start icon -->
          <slot
            v-if="$slots.startIcon"
            name="startIcon"
            :icon-size="iconSize"
          />
          <!-- @slot @deprecated Use startIcon -->
          <slot
            v-else
            name="leftIcon"
            :icon-size="iconSize"
          />
        </span>
        <!-- Its class stays static: the scrollbar adds its own, which a class binding would remove on an update. -->
        <div
          v-if="isTextarea"
          v-textarea-scrollbar="scrollbarAdapter"
          class="d-input__textarea"
        >
          <textarea
            ref="input"
            :name="name"
            :disabled="disabled"
            :autocomplete="$attrs.autocomplete ?? 'off'"
            :class="[inputClasses(), {
              'd-textarea--auto-grow': autoGrow,
              'd-textarea--no-resize': resizable === false && !autoGrow,
            }]"
            :maxlength="shouldLimitMaxLength ? validationProps.length.max : null"
            :aria-label="!showLabel && label ? label : undefined"
            :aria-invalid="ariaInvalid"
            :aria-describedby="ariaDescribedBy"
            data-qa="dt-input-input"
            v-bind="textareaAttrs()"
            v-on="inputListeners"
          />
        </div>
        <input
          v-else
          :id="stepPosition ? inputId : undefined"
          ref="input"
          :value="inputValue()"
          :name="name"
          :type="type"
          :disabled="disabled"
          :autocomplete="$attrs.autocomplete ?? 'off'"
          :class="inputClasses()"
          :maxlength="shouldLimitMaxLength ? validationProps.length.max : null"
          :aria-label="!showLabel && label ? label : undefined"
          :aria-invalid="ariaInvalid"
          :aria-labelledby="inputLabelledby()"
          :aria-describedby="inputDescribedby()"
          data-qa="dt-input-input"
          v-bind="inputAttrs()"
          v-on="inputListeners"
        >
        <span
          :class="['d-input-icon', 'd-input-icon--right', endIconClass]"
          data-qa="dt-input-right-icon-wrapper"
          @focusout="onBlur"
        >
          <!-- @slot Slot for end icon -->
          <slot
            v-if="$slots.endIcon"
            name="endIcon"
            :icon-size="iconSize"
            :clear="clearInput"
          />
          <!-- @slot @deprecated Use endIcon -->
          <slot
            v-else
            name="rightIcon"
            :icon-size="iconSize"
            :clear="clearInput"
          />
        </span>
        <dt-input-step-buttons
          v-if="stepPosition"
          v-bind="stepButtonProps()"
          edge="end"
          :directions="stepPosition === 'split' ? [1] : [-1, 1]"
          @focusout="onBlur"
        />
      </div>
      <dt-text
        v-if="isDescriptionBelow && hasDescription()"
        :id="descriptionKey"
        ref="description"
        kind="body"
        :size="resolvedDescriptionSize"
        tone="tertiary"
        :density="resolvedDescriptionDensity"
        as="div"
        :class="[
          'd-input__description',
          'd-description',
          'd-description--block-end',
          descriptionClass,
        ]"
        data-qa="dt-input-description"
      >
        <div
          v-if="hasSlotContent($slots.description) || description"
        >
          <!-- @slot Slot for description, defaults to description prop -->
          <slot name="description">{{ description }}</slot>
        </div>
        <div
          v-if="shouldValidateLength"
          data-qa="dt-input-length-description"
          class="d-input__length-description"
        >
          {{ validationProps.length.description }}
        </div>
      </dt-text>
    </label>
    <dt-validation-messages
      v-bind="messagesChildProps"
      :id="messagesId"
      :validation-messages="validationMessages"
      :show-messages="showMessages"
      :class="messagesClass"
      data-qa="dt-input-messages"
    />
  </div>
</template>

<script>
/* eslint-disable max-lines */
import { DESCRIPTION_POSITIONS, DESCRIPTION_SIZE_TYPES, VALIDATION_MESSAGE_TYPES } from '@/common/constants';
import {
  INPUT_TYPES,
  INPUT_SIZES,
  INPUT_SIZE_CLASSES,
  INPUT_ICON_SIZES,
  INPUT_STATE_CLASSES,
  INPUT_STEP_BUTTONS,
} from './InputConstants';
import { createStepController } from './modules/input_step';
import DtInputStepButtons from './modules/InputStepButtons.vue';
import {
  getUniqueString,
  getValidationState,
  hasSlotContent,
  removeClassStyleAttrs,
} from '@/common/utils';
import { camelize } from 'vue';
import { ordinalSizeValidator } from '@/common/validators';
import { DtValidationMessages } from '@/components/ValidationMessages';
import { DtText, TEXT_SIZE_MODIFIERS, TEXT_STRENGTH_MODIFIERS } from '@/components/Text';
import { MessagesMixin } from '@/common/mixins/input';
import { SCROLLBAR_ADAPTER_KEY } from '@/directives/scrollbar_directive/scrollbar_adapter_key';
import { textareaScrollbar, updateTextareaScrollbar } from './input_scrollbar';

const isValidInputSize = ordinalSizeValidator(INPUT_ICON_SIZES);
const isValidRows = (rows) => Number.isInteger(rows) && rows > 0;

/**
 * An input field is an input control that allows users to enter alphanumeric information.
 * It can have a range of options and supports single line and multi-line lengths,
 * as well as varying formats, including numbers, masked passwords, etc.
 * @property {Boolean} placeholder attribute
 * @property {Number} min attribute
 * @property {Number} max attribute
 * @property {Number} step attribute
 * @see https://dialtone.dialpad.com/components/input.html
 */
export default {
  name: 'DtInput',

  components: { DtValidationMessages, DtText, DtInputStepButtons },

  directives: { textareaScrollbar },

  mixins: [MessagesMixin],

  // Provided by DtScrollbarDirective's install; null when the app never installed it.
  inject: {
    scrollbarAdapter: { from: SCROLLBAR_ADAPTER_KEY, default: null },
  },

  inheritAttrs: false,

  props: {
    /**
     * Name property of the input element
     */
    name: {
      type: String,
      default: '',
    },

    /**
     * Type of the input.
     * When `textarea` a `<textarea>` element will be rendered instead of an `<input>` element.
     * @values text, password, email, number, textarea, date, time, file, tel, search, color
     * @default 'text'
     */
    type: {
      type: String,
      default: INPUT_TYPES.TEXT,
      validator: (t) => Object.values(INPUT_TYPES).includes(t),
    },

    /**
     * Minus and plus buttons inside the field. `true` or `end` puts both at the end;
     * `split` puts minus at the start and plus at the end.
     * Only applies when `type` is `number`.
     * @values true, false, end, split
     */
    stepButtons: {
      type: [Boolean, String],
      default: false,
      validator: (value) => INPUT_STEP_BUTTONS.includes(value),
    },

    /**
     * When `type` is `textarea`, the field grows with its content, from a minimum of one line.
     * Browsers without CSS `field-sizing` show the standard textarea.
     * @values true, false
     */
    autoGrow: {
      type: Boolean,
      default: false,
    },

    /**
     * Fewest lines an `autoGrow` textarea shows. One line when unset. Wins over `maxRows`.
     * Only applies when `autoGrow` is true.
     */
    minRows: {
      type: Number,
      default: null,
      validator: isValidRows,
    },

    /**
     * Most lines an `autoGrow` textarea shows before it scrolls. No limit when unset.
     * Only applies when `autoGrow` is true.
     */
    maxRows: {
      type: Number,
      default: null,
      validator: isValidRows,
    },

    /**
     * When `type` is `textarea`, whether the field can be resized by hand.
     * No effect when `autoGrow` is true. Browsers without CSS `field-sizing` then show the
     * standard, resizable textarea.
     * @values true, false
     */
    resizable: {
      type: Boolean,
      default: true,
    },

    /**
     * Value of the input
     */
    modelValue: {
      type: [String, Number],
      default: '',
    },

    /**
     * Disables the input
     * @values true, false
     */
    disabled: {
      type: Boolean,
      default: false,
    },

    /**
     * Label for the input.
     * Can also be overridden with a slot of the same name.
     */
    label: {
      type: String,
      default: '',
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
     * Used to customize the description container
     */
    descriptionClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Where the description sits: `blockStart` (aka top) between the label and the control,
     * or `blockEnd` (aka bottom) below the control and above any validation messages.
     * Only applies when there is a description or a length hint (`validate.length.description`).
     * @values blockStart, blockEnd
     */
    descriptionPosition: {
      type: String,
      default: 'blockStart',
      validator: (position) => DESCRIPTION_POSITIONS.includes(position),
    },

    /**
     * Size of the input.
     * @values 100, 200, 300, 400, 500
     */
    size: {
      type: [String, Number],
      default: 300,
      validator: isValidInputSize,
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
     * Can accept all of: String, Object, and Array, i.e. has the
     * same api as Vue's built-in handling of the class attribute.
     */
    inputWrapperClass: {
      type: [String, Object, Array],
      default: '',
    },

    /**
     * The current character length that the user has entered into the input.
     * This will only need to be used if you are using `validate.length` and
     * the string contains abnormal characters.
     * For example, an emoji could take up many characters in the input, but should only count as 1 character.
     * If no number is provided, a built-in length calculation will be used for the length validation.
     */
    currentLength: {
      type: Number,
      default: null,
    },

    /**
     * Whether the input will continue to display a warning validation message even if the input has lost focus.
     */
    retainWarning: {
      type: Boolean,
      default: false,
    },

    /**
     * Validation for the input. Supports maximum length validation with the structure:
     * `{ "length": {"description": string, "max": number, "warn": number, "message": string,
     * "limitMaxLength": boolean }}`
     */
    validate: {
      type: Object,
      default: null,
    },

    /**
     * hidden allows to use input without the element visually present in DOM
     */
    hidden: {
      type: Boolean,
      default: false,
    },

    /**
     * Overrides the label text size. When not provided, the label size
     * is derived from the component size prop.
     * @values 100, 200, 300, 400
     */
    labelSize: {
      type: [String, Number],
      default: null,
      validator: (s) => TEXT_SIZE_MODIFIERS.label.includes(String(s)),
    },

    /**
     * Overrides the label font weight.
     * @values bold, semibold, medium, normal
     */
    labelStrength: {
      type: String,
      default: null,
      validator: (s) => Object.keys(TEXT_STRENGTH_MODIFIERS).includes(s),
    },

    /**
     * Used to customize the label container
     */
    labelClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Used to customize the start icon container
     */
    startIconClass: {
      type: [String, Array, Object],
      default: '',
    },

    /**
     * Used to customize the end icon container
     */
    endIconClass: {
      type: [String, Array, Object],
      default: '',
    },
  },

  emits: [
    /**
     * Native input blur event
     *
     * @event blur
     * @type {FocusEvent}
     */
    'blur',

    /**
     * Input clear event
     *
     * @event clear
     */
    'clear',

    /**
     * Native input focus event
     *
     * @event focus
     * @type {FocusEvent}
     */
    'focus',

    /**
     * Native input focusin event
     *
     * @event focusin
     * @type {FocusEvent}
     */
    'focusin',

    /**
     * Native input focusout event
     *
     * @event focusout
     * @type {FocusEvent}
     */
    'focusout',

    /**
     * Event fired to sync the modelValue prop with the parent component
     * @event update:modelValue
     * @type {String | Number}
     */
    'update:modelValue',

    /**
     * Length of the input when currentLength prop is not passed
     *
     * @event update:length
     * @type {Number}
     */
    'update:length',

    /**
     * Result of the input validation
     *
     * @event update:invalid
     * @type {Boolean}
     */
    'update:invalid',
  ],

  data () {
    return {
      isInputFocused: false,
      isInvalid: false,
      defaultLength: 0,
      hasSlotContent,
      justEndedComposition: false,
      messagesId: getUniqueString(),
      // Read only by the step buttons, so that a step doesn't re-render this component
      stepState: { atMin: false, atMax: false, readOnly: false, externalName: '' },
    };
  },

  computed: {

    isTextarea () {
      return this.type === INPUT_TYPES.TEXTAREA;
    },

    isDescriptionBelow () {
      return this.descriptionPosition === 'blockEnd';
    },

    isDefaultSize () {
      return String(this.size) === INPUT_SIZES.DEFAULT || String(this.size) === '300';
    },

    // 'end', 'split', or null when there are no step buttons
    stepPosition () {
      if (this.type !== INPUT_TYPES.NUMBER) return null;
      if (this.stepButtons === 'split') return 'split';
      return this.stepButtons === true || this.stepButtons === 'end' ? 'end' : null;
    },

    // Only generated for step buttons, so other inputs don't use up ids
    stepId () {
      return this.stepPosition ? getUniqueString() : null;
    },

    // An empty id would leave the label and the buttons with nothing to point at
    inputId () {
      return this.$attrs.id || `${this.stepId}-input`;
    },

    labelTextId () {
      return `${this.stepId}-label`;
    },

    iconSize () {
      return INPUT_ICON_SIZES[String(this.size)];
    },

    isValidSize () {
      return isValidInputSize(this.size);
    },

    isValidDescriptionSize () {
      return Object.values(DESCRIPTION_SIZE_TYPES).includes(this.size);
    },

    inputComponent () {
      if (this.isTextarea) {
        return 'textarea';
      }

      return 'input';
    },

    inputListeners () {
      return {
        // A non-reactive flag on the element, as Vue's v-model uses: making it reactive would
        // re-render on compositionend and overwrite the committed text with a stale modelValue.
        compositionstart: event => {
          event.target.composing = true;
        },

        compositionend: event => {
          event.target.composing = false;
          this.justEndedComposition = true;
          const val = this.$refs.input.value;
          this.$emit('update:modelValue', val);
          // Clear the flag after the current synchronous event processing so
          // Firefox's post-compositionend input event is skipped, but the
          // next real user input (a separate browser task) is not.
          Promise.resolve().then(() => { this.justEndedComposition = false; });
        },

        input: async event => {
          // Chromium cancels a composition without a compositionend when script rewrites the
          // value or the type changes mid-composition. An input event outside a composition
          // means it has ended.
          if (event.isComposing === false) event.target.composing = false;
          if (event.target.composing) return;
          if (this.justEndedComposition) return;
          let val = event.target.value;
          if (this.type === INPUT_TYPES.FILE) {
            const files = Array.from(event.target.files);
            val = files.map(file => file.name);
          }
          this.$emit('update:modelValue', val);
        },

        blur: event => {
          this.isInputFocused = false;
          this.onBlur(event);
        },

        focus: event => {
          this.isInputFocused = true;
          this.$emit('focus', event);
        },

        focusin: event => this.$emit('focusin', event),
        focusout: event => this.$emit('focusout', event),
      };
    },

    descriptionKey () {
      return `input-description-${getUniqueString()}`;
    },

    inputState () {
      return getValidationState(this.validationMessages);
    },

    ariaInvalid () {
      return this.inputState === VALIDATION_MESSAGE_TYPES.CRITICAL ? 'true' : undefined;
    },

    ariaDescribedBy () {
      return this.showMessages && this.validationMessages.length > 0 ? this.messagesId : undefined;
    },

    defaultLengthCalculation () {
      return this.calculateLength(this.modelValue);
    },

    validationProps () {
      return {
        length: {
          description: this?.validate?.length?.description,
          max: this?.validate?.length?.max,
          warn: this?.validate?.length?.warn,
          message: this?.validate?.length?.message,
          limitMaxLength: this?.validate?.length?.limitMaxLength ? this.validate.length.limitMaxLength : false,
        },
      };
    },

    validationMessages () {
      // Add length validation message if exists
      if (this.showLengthLimitValidation) {
        return this.formattedMessages.concat([this.inputLengthErrorMessage()]);
      }

      return this.formattedMessages;
    },

    showInputState () {
      return this.showMessages && this.inputState;
    },

    inputLength () {
      return this.currentLength ? this.currentLength : this.defaultLengthCalculation;
    },

    inputLengthState () {
      if (this.inputLength < this.validationProps.length.warn) {
        return null;
      } else if (this.inputLength <= this.validationProps.length.max) {
        return this.validationProps.length.warn ? VALIDATION_MESSAGE_TYPES.WARNING : null;
      } else {
        return VALIDATION_MESSAGE_TYPES.CRITICAL;
      }
    },

    shouldValidateLength () {
      return !!(
        this.validationProps.length.description &&
        this.validationProps.length.max
      );
    },

    shouldLimitMaxLength () {
      return this.shouldValidateLength && this.validationProps.length.limitMaxLength;
    },

    showLengthLimitValidation () {
      return (
        this.shouldValidateLength &&
        this.inputLengthState !== null &&
        this.validationProps.length.message &&
        (this.retainWarning || this.isInputFocused || this.isInvalid)
      );
    },

    resolvedLabelSize () {
      if (this.labelSize != null) return this.labelSize;
      const sizeStr = String(this.size);
      // xl/500 exceeds label's max size — cap at lg/400
      if (sizeStr === 'xl' || sizeStr === '500') return sizeStr === '500' ? '400' : 'lg';
      return this.size;
    },

    resolvedDescriptionSize () {
      const map = {
        100: 'xs', 200: 'xs', 300: 'sm', 400: 'sm', 500: 'md',
        xs: 'xs', sm: 'xs', md: 'sm', lg: 'sm', xl: 'md',
      };
      return map[String(this.size)] || 'sm';
    },

    resolvedDescriptionDensity () {
      const sizeStr = String(this.size);
      return (sizeStr === 'xl' || sizeStr === '500') ? '300' : undefined;
    },

    sizeModifierClass () {
      if (this.isDefaultSize || !this.isValidSize) {
        return '';
      }

      return INPUT_SIZE_CLASSES[this.inputComponent][String(this.size)];
    },

    stateClass () {
      return [INPUT_STATE_CLASSES[this.inputState]];
    },
  },

  watch: {
    isInvalid (val) {
      this.$emit('update:invalid', val);
    },

    // Changing the type ends any composition, and Chromium does so without a compositionend.
    // Runs before the render, so inputValue() renders modelValue rather than the old element's
    // text: on a textarea to input switch the ref still holds the outgoing textarea.
    type () {
      if (this.$refs.input) this.$refs.input.composing = false;
    },

    modelValue: {
      immediate: true,
      handler (newValue) {
        if (this.shouldValidateLength) {
          this.validateLength(this.inputLength);
        }

        if (this.currentLength == null) {
          this.$emit('update:length', this.calculateLength(newValue));
        }

        // Set textarea value programmatically to avoid attribute binding
        // Skip during IME composition to avoid interrupting in-progress input
        if (this.isTextarea && this.$refs.input && !this.$refs.input.composing) {
          if (this.$refs.input.value !== newValue) this.$refs.input.value = newValue;
          updateTextareaScrollbar(this.$refs.input);
        }
      },
    },

    // Vue writes a `value` attribute to the textarea itself, so its scrollbar is told after the render.
    '$attrs.value': {
      flush: 'post',
      handler () {
        updateTextareaScrollbar(this.$refs.input);
      },
    },
  },

  created () {
    // Read while rendering, so it has to exist on every field. Not in data: it must not be reactive.
    this.stepController = null;
  },

  mounted () {
    this.syncStepButtons();
    // An external <label> that follows the field isn't in the DOM yet
    if (this.stepPosition) this.$nextTick(() => this.stepController?.refresh());
    // Set initial textarea value programmatically
    if (this.isTextarea && this.$refs.input) {
      this.$refs.input.value = this.modelValue;
      updateTextareaScrollbar(this.$refs.input);
    }
    this.runValidations();
  },

  updated () {
    this.syncStepButtons();
  },

  beforeUnmount () {
    this.stepController?.destroy();
  },

  methods: {
    // A method, not a computed: $slots isn't reactive
    hasDescription () {
      return hasSlotContent(this.$slots.description) || !!this.description || this.shouldValidateLength;
    },

    // Vue writes `value` to the element on every render. While composing, render the element's
    // own text so a re-render doesn't overwrite it. A `value` attribute (deprecated) still
    // takes precedence over modelValue, so it's applied here rather than through $attrs.
    inputValue () {
      const el = this.$refs.input;
      if (el?.composing) return el.value;
      // A step must survive a re-render when nothing outside holds the value, including the
      // render that removes the buttons
      // A file input accepts no value but ''
      const keepsValue = this.stepPosition || (this.stepController?.attached && this.type !== INPUT_TYPES.FILE);
      if (el && keepsValue && this.isValueUncontrolled()) return el.value;
      return 'value' in this.$attrs ? this.$attrs.value : this.modelValue;
    },

    isValueUncontrolled () {
      if ('value' in this.$attrs) return false;
      return !Object.keys(this.$.vnode.props ?? {}).some((name) => camelize(name) === 'modelValue');
    },

    syncStepButtons () {
      this.stepController?.sync(this.stepPosition ? this.$refs.input : null, this.stepPosition);
    },

    // The naming methods below read slots, which aren't reactive
    hasVisibleLabel () {
      return hasSlotContent(this.$slots.label) || (this.showLabel && !!this.label);
    },

    // The buttons are inside the wrapping <label>. `for` keeps it on the field when a button comes
    // first. On a field with no name of its own, a `for` that matches nothing leaves it to an external label.
    labelFor () {
      if (!this.stepPosition) return undefined;
      const isNamed = hasSlotContent(this.$slots.label) || this.label ||
        this.$attrs['aria-label'] || this.$attrs['aria-labelledby'];
      return isNamed ? this.inputId : `${this.stepId}-none`;
    },

    // Without this the field's name would include the buttons' names
    inputLabelledby () {
      if (!this.stepPosition || !this.hasVisibleLabel()) return undefined;
      if (this.$attrs['aria-label']) return undefined;
      const description = this.hasDescription() ? this.descriptionKey : null;
      return [this.labelTextId, description].filter(Boolean).join(' ');
    },

    inputDescribedby () {
      if (!this.stepPosition || this.hasVisibleLabel() || !this.hasDescription()) return this.ariaDescribedBy;
      return [this.descriptionKey, this.ariaDescribedBy].filter(Boolean).join(' ');
    },

    // What names the field, in the order the browser resolves it. With none of these, the buttons
    // fall back to the field's external <label>.
    stepButtonNaming () {
      const external = this.$attrs['aria-labelledby'];
      if (external) return { fieldLabelledby: external };
      if (this.$attrs['aria-label']) return { fieldName: this.$attrs['aria-label'] };
      if (hasSlotContent(this.$slots.label)) return { fieldLabelledby: this.labelTextId };
      return { fieldName: this.label };
    },

    stepButtonProps () {
      // Created on first use, so a field without step buttons has no controller
      this.stepController ??= createStepController(this.stepState);
      return {
        ...this.stepButtonNaming(),
        controller: this.stepController,
        state: this.stepState,
        disabled: this.disabled,
        size: this.size,
        sizeClass: this.sizeModifierClass.replace('d-input--', 'd-input__step--'),
        iconSize: this.iconSize,
        idPrefix: this.stepId,
      };
    },

    inputAttrs () {
      const attrs = removeClassStyleAttrs(this.$attrs);
      delete attrs.value;
      if (this.stepPosition) {
        // `inputId` already holds a consumer's id
        delete attrs.id;
        // An empty one would replace the generated value, and the buttons' names would join the field's
        ['aria-label', 'aria-labelledby', 'aria-describedby'].forEach((name) => {
          if (!attrs[name]) delete attrs[name];
        });
      }
      return attrs;
    },

    // The style key is only added with a row limit: server rendering writes `style=""` for an
    // undefined `:style`.
    textareaAttrs () {
      const attrs = removeClassStyleAttrs(this.$attrs);
      if (!this.autoGrow) return attrs;

      const limits = { '--input-min-rows': this.minRows, '--input-max-rows': this.maxRows };
      const style = Object.fromEntries(Object.entries(limits).filter(([, rows]) => isValidRows(rows)));
      if (Object.keys(style).length) attrs.style = style;
      return attrs;
    },

    inputClasses () {
      return [
        'd-input__input',
        this.inputComponent === 'input' ? 'd-input' : 'd-textarea',
        {
          [this.stateClass]: this.showInputState,
          'd-input-icon--left': this.$slots.startIcon || this.$slots.leftIcon,
          'd-input-icon--right': this.$slots.endIcon || this.$slots.rightIcon,
        },
        this.stepPosition && `d-input--step-${this.stepPosition}`,
        this.sizeModifierClass,
        this.inputClass,
      ];
    },

    inputWrapperClasses () {
      if (this.hidden) {
        return [];
      }
      return [
        'd-input__wrapper',
        { [this.stateClass]: this.showInputState },
        this.inputWrapperClass,
      ];
    },

    calculateLength (value) {
      if (typeof value !== 'string') {
        return 0;
      }

      return [...value].length;
    },

    inputLengthErrorMessage () {
      return {
        message: this.validationProps.length.message,
        type: this.inputLengthState,
      };
    },

    onBlur (e) {
      // Do not emit a blur event if the target element is a child of this component
      if (!this.$refs.container?.contains(e.relatedTarget)) {
        this.$emit('blur', e);
      }
    },

    emitClearEvents () {
      this.$emit('clear');
      this.$emit('update:modelValue', '');
    },

    blur () {
      this.$refs.input.blur();
    },

    focus () {
      this.$refs.input.focus();
    },

    select () {
      this.$refs.input.select();
    },

    getMessageKey (type, index) {
      return `message-${type}-${index}`;
    },

    validateLength (length) {
      this.isInvalid = (length > this.validationProps.length.max);
    },

    clearInput () {
      this.$refs.input.value = '';
      updateTextareaScrollbar(this.$refs.input);
      this.stepController?.refresh();
      this.$refs.input.focus();
      this.emitClearEvents();
    },

    runValidations () {
      if (!this.label && !this.$attrs['aria-label']) {
        console.info(
          '[Dialtone] A label is required for accessibility. Provide a label prop and use show-label="false" to hide it visually.',
        );
      }
    },
  },
};
</script>
