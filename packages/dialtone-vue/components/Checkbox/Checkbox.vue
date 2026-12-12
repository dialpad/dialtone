<template>
  <div
    :class="$attrs.class"
    :style="$attrs.style"
  >
    <label :class="['d-checkbox-group', { 'd-checkbox-group--disabled': internalDisabled }]">
      <div class="d-checkbox__input">
        <input
          type="checkbox"
          :checked="internalChecked"
          :name="internalName"
          :value="value"
          :disabled="internalDisabled"
          :class="['d-checkbox', inputValidationClass, inputClass]"
          :aria-label="!showLabel && label ? label : undefined"
          :aria-invalid="ariaInvalid"
          :aria-describedby="ariaDescribedBy()"
          v-bind="removeClassStyleAttrs($attrs)"
          :indeterminate.prop="internalIndeterminate"
          v-on="inputListeners"
        >
      </div>
      <dt-text
        v-if="hasLabel"
        as="div"
        kind="label"
        :size="resolvedLabelSize"
        :strength="labelStrength ?? 'normal'"
        :tone="internalDisabled ? 'disabled' : 'primary'"
        :class="[labelClass, 'd-checkbox__copy d-checkbox__label']"
        v-bind="labelChildProps"
        data-qa="checkbox-label"
      >
        <!-- @slot slot for Checkbox Label -->
        <slot>{{ label }}</slot>
      </dt-text>
    </label>
    <div
      class="d-checkbox__messages"
      data-qa="checkbox-description-messages"
    >
      <!-- eslint-disable vue/attributes-order -- :id after v-bind, so the referenced id is the rendered one -->
      <dt-text
        v-if="hasDescription()"
        kind="body"
        :size="200"
        tone="tertiary"
        as="div"
        :class="['d-description', descriptionClass]"
        v-bind="descriptionChildProps"
        :id="descriptionId()"
        data-qa="checkbox-description"
      >
        <!-- @slot slot for Checkbox Description -->
        <slot name="description">
          {{ description }}
        </slot>
      </dt-text>
      <!-- eslint-enable vue/attributes-order -->
      <dt-validation-messages
        v-bind="messagesChildProps"
        :id="messagesId"
        :validation-messages="formattedMessages"
        :show-messages="showMessages"
        :class="messagesClass"
        data-qa="dt-checkbox-validation-messages"
      />
    </div>
  </div>
</template>

<script>
// Imports
import {
  InputMixin,
  CheckableMixin,
  GroupableMixin,
  MessagesMixin,
} from '@/common/mixins/input';
import { removeClassStyleAttrs, getUniqueString, getValidationState } from '@/common/utils';
import { VALIDATION_MESSAGE_TYPES } from '@/common/constants';
import { CHECKBOX_INPUT_VALIDATION_CLASSES } from './CheckboxConstants';
import { DtValidationMessages } from '../ValidationMessages';
import { DtText, TEXT_SIZE_MODIFIERS, TEXT_STRENGTH_MODIFIERS } from '@/components/Text';

/**
 * Checkboxes are control elements that allow the user to make a selection.They are typically used in a
 * Checkbox Group which allows the user to make one or more selections from a list of options.
 * @see https://dialtone.dialpad.com/components/checkbox.html
 */
export default {
  name: 'DtCheckbox',

  components: { DtValidationMessages, DtText },

  mixins: [InputMixin, CheckableMixin, GroupableMixin, MessagesMixin],

  inheritAttrs: false,

  props: {
    /**
     * Determines visibility of checkbox label.
     * @values true, false
     */
    showLabel: {
      type: Boolean,
      default: true,
    },

    /**
     * Overrides the label text size.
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
  },

  emits: [
    /**
     * Event fired to sync the modelValue prop with the parent component
     *
     * @event update:modelValue
     * @type {Boolean}
     */
    'update:modelValue',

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
  ],

  data () {
    return {
      messagesId: getUniqueString(),
    };
  },

  computed: {
    resolvedLabelSize () {
      return this.labelSize ?? 300;
    },

    inputValidationClass () {
      return CHECKBOX_INPUT_VALIDATION_CLASSES[this.internalValidationState];
    },

    checkboxGroupValueChecked () {
      return this.groupContext?.selectedValues?.includes(this.value) ?? false;
    },

    hasLabelContent () {
      return !!(this.$slots.default || this.label);
    },

    hasLabel () {
      return this.showLabel && this.hasLabelContent;
    },

    hasMessages () {
      return this.formattedMessages.length && this.showMessages;
    },

    ariaInvalid () {
      return getValidationState(this.formattedMessages) === VALIDATION_MESSAGE_TYPES.CRITICAL ? 'true' : undefined;
    },

    inputListeners () {
      return {
        /*
         * Override input listener to as no-op. Prevents parent input listeners from being passed through
         * onto the input element which will result in the handler being called twice
         * (once on the input element and once by the emitted input event by the change listener).
        */
        input: () => {},
        focusin: event => this.$emit('focusin', event),
        focusout: event => this.$emit('focusout', event),
        change: event => this.emitValue(event.target),
      };
    },
  },

  watch: {
    checkboxGroupValueChecked: {
      immediate: true,
      handler (newCheckboxGroupValueChecked) {
        if (this.hasGroup) {
          // update internal value when the checkbox group value changes
          this.internalChecked = newCheckboxGroupValueChecked;
        }
      },
    },
  },

  mounted () {
    this.runValidations();
  },

  methods: {
    removeClassStyleAttrs,

    // Methods, not computeds, read on each render: $slots isn't reactive in a computed, and the template's
    // v-bind reads descriptionChildProps on each render too.
    hasDescription () {
      return !!(this.$slots.description || this.description);
    },

    // A consumer's id wins when it's set. Otherwise the id derives from messagesId, so a mount takes no extra
    // generated id and later ids on the page stay as they were.
    descriptionId () {
      const id = this.descriptionChildProps?.id;
      return id == null || id === '' ? `${this.messagesId}-description` : id;
    },

    ariaDescribedBy () {
      return [
        this.hasDescription() && String(this.descriptionId()),
        this.hasMessages && this.messagesId,
      ].filter(Boolean).join(' ') || undefined;
    },

    emitValue (target) {
      let { value, checked } = target;
      // Expected: Indeterminate -> unchecked. We need to manually set DOM property `checked` to false
      // and update this.internalIndeterminate.
      if (this.internalIndeterminate) {
        checked = false;
        this.internalIndeterminate = false;
        target.checked = false;
      }
      // update provided value if injected
      this.setGroupValue(value, checked);

      // emit the state of the checkbox
      this.$emit('update:modelValue', checked);
    },

    runValidations () {
      if (!this.hasLabelContent && !this.$attrs['aria-label']) {
        console.warn(
          '[Dialtone] A label is required for accessibility. Provide a label prop and use show-label="false" to hide it visually.',
        );
      }
    },
  },
};
</script>
