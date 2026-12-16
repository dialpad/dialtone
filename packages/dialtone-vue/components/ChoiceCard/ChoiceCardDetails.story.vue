<template>
  <dt-stack
    :dir="$attrs.dir"
    gap="600"
  >
    <dt-stack
      as="section"
      gap="300"
      data-qa="choice-card-details-form"
    >
      <dt-text
        as="h2"
        variant="headline-md"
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
              size="200"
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
            <dt-box max-inline-size="550">
              <dt-input
                v-model="address"
                label="Email address"
                type="email"
                size="200"
              />
            </dt-box>
          </template>
        </dt-choice-card>
      </dt-choice-card-group>
      <dt-text
        variant="code-xs"
        tone="secondary"
      >
        v-model: {{ JSON.stringify(destination) }}
      </dt-text>
    </dt-stack>

    <dt-stack
      as="section"
      gap="300"
      data-qa="choice-card-details-row"
    >
      <dt-text
        as="h2"
        variant="headline-md"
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
                v-model="dailyTime"
                label="Time"
                type="time"
                size="200"
              />
            </template>
          </dt-choice-card>
          <dt-choice-card
            value="weekly"
            label="Weekly"
            description="Once a week."
          >
            <template #details>
              <dt-stack gap="100">
                <dt-select-menu
                  v-model="weeklyDay"
                  label="Day"
                  size="200"
                  :options="days"
                />
                <dt-input
                  v-model="weeklyTime"
                  label="Time"
                  type="time"
                  size="200"
                />
              </dt-stack>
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
    </dt-stack>
  </dt-stack>
</template>

<script>
import { DtBox } from '@/components/Box';
import { DtInput } from '@/components/Input';
import { DtSelectMenu } from '@/components/SelectMenu';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtChoiceCardGroup, DtChoiceCard } from './';

export default {
  name: 'DtChoiceCardDetails',
  components: { DtChoiceCardGroup, DtChoiceCard, DtBox, DtInput, DtSelectMenu, DtStack, DtText },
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
      dailyTime: '08:00',
      weeklyDay: 'monday',
      weeklyTime: '08:00',
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map(day => ({ value: day.toLowerCase(), label: day })),
    };
  },
};
</script>
