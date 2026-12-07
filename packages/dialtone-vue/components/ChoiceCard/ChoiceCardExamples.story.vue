<template>
  <dt-stack
    :dir="$attrs.dir"
    gap="600"
  >
    <dt-stack
      as="section"
      gap="300"
      data-qa="choice-card-example-plan"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        A plan step
      </dt-text>
      <dt-choice-card-group
        v-model="plan"
        name="plan"
        legend="Choose a plan"
        layout="horizontal"
        control-position="end"
      >
        <dt-choice-card
          v-for="option in plans"
          :key="option.value"
          :value="option.value"
          :label="option.label"
          :description="option.description"
        >
          <template
            v-if="option.recommended"
            #labelEnd
          >
            <dt-badge text="Recommended" />
          </template>
          <template #blockEnd>
            {{ option.price }} per user each month
          </template>
        </dt-choice-card>
      </dt-choice-card-group>
    </dt-stack>

    <dt-stack
      as="section"
      gap="300"
      data-qa="choice-card-example-drawer"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        A settings drawer: choice cards, then a plain radio group
      </dt-text>
      <dt-box max-inline-size="1000">
        <dt-stack gap="500">
          <dt-choice-card-group
            v-model="routing"
            name="routing"
            legend="How should calls ring?"
          >
            <dt-choice-card
              value="everyone"
              label="Ring everyone"
              description="All available members ring at once. The first to answer takes the call."
            />
            <dt-choice-card
              value="order"
              label="Ring in order"
              description="Members ring one after another, in the order you set."
            >
              <template #details>
                <dt-input
                  label="Seconds before the next person"
                  type="number"
                  size="200"
                  model-value="20"
                />
              </template>
            </dt-choice-card>
            <dt-choice-card
              value="longest-idle"
              label="Longest idle first"
              description="The member who has waited longest rings first."
            />
          </dt-choice-card-group>
          <dt-radio-group
            v-model="fallback"
            name="fallback"
            legend="If nobody answers"
          >
            <dt-radio value="voicemail">
              Send to voicemail
            </dt-radio>
            <dt-radio value="hang-up">
              End the call
            </dt-radio>
          </dt-radio-group>
        </dt-stack>
      </dt-box>
    </dt-stack>

    <dt-stack
      as="section"
      gap="300"
      data-qa="choice-card-example-unequal"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Unequal content, one row height
      </dt-text>
      <dt-choice-card-group
        v-model="start"
        legend="How do you want to start?"
        layout="horizontal"
      >
        <dt-choice-card
          value="blank"
          label="From scratch"
          description="An empty project you set up yourself."
        />
        <dt-choice-card
          value="import"
          label="Import"
          description="Bring in an existing project."
        >
          <template #blockEnd>
            <dt-text-list>
              <dt-text-list-item>Keeps your history</dt-text-list-item>
              <dt-text-list-item>Maps your fields</dt-text-list-item>
            </dt-text-list>
          </template>
        </dt-choice-card>
        <dt-choice-card
          value="template"
          label="From a template"
          description="A ready-made project to adapt."
        />
      </dt-choice-card-group>
    </dt-stack>
  </dt-stack>
</template>

<script>
import { DtBadge } from '@/components/Badge';
import { DtBox } from '@/components/Box';
import { DtInput } from '@/components/Input';
import { DtRadio } from '@/components/Radio';
import { DtRadioGroup } from '@/components/RadioGroup';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtTextList, DtTextListItem } from '@/components/TextList';
import { DtChoiceCardGroup, DtChoiceCard } from './';

export default {
  name: 'DtChoiceCardExamples',
  components: {
    DtChoiceCardGroup,
    DtChoiceCard,
    DtBadge,
    DtBox,
    DtInput,
    DtRadio,
    DtRadioGroup,
    DtStack,
    DtText,
    DtTextList,
    DtTextListItem,
  },

  inheritAttrs: false,

  data () {
    return {
      plan: 'team',
      plans: [
        { value: 'starter', label: 'Starter', description: 'For one person getting started.', price: '$8' },
        { value: 'team', label: 'Team', description: 'Shared inboxes and reporting.', price: '$12', recommended: true },
        { value: 'business', label: 'Business', description: 'Single sign-on and audit logs.', price: '$20' },
      ],

      routing: 'everyone',
      fallback: 'voicemail',
      start: 'blank',
    };
  },
};
</script>
