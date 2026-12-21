import { DialtoneLocalization } from '@/localization';

/**
 * Required behavior for the checkbox and radio groups, matching DtChoiceCardGroup's `required`.
 * Radios get native `required` from the group context (see GroupableMixin). Native validation can't say "at least
 * one" for checkboxes, and counts a disabled checked radio as an answer, so in those cases the group sets custom
 * validity on the first enabled input. The group using this mixin defines `isMultipleChoice`.
 * Everything that watches the DOM runs only while `required` is true, so a group that doesn't set it is unchanged.
 * @displayName Required Group Mixin
 */
export const RequiredGroupMixin = {
  props: {
    /**
     * Native `required` on each radio in a radio group; at least one checkbox must be checked in a checkbox group.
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
        // Only radios read this: a radio in a checkbox group's slot must not turn required.
        if (!this.isMultipleChoice) this.provideObj.required = newRequired;
        if (this.requirementMounted) {
          if (newRequired) this.startRequirementTracking();
          else this.stopRequirementTracking();
        }
        this.$nextTick(this.applyRequiredValidity);
      },
    },
  },

  created () {
    // Plain properties, not data: the group only reads them inside its own validity pass.
    // The one input this group wrote a message on, so a group that stops being required clears only its own
    // message and leaves an app's custom validity alone.
    this.requirementAnchor = null;
    // The text the group wrote on that input, to tell it from an app message that replaced it.
    this.requirementMessage = '';
    this.requirementMounted = false;
    this.requirementStops = [];
  },

  mounted () {
    this.requirementMounted = true;
    if (this.required) this.startRequirementTracking();
    this.applyRequiredValidity();
  },

  updated () {
    this.applyRequiredValidity();
  },

  beforeUnmount () {
    this.stopRequirementTracking();
    // An input the app keeps (moved elsewhere) must not carry this group's message, and nothing queued may write one.
    this.releaseRequirementMessage(this.requirementAnchor);
    this.requirementAnchor = null;
    this.requirementMounted = false;
  },

  methods: {
    // Clears the input's message only while it is still the one this group wrote. An input barred from validation
    // (disabled, or in a disabled fieldset) reports an empty validationMessage while its custom error stays set, so
    // there the group's own record is the only evidence: the last pass that could read the message found it ours.
    // Known limit: an app that replaces the message while the input is barred is not seen and gets cleared.
    releaseRequirementMessage (input) {
      if (input !== this.requirementAnchor || !this.holdsRequirementMessage(input)) return;
      input.setCustomValidity('');
    },

    // True while the input carries the group's message: its custom error is set and, where the message can be read,
    // it is the recorded text.
    holdsRequirementMessage (input) {
      if (!input?.validity.customError) return false;
      return !input.willValidate || input.validationMessage === this.requirementMessage;
    },

    startRequirementTracking () {
      if (this.requirementStops.length) return;
      const stops = this.requirementStops;
      const apply = this.applyRequiredValidity;
      // A child's own change event, and a form reset, which restores inputs without one. The reset runs after the
      // browser has restored them.
      const form = this.$el.form;
      const onReset = () => setTimeout(apply);
      this.$el.addEventListener('change', apply);
      stops.push(() => this.$el.removeEventListener('change', apply));
      if (form) {
        form.addEventListener('reset', onReset);
        stops.push(() => form.removeEventListener('reset', onReset));
      }
      // Options added or removed, or a checkbox disabled or renamed, by a child that re-renders on its own.
      const observer = new MutationObserver(apply);
      observer.observe(this.$el, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled', 'name'],
      });
      stops.push(() => observer.disconnect());
      // Post-flush watchers run after the checkboxes have patched, in the same tick as the change. A checkbox
      // group's value is mutated in place, which a shallow watch doesn't see.
      stops.push(this.$watch('disabled', apply, { flush: 'post' }));
      stops.push(this.$watch('internalValue', apply, { deep: true, flush: 'post' }));
    },

    stopRequirementTracking () {
      this.requirementStops.splice(0).forEach(stop => stop());
    },

    // A disabled fieldset inside the group bars its inputs from submission too, except the inputs in its first
    // legend. One outside the group (an app disabling the whole form section) is left to the browser, which
    // re-checks it on its own.
    isInputDisabled (input) {
      if (input.disabled) return true;
      // Each disabled fieldset between the input and the group bars it, unless the input is in that one's first legend.
      let section = input.closest('fieldset[disabled]');
      while (section && section !== this.$el && this.$el.contains(section)) {
        const firstLegend = [...section.children].find(child => child.tagName === 'LEGEND');
        if (!firstLegend?.contains(input)) return true;
        section = section.parentElement?.closest('fieldset[disabled]');
      }
      return false;
    },

    applyRequiredValidity () {
      // Server rendering runs the `required` watcher too, and there is no DOM to validate. Nor is there after unmount.
      if (!this.requirementMounted || !this.$el?.querySelectorAll) return;
      // A group that isn't required and holds no message of its own has nothing to do.
      if (!this.required && !this.requirementAnchor) return;
      // Only this group's own inputs: its type and the name it provided to them (which a later change to the
      // `name` prop doesn't update), not a control of another question in the slot.
      const type = this.isMultipleChoice ? 'checkbox' : 'radio';
      const inputs = [...this.$el.querySelectorAll('input')]
        .filter(input => input.type === type && input.name === this.provideObj.name);
      const enabled = inputs.filter(input => !this.isInputDisabled(input));
      const unanswered = this.required && !enabled.some(input => input.checked);
      // Radios need the custom message only when a disabled radio is the checked one; otherwise native `required`
      // already blocks.
      const key = this.isMultipleChoice
        ? 'DIALTONE_CHOICE_CARD_GROUP_REQUIRED_MULTIPLE'
        : 'DIALTONE_CHOICE_CARD_GROUP_REQUIRED_SINGLE';
      const needsMessage = unanswered && (this.isMultipleChoice || inputs.some(input => input.checked));
      const message = needsMessage ? new DialtoneLocalization().$t(key) : '';
      const candidate = message ? enabled[0] : null;
      const previous = this.requirementAnchor;
      // The previous anchor may have left the group's inputs (removed, renamed or moved), so release it directly.
      // Only the group's own message is ever cleared; an app's error on any input stays.
      if (previous !== candidate) this.releaseRequirementMessage(previous);
      // An input already holding an app's error is blocked anyway, so the group leaves it alone.
      const ours = candidate === previous && this.holdsRequirementMessage(candidate);
      const anchor = candidate && (ours || !candidate.validity.customError) ? candidate : null;
      anchor?.setCustomValidity(message);
      this.requirementAnchor = anchor;
      this.requirementMessage = anchor ? message : '';
    },
  },
};
