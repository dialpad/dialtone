<template>
  <dt-stack
    :dir="$attrs.dir"
    gap="600"
  >
    <dt-stack
      as="section"
      gap="300"
      data-qa="choice-card-forms-validation"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Validation, beside a radio group
      </dt-text>
      <dt-stack
        as="form"
        gap="500"
        novalidate
        @submit.prevent="submit"
        @reset="onReset"
      >
        <dt-stack
          direction="row"
          wrap
          align="start"
          gap="500"
        >
          <dt-box
            inline-size="450"
            max-inline-size="100p"
          >
            <dt-choice-card-group
              v-model="plan"
              name="plan"
              required
              legend="Choose a plan"
              description="You can change it later."
              :messages="planMessages"
            >
              <dt-choice-card
                value="starter"
                label="Starter"
                description="For one person getting started."
              />
              <dt-choice-card
                value="team"
                label="Team"
                description="Shared inboxes and reporting."
              />
              <dt-choice-card
                value="business"
                label="Business"
                description="Single sign-on and audit logs."
              />
            </dt-choice-card-group>
          </dt-box>
          <dt-box
            inline-size="450"
            max-inline-size="100p"
          >
            <dt-radio-group
              v-model="billing"
              name="billing"
              legend="Billing"
              :messages="billingMessages"
            >
              <dt-radio value="monthly">
                Monthly
              </dt-radio>
              <dt-radio value="yearly">
                Yearly
              </dt-radio>
            </dt-radio-group>
          </dt-box>
          <dt-box
            inline-size="450"
            max-inline-size="100p"
          >
            <dt-choice-card-group
              v-model="channels"
              name="channels"
              multiple
              required
              legend="Which channels should this queue answer?"
              :messages="channelMessages"
            >
              <dt-choice-card
                value="calls"
                label="Calls"
                description="Incoming phone calls."
              />
              <dt-choice-card
                value="chat"
                label="Chat"
                description="Messages from the website."
              />
              <dt-choice-card
                value="email"
                label="Email"
                description="Connect an inbox first."
                disabled
              >
                <template #end="{ labelId }">
                  <dt-text variant="label-sm">
                    <dt-link
                      href="#connect-inbox"
                      :aria-describedby="labelId"
                    >
                      Connect
                    </dt-link>
                  </dt-text>
                </template>
              </dt-choice-card>
            </dt-choice-card-group>
          </dt-box>
        </dt-stack>
        <dt-stack
          direction="row"
          gap="200"
        >
          <dt-button type="submit">
            Save
          </dt-button>
          <dt-button
            type="reset"
            importance="outlined"
          >
            Reset
          </dt-button>
        </dt-stack>
      </dt-stack>
      <dt-text
        variant="code-xs"
        tone="secondary"
        data-qa="choice-card-forms-submitted"
      >
        Submitted: {{ submitted ? JSON.stringify(submitted) : 'nothing yet' }}
      </dt-text>
    </dt-stack>

    <dt-stack
      as="section"
      gap="300"
      data-qa="choice-card-forms-max-selected"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        At most two
      </dt-text>
      <dt-choice-card-group
        v-model="topics"
        multiple
        :max-selected="2"
        legend="Pick topics for your digest"
        description="We'll send the most active threads."
      >
        <dt-choice-card
          v-for="topic in topicOptions"
          :key="topic.value"
          :value="topic.value"
          :label="topic.label"
          :description="topic.description"
        />
      </dt-choice-card-group>
    </dt-stack>

    <dt-stack
      as="section"
      gap="300"
      data-qa="choice-card-forms-disabled"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        A disabled group
      </dt-text>
      <dt-choice-card-group
        model-value="team"
        disabled
        legend="Plan (locked while your trial runs)"
      >
        <dt-choice-card
          value="starter"
          label="Starter"
          description="For one person getting started."
        />
        <dt-choice-card
          value="team"
          label="Team"
          description="Shared inboxes and reporting."
        />
        <dt-choice-card
          value="business"
          label="Business"
          description="Single sign-on and audit logs."
        />
      </dt-choice-card-group>
    </dt-stack>
  </dt-stack>
</template>

<script>
import { DtBox } from '@/components/Box';
import { DtButton } from '@/components/Button';
import { DtLink } from '@/components/Link';
import { DtRadio } from '@/components/Radio';
import { DtRadioGroup } from '@/components/RadioGroup';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtChoiceCardGroup, DtChoiceCard } from './';

export default {
  name: 'DtChoiceCardForms',
  components: { DtChoiceCardGroup, DtChoiceCard, DtBox, DtButton, DtLink, DtRadio, DtRadioGroup, DtStack, DtText },
  inheritAttrs: false,

  data () {
    return {
      plan: null,
      billing: '',
      channels: [],
      showErrors: false,
      submitted: null,
      topics: ['releases'],
      topicOptions: [
        { value: 'releases', label: 'Releases', description: 'New versions and what changed.' },
        { value: 'incidents', label: 'Incidents', description: 'Outages and their follow-ups.' },
        { value: 'design', label: 'Design reviews', description: 'Critiques and decisions.' },
      ],
    };
  },

  computed: {
    planMessages () {
      return this.showErrors && !this.plan ? [{ message: 'Choose a plan', type: 'critical' }] : [];
    },

    billingMessages () {
      return this.showErrors && !this.billing ? [{ message: 'Choose how to pay', type: 'critical' }] : [];
    },

    channelMessages () {
      return this.showErrors && !this.channels.length ? [{ message: 'Choose at least one channel', type: 'critical' }] : [];
    },
  },

  methods: {
    submit (event) {
      this.showErrors = true;
      // The billing radios aren't required inputs, so check the choice here too.
      if (!event.target.checkValidity() || !this.billing) return;
      const data = new FormData(event.target);
      this.submitted = { plan: data.get('plan'), billing: data.get('billing'), channels: data.getAll('channels') };
    },

    // The choice card groups restore themselves on reset; the radio group's model doesn't, so clear it here.
    onReset () {
      this.submitted = null;
      this.billing = '';
    },
  },
};
</script>
