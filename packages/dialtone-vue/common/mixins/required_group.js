import { DialtoneLocalization } from '@/localization';

const i18n = new DialtoneLocalization();

// Inputs this mixin wrote a message on, so a group that stops being required clears only its own messages
// and leaves an app's custom validity alone.
const inputsWithRequirement = new WeakSet();

/**
 * Required behavior for the checkbox and radio groups, matching DtChoiceCardGroup's `required`.
 * Radios get native `required` from the group context (see GroupableMixin). Native validation can't say "at least
 * one" for checkboxes, and counts a disabled checked radio as an answer, so in those cases the group sets custom
 * validity on the first enabled input. The group using this mixin defines `isMultipleChoice`.
 * @displayName Required Group Mixin
 */
export const RequiredGroupMixin = {
  props: {
    /**
     * Radio group: native `required` on every radio. Checkbox group: at least one checkbox must be checked.
     * @values true, false
     */
    required: {
      type: Boolean,
      default: false,
    },
  },

  watch: {
    required: {
      immediate: true,
      handler (newRequired) {
        this.provideObj.required = newRequired;
        this.$nextTick(this.applyRequiredValidity);
      },
    },

    disabled () {
      this.$nextTick(this.applyRequiredValidity);
    },

    // A checkbox group's value is mutated in place, which a shallow watch doesn't see.
    internalValue: {
      deep: true,
      handler () {
        this.$nextTick(this.applyRequiredValidity);
      },
    },
  },

  mounted () {
    this.$el.addEventListener('change', this.applyRequiredValidity);
    this.applyRequiredValidity();
  },

  updated () {
    this.applyRequiredValidity();
  },

  beforeUnmount () {
    this.$el.removeEventListener('change', this.applyRequiredValidity);
  },

  methods: {
    applyRequiredValidity () {
      // Server rendering runs the `required` watcher too, and there is no DOM to validate.
      if (!this.$el?.querySelectorAll) return;
      const inputs = [...this.$el.querySelectorAll('input[type="radio"], input[type="checkbox"]')];
      const enabled = inputs.filter(input => !input.disabled);
      const unanswered = this.required && !enabled.some(input => input.checked);
      let message = '';
      if (unanswered && this.isMultipleChoice) {
        message = i18n.$t('DIALTONE_CHOICE_CARD_GROUP_REQUIRED_MULTIPLE');
      } else if (unanswered && inputs.some(input => input.checked)) {
        message = i18n.$t('DIALTONE_CHOICE_CARD_GROUP_REQUIRED_SINGLE');
      }
      const anchor = message ? enabled[0] : null;
      inputs.forEach(input => {
        if (!this.required && !inputsWithRequirement.has(input)) return;
        input.setCustomValidity(input === anchor ? message : '');
        if (input === anchor) inputsWithRequirement.add(input);
        else inputsWithRequirement.delete(input);
      });
    },
  },
};

export default {
  RequiredGroupMixin,
};
