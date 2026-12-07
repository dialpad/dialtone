<template>
  <div
    :dir="$attrs.dir"
    class="d-d-flex d-fd-column d-g-600"
  >
    <section
      class="d-d-flex d-fd-column d-g-300"
      data-qa="choice-card-forms-validation"
    >
      <dt-text
        as="h2"
        variant="headline-md"
      >
        Validation, beside a radio group
      </dt-text>
      <form
        class="d-d-grid d-g-500 choice-card-story-columns"
        novalidate
        @submit.prevent="submit"
        @reset="submitted = null"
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
        <div class="d-d-flex d-g-200">
          <dt-button type="submit">
            Save
          </dt-button>
          <dt-button
            type="reset"
            importance="outlined"
          >
            Reset
          </dt-button>
        </div>
      </form>
      <dt-text
        variant="code-xs"
        tone="secondary"
        data-qa="choice-card-forms-submitted"
      >
        Submitted: {{ submitted ? JSON.stringify(submitted) : 'nothing yet' }}
      </dt-text>
    </section>

    <section
      class="d-d-flex d-fd-column d-g-300"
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
    </section>

    <section
      class="d-d-flex d-fd-column d-g-300"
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
    </section>
  </div>
</template>

<script>
import { DtButton } from '@/components/Button';
import { DtLink } from '@/components/Link';
import { DtRadio } from '@/components/Radio';
import { DtRadioGroup } from '@/components/RadioGroup';
import { DtText } from '@/components/Text';
import { DtChoiceCardGroup, DtChoiceCard } from './';

export default {
  name: 'DtChoiceCardForms',
  components: { DtChoiceCardGroup, DtChoiceCard, DtButton, DtLink, DtRadio, DtRadioGroup, DtText },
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
      if (!event.target.checkValidity()) return;
      const data = new FormData(event.target);
      this.submitted = { plan: data.get('plan'), billing: data.get('billing'), channels: data.getAll('channels') };
    },
  },
};
</script>

<style>
.choice-card-story-columns {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 28rem), 1fr));
}
</style>
