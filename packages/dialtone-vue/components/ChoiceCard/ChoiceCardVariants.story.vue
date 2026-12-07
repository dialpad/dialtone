<template>
  <div
    :dir="$attrs.dir"
    :class="['d-d-flex', 'd-fd-column', 'd-g-600', treatmentClass]"
  >
    <section
      v-for="mode in modes"
      :key="mode.id"
      class="d-d-flex d-fd-column d-g-300"
      :data-qa="`choice-card-variants-${mode.id}`"
    >
      <dt-text
        as="h2"
        kind="headline"
        size="300"
      >
        {{ mode.title }}
      </dt-text>
      <div class="d-d-grid d-g-400 choice-card-story-variants">
        <div
          v-for="state in statesFor(mode)"
          :key="state.id"
          class="d-d-flex d-fd-column d-g-100"
          :data-state="`${mode.id}-${state.id}`"
        >
          <dt-text
            as="h3"
            kind="code"
            size="100"
            tone="secondary"
          >
            {{ state.title }}
          </dt-text>
          <dt-choice-card-group
            v-model="values[`${mode.id}-${state.id}`]"
            :legend="`${mode.title}: ${state.title}`"
            :show-label="false"
            :multiple="mode.multiple"
            :control-position="$attrs.controlPosition"
            :max-selected="state.maxSelected"
            :messages="state.messages"
          >
            <dt-choice-card
              value="shared"
              label="Shared inbox"
              description="Everyone on the team sees new messages."
              :disabled="state.disabled"
            >
              <template
                v-if="state.link"
                #details
              >
                <dt-link href="#routing-rules">
                  Review routing rules
                </dt-link>
              </template>
              <template
                v-if="state.link"
                #end="{ labelId }"
              >
                <dt-link
                  href="#inbox-settings"
                  :aria-describedby="labelId"
                >
                  Settings
                </dt-link>
              </template>
            </dt-choice-card>
            <dt-choice-card
              value="personal"
              label="Personal inbox"
              description="Only you see new messages."
            />
          </dt-choice-card-group>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import { DtLink } from '@/components/Link';
import { DtText } from '@/components/Text';
import { DtChoiceCardGroup, DtChoiceCard } from './';

const CRITICAL = [{ message: 'Choose where new messages go.', type: 'critical' }];

export default {
  name: 'DtChoiceCardVariants',
  components: { DtChoiceCardGroup, DtChoiceCard, DtLink, DtText },
  inheritAttrs: false,

  data () {
    const modes = [
      { id: 'single', title: 'Single', multiple: false },
      { id: 'multiple', title: 'Multiple', multiple: true },
    ];
    // Hover, pressed and focus are live: point at or tab to a card.
    const states = [
      { id: 'default', title: 'Default' },
      { id: 'selected', title: 'Selected', selected: true },
      { id: 'selected-link', title: 'Selected, with links in end and details', selected: true, link: true },
      { id: 'disabled', title: 'Disabled', disabled: true },
      { id: 'selected-disabled', title: 'Selected and disabled', selected: true, disabled: true },
      { id: 'invalid', title: 'Invalid', messages: CRITICAL },
      { id: 'selected-invalid', title: 'Selected and invalid', selected: true, messages: CRITICAL },
      { id: 'at-cap', title: 'At maxSelected (the second card is blocked)', selected: true, maxSelected: 1, multipleOnly: true },
    ];
    const values = {};
    for (const mode of modes) {
      for (const state of states) {
        const selected = state.selected ? 'shared' : null;
        values[`${mode.id}-${state.id}`] = mode.multiple ? (selected ? [selected] : []) : selected;
      }
    }
    return { modes, states, values };
  },

  computed: {
    // Design checkpoint only: compares two selected treatments. Removed once one is chosen.
    treatmentClass () {
      return this.$attrs.selectedTreatment === 'border' ? 'choice-card-story--treatment-border' : '';
    },
  },

  methods: {
    statesFor (mode) {
      return this.states.filter(state => mode.multiple || !state.multipleOnly);
    },
  },
};
</script>

<style>
.choice-card-story-variants {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 32rem), 1fr));
}

/* Design checkpoint only: the thick-border treatment, with no fill. */
.choice-card-story--treatment-border .d-choice-card--selected {
  --_cc-bg: var(--dt-color-surface-primary);
  --_cc-bg-hover: var(--dt-action-color-background-muted-hover);
  --_cc-bg-active: var(--dt-action-color-background-muted-active);
}
</style>
