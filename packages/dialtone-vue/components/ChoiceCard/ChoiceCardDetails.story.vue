<template>
  <div
    :dir="$attrs.dir"
    class="d-d-flex d-fd-column d-g-600"
  >
    <section
      class="d-d-flex d-fd-column d-g-300"
      data-qa="choice-card-details-form"
    >
      <dt-text
        as="h2"
        kind="headline"
        size="300"
      >
        Details for the selected card
      </dt-text>
      <dt-choice-card-group
        v-model="destination"
        legend="Where should replies go?"
      >
        <dt-choice-card
          value="inbox"
          label="Shared inbox"
          description="Everyone on the team sees replies."
        />
        <dt-choice-card
          value="person"
          label="One person"
          description="Replies go to the person you choose."
        >
          <template #details>
            <dt-select-menu
              v-model="person"
              label="Person"
              :options="people"
            />
          </template>
        </dt-choice-card>
        <dt-choice-card
          value="address"
          label="Another address"
          description="Forward replies outside the team."
        >
          <template #details>
            <dt-input
              v-model="address"
              label="Email address"
              type="email"
            />
          </template>
        </dt-choice-card>
      </dt-choice-card-group>
      <dt-text
        kind="code"
        size="100"
        tone="secondary"
      >
        v-model: {{ JSON.stringify(destination) }}
      </dt-text>
    </section>

    <section
      class="d-d-flex d-fd-column d-g-300"
      data-qa="choice-card-details-row"
    >
      <dt-text
        as="h2"
        kind="headline"
        size="300"
      >
        Details in a horizontal row
      </dt-text>
      <dt-text tone="secondary">
        Switching between two cards with details keeps the row's height until the new details have opened.
      </dt-text>
      <div :style="{ inlineSize: $attrs.rowWidth }">
        <dt-choice-card-group
          v-model="schedule"
          legend="When should the report run?"
          layout="horizontal"
        >
          <dt-choice-card
            value="daily"
            label="Daily"
            description="Every morning."
          >
            <template #details>
              <dt-input
                label="Time"
                type="time"
                model-value="08:00"
              />
            </template>
          </dt-choice-card>
          <dt-choice-card
            value="weekly"
            label="Weekly"
            description="Once a week."
          >
            <template #details>
              <dt-select-menu
                label="Day"
                :options="days"
              />
              <dt-input
                label="Time"
                type="time"
                model-value="08:00"
              />
            </template>
          </dt-choice-card>
          <dt-choice-card
            value="manual"
            label="Manually"
            description="Only when you run it."
          />
        </dt-choice-card-group>
      </div>
      <dt-text
        data-qa="choice-card-details-below"
        tone="secondary"
      >
        Content below the group stays put.
      </dt-text>
    </section>
  </div>
</template>

<script>
import { DtInput } from '@/components/Input';
import { DtSelectMenu } from '@/components/SelectMenu';
import { DtText } from '@/components/Text';
import { DtChoiceCardGroup, DtChoiceCard } from './';

export default {
  name: 'DtChoiceCardDetails',
  components: { DtChoiceCardGroup, DtChoiceCard, DtInput, DtSelectMenu, DtText },
  inheritAttrs: false,

  data () {
    return {
      destination: 'person',
      person: 'avery',
      people: [
        { value: 'avery', label: 'Avery Lee' },
        { value: 'jordan', label: 'Jordan Park' },
      ],

      address: '',
      schedule: 'daily',
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map(day => ({ value: day.toLowerCase(), label: day })),
    };
  },
};
</script>
