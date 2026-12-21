import { DialtoneLocalization } from '@/localization';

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

    // Post-flush watchers run after the checkboxes have patched, in the same tick as the change.
    disabled: {
      flush: 'post',
      handler () {
        this.applyRequiredValidity();
      },
    },

    // A checkbox group's value is mutated in place, which a shallow watch doesn't see.
    internalValue: {
      deep: true,
      flush: 'post',
      handler () {
        this.applyRequiredValidity();
      },
    },
  },

  created () {
    // Plain properties, not data: the group only reads them inside its own validity pass.
    // The inputs this group wrote a message on, so a group that stops being required clears only its own
    // messages and leaves an app's custom validity alone.
    this.requirementInputs = new WeakSet();
    this.hasRequirementMessage = false;
  },

  mounted () {
    this.$el.addEventListener('change', this.applyRequiredValidity);
    // Options added or removed, or a checkbox disabled, by a child that re-renders on its own.
    if (typeof MutationObserver !== 'undefined') {
      this.requirementObserver = new MutationObserver(this.applyRequiredValidity);
      this.requirementObserver.observe(this.$el, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled'],
      });
    }
    this.applyRequiredValidity();
  },

  updated () {
    this.applyRequiredValidity();
  },

  beforeUnmount () {
    this.$el.removeEventListener('change', this.applyRequiredValidity);
    this.requirementObserver?.disconnect();
  },

  methods: {
    applyRequiredValidity () {
      // Server rendering runs the `required` watcher too, and there is no DOM to validate.
      if (!this.$el?.querySelectorAll) return;
      // A group that isn't required and holds no message of its own has nothing to do.
      if (!this.required && !this.hasRequirementMessage) return;
      // Only this group's own inputs: its type and the name it provided to them (which a later change to the
      // `name` prop doesn't update), not a control of another question in the slot.
      const type = this.isMultipleChoice ? 'checkbox' : 'radio';
      const inputs = [...this.$el.querySelectorAll('input')]
        .filter(input => input.type === type && input.name === this.provideObj.name);
      // A disabled fieldset inside the group bars its inputs from submission too. One outside it (an app
      // disabling the whole form section) is left to the browser, which re-checks it on its own.
      const isDisabled = input => {
        const section = input.closest('fieldset[disabled]');
        return input.disabled || (!!section && section !== this.$el && this.$el.contains(section));
      };
      const enabled = inputs.filter(input => !isDisabled(input));
      const unanswered = this.required && !enabled.some(input => input.checked);
      let message = '';
      if (unanswered && this.isMultipleChoice) {
        message = new DialtoneLocalization().$t('DIALTONE_CHOICE_CARD_GROUP_REQUIRED_MULTIPLE');
      } else if (unanswered && inputs.some(input => input.checked)) {
        message = new DialtoneLocalization().$t('DIALTONE_CHOICE_CARD_GROUP_REQUIRED_SINGLE');
      }
      const anchor = message ? enabled[0] : null;
      inputs.forEach(input => {
        if (!this.required && !this.requirementInputs.has(input)) return;
        input.setCustomValidity(input === anchor ? message : '');
        if (input === anchor) this.requirementInputs.add(input);
        else this.requirementInputs.delete(input);
      });
      this.hasRequirementMessage = !!anchor;
    },
  },
};

export default {
  RequiredGroupMixin,
};
