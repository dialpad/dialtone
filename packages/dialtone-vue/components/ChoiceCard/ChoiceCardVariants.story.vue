<template>
  <div
    :dir="$attrs.dir"
    class="d-d-flex d-fd-column d-g-600"
  >
    <section
      v-for="mode in modes"
      :key="mode.id"
      class="d-d-flex d-fd-column d-g-300"
      :data-qa="`choice-card-variants-${mode.id}`"
    >
      <dt-text
        as="h2"
        variant="headline-md"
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
            variant="code-xs"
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
                v-else-if="state.linkTones"
                #details
              >
                <dt-stack
                  direction="row"
                  gap="400"
                >
                  <dt-link
                    v-for="tone in linkTones"
                    :key="tone"
                    :tone="tone"
                    :href="`#${tone}`"
                  >
                    {{ tone }}
                  </dt-link>
                </dt-stack>
              </template>
              <template
                v-if="state.link"
                #end="{ labelId }"
              >
                <dt-text variant="label-sm">
                  <dt-link
                    href="#inbox-settings"
                    :aria-describedby="labelId"
                  >
                    Settings
                  </dt-link>
                </dt-text>
              </template>
            </dt-choice-card>
            <dt-choice-card
              value="personal"
              label="Personal inbox"
              description="Only you see new messages."
            />
            <dt-choice-card
              value="email"
              label="Email forwarding"
              description="New messages go to an email address."
            />
          </dt-choice-card-group>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import { DtLink } from '@/components/Link';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtChoiceCardGroup, DtChoiceCard } from './';

const CRITICAL = [{ message: 'Choose where new messages go.', type: 'critical' }];

export default {
  name: 'DtChoiceCardVariants',
  components: { DtChoiceCardGroup, DtChoiceCard, DtLink, DtStack, DtText },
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
      { id: 'selected-link-tones', title: 'Selected, with a link in each tone', selected: true, linkTones: true },
      { id: 'disabled', title: 'Disabled', disabled: true },
      { id: 'selected-disabled', title: 'Selected and disabled', selected: true, disabled: true },
      { id: 'invalid', title: 'Invalid', messages: CRITICAL },
      { id: 'selected-invalid', title: 'Selected and invalid', selected: true, messages: CRITICAL },
      { id: 'at-cap', title: 'At maxSelected (the other cards are blocked)', selected: true, maxSelected: 1, multipleOnly: true },
    ];
    const values = {};
    for (const mode of modes) {
      for (const state of states) {
        const selected = state.selected ? 'shared' : null;
        values[`${mode.id}-${state.id}`] = mode.multiple ? (selected ? [selected] : []) : selected;
      }
    }
    return { modes, states, values, linkTones: ['critical', 'warning', 'positive', 'info', 'muted'] };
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
</style>
